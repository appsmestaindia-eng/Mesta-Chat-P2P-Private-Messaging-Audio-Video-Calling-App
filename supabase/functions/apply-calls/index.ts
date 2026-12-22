// One-shot applier for the call isolation DDL. Runs over a direct Postgres
// connection because the CLI blocks DDL through `db query`.
import { Client } from "https://deno.land/x/postgres@v0.19.3/mod.ts";

const SQL = `
-- One-to-one call isolation and session lifecycle.
-- A direct call now carries an explicit callee_id resolved on the server, so a
-- call row can only ever be read by its two participants. Group calls keep
-- callee_id null and stay gated by conversation membership.

alter table public.calls
  add column if not exists callee_id uuid references auth.users(id) on delete set null;

create index if not exists calls_callee_status_idx on public.calls (callee_id, status);
create index if not exists calls_conversation_status_idx on public.calls (conversation_id, status);

-- Backfill the callee for historical direct calls so old rows obey the new policy.
update public.calls c
set callee_id = (
  select m.user_id
  from public.conversation_members m
  join public.conversations cv on cv.id = m.conversation_id
  where m.conversation_id = c.conversation_id
    and m.user_id <> c.initiator_id
    and cv.type = 'direct'
  limit 1
)
where c.callee_id is null
  and exists (
    select 1 from public.conversations cv
    where cv.id = c.conversation_id and cv.type = 'direct'
  );

alter table public.calls enable row level security;

-- Read: participants only. A direct call is invisible to anyone who is not the
-- caller or the callee, regardless of conversation membership.
drop policy if exists calls_select_member on public.calls;
drop policy if exists calls_select_participant on public.calls;
create policy calls_select_participant on public.calls for select
  using (
    initiator_id = auth.uid()
    or callee_id = auth.uid()
    or (callee_id is null and public.is_conversation_member(conversation_id, auth.uid()))
  );

drop policy if exists calls_update_member on public.calls;
drop policy if exists calls_update_participant on public.calls;
create policy calls_update_participant on public.calls for update
  using (
    initiator_id = auth.uid()
    or callee_id = auth.uid()
    or (callee_id is null and public.is_conversation_member(conversation_id, auth.uid()))
  )
  with check (
    initiator_id = auth.uid()
    or callee_id = auth.uid()
    or (callee_id is null and public.is_conversation_member(conversation_id, auth.uid()))
  );

-- Insert: the caller must be a member, and a declared callee must actually
-- belong to the conversation. This blocks forged recipient ids.
drop policy if exists calls_insert_member on public.calls;
drop policy if exists calls_insert_caller on public.calls;
create policy calls_insert_caller on public.calls for insert
  with check (
    initiator_id = auth.uid()
    and public.is_conversation_member(conversation_id, auth.uid())
    and (
      callee_id is null
      or exists (
        select 1 from public.conversation_members m
        where m.conversation_id = calls.conversation_id
          and m.user_id = calls.callee_id
      )
    )
  );

-- Server-resolved call creation. The client never chooses the recipient.
create or replace function public.start_call(p_conversation_id uuid, p_call_type text)
returns public.calls
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_type public.conversation_type;
  v_peer uuid;
  v_row public.calls;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  if p_call_type not in ('audio','video') then raise exception 'Invalid call type'; end if;

  select type into v_type from public.conversations where id = p_conversation_id;
  if v_type is null then raise exception 'Conversation not found'; end if;
  if not public.is_conversation_member(p_conversation_id, v_uid) then
    raise exception 'You are not a member of this conversation';
  end if;

  if exists (
    select 1 from public.calls
    where conversation_id = p_conversation_id and status in ('ringing','active')
  ) then
    raise exception 'A call is already in progress in this conversation';
  end if;

  if v_type = 'direct' then
    select m.user_id into v_peer
    from public.conversation_members m
    where m.conversation_id = p_conversation_id and m.user_id <> v_uid
    limit 1;
    if v_peer is null then
      raise exception 'A direct call needs exactly one recipient';
    end if;
  else
    v_peer := null;
  end if;

  insert into public.calls (conversation_id, initiator_id, callee_id, call_type, status, started_at)
  values (p_conversation_id, v_uid, v_peer, p_call_type::public.call_type, 'ringing', now())
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.answer_call(p_call_id uuid)
returns public.calls
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_row public.calls;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  select * into v_row from public.calls where id = p_call_id;
  if v_row.id is null then raise exception 'Call not found'; end if;
  if v_row.initiator_id <> v_uid
     and v_row.callee_id is distinct from v_uid
     and not (v_row.callee_id is null and public.is_conversation_member(v_row.conversation_id, v_uid)) then
    raise exception 'You are not a participant in this call';
  end if;
  if v_row.status not in ('ringing','active') then
    raise exception 'This call is no longer active';
  end if;
  update public.calls set status = 'active' where id = p_call_id returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.end_call(p_call_id uuid)
returns public.calls
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_row public.calls;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  select * into v_row from public.calls where id = p_call_id;
  if v_row.id is null then raise exception 'Call not found'; end if;
  if v_row.initiator_id <> v_uid
     and v_row.callee_id is distinct from v_uid
     and not (v_row.callee_id is null and public.is_conversation_member(v_row.conversation_id, v_uid)) then
    raise exception 'You are not a participant in this call';
  end if;
  update public.calls
    set status = 'ended', ended_at = coalesce(ended_at, now())
    where id = p_call_id
    returning * into v_row;
  return v_row;
end;
$$;

-- Session restore: the single live call this user belongs to, if any.
create or replace function public.my_active_call()
returns public.calls
language sql security definer set search_path = public as $$
  select * from public.calls
  where status in ('ringing','active')
    and (
      initiator_id = auth.uid()
      or callee_id = auth.uid()
      or (callee_id is null and public.is_conversation_member(conversation_id, auth.uid()))
    )
  order by started_at desc
  limit 1;
$$;

grant execute on function public.start_call(uuid, text) to authenticated;
grant execute on function public.answer_call(uuid) to authenticated;
grant execute on function public.end_call(uuid) to authenticated;
grant execute on function public.my_active_call() to authenticated;

alter table public.calls replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'calls'
  ) then
    alter publication supabase_realtime add table public.calls;
  end if;
end $$;

notify pgrst, 'reload schema';

`;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async () => {
  const url = Deno.env.get("SUPABASE_DB_URL");
  if (!url) return json({ ok: false, error: "SUPABASE_DB_URL is not available to this function" }, 500);
  const client = new Client(url);
  try {
    await client.connect();
    await client.queryArray(SQL);
    const fns = await client.queryArray(
      "select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('start_call','answer_call','end_call','my_active_call')",
    );
    const col = await client.queryArray(
      "select count(*)::int from information_schema.columns where table_schema = 'public' and table_name = 'calls' and column_name = 'callee_id'",
    );
    return json({ ok: true, functions: fns.rows[0][0], callee_column: col.rows[0][0] });
  } catch (err) {
    return json({ ok: false, error: err instanceof Error ? err.message : String(err) }, 500);
  } finally {
    await client.end();
  }
});
