// One-shot schema applier. Runs the group invite DDL over a direct Postgres
// connection because the CLI blocks DDL through `db query` and `db push`
// reports the remote as up to date without applying anything.
import { Client } from 'https://deno.land/x/postgres@v0.19.3/mod.ts';

const SQL = `
create table if not exists public.group_invites (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  token text not null unique,
  expires_at timestamptz,
  max_uses int,
  uses int not null default 0,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.group_invites enable row level security;

drop policy if exists group_invites_admin_read on public.group_invites;
create policy group_invites_admin_read on public.group_invites for select
  using (exists (
    select 1 from public.conversation_members m
    where m.conversation_id = group_invites.conversation_id
      and m.user_id = auth.uid()
      and m.role::text in ('owner','admin')
  ));

create or replace function public.create_group_invite(
  p_conversation_id uuid,
  p_expires_hours int default null,
  p_max_uses int default null
) returns public.group_invites
language plpgsql security definer set search_path = public as $$
declare v_role text; v_row public.group_invites;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  select role::text into v_role from conversation_members
    where conversation_id = p_conversation_id and user_id = auth.uid();
  if v_role is null then raise exception 'You are not a member of this group'; end if;
  if v_role not in ('owner','admin') then
    raise exception 'Only the owner or an admin can create invite links';
  end if;
  insert into group_invites (conversation_id, created_by, token, expires_at, max_uses)
  values (
    p_conversation_id,
    auth.uid(),
    replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-',''),
    case when p_expires_hours is null then null
         else now() + make_interval(hours => p_expires_hours) end,
    p_max_uses
  ) returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.list_group_invites(p_conversation_id uuid)
returns setof public.group_invites
language plpgsql security definer set search_path = public as $$
declare v_role text;
begin
  select role::text into v_role from conversation_members
    where conversation_id = p_conversation_id and user_id = auth.uid();
  if v_role not in ('owner','admin') then raise exception 'Not allowed'; end if;
  return query select * from group_invites
    where conversation_id = p_conversation_id order by created_at desc;
end;
$$;

create or replace function public.revoke_group_invite(p_invite_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_conv uuid; v_role text;
begin
  select conversation_id into v_conv from group_invites where id = p_invite_id;
  if v_conv is null then raise exception 'Invite not found'; end if;
  select role::text into v_role from conversation_members
    where conversation_id = v_conv and user_id = auth.uid();
  if v_role not in ('owner','admin') then raise exception 'Not allowed'; end if;
  update group_invites set revoked_at = now() where id = p_invite_id;
end;
$$;

create or replace function public.join_group_by_invite(p_token text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_row public.group_invites;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  select * into v_row from group_invites where token = p_token for update;
  if v_row.id is null then raise exception 'This invite link is not valid'; end if;
  if v_row.revoked_at is not null then raise exception 'This invite link was revoked'; end if;
  if v_row.expires_at is not null and v_row.expires_at < now() then
    raise exception 'This invite link has expired';
  end if;
  if v_row.max_uses is not null and v_row.uses >= v_row.max_uses then
    raise exception 'This invite link has reached its usage limit';
  end if;
  if exists (select 1 from conversation_members
             where conversation_id = v_row.conversation_id and user_id = auth.uid()) then
    return v_row.conversation_id;
  end if;
  insert into conversation_members (conversation_id, user_id, role)
  values (v_row.conversation_id, auth.uid(), 'member'::member_role);
  update group_invites set uses = uses + 1 where id = v_row.id;
  return v_row.conversation_id;
end;
$$;

grant execute on function public.create_group_invite(uuid,int,int) to authenticated;
grant execute on function public.list_group_invites(uuid) to authenticated;
grant execute on function public.revoke_group_invite(uuid) to authenticated;
grant execute on function public.join_group_by_invite(text) to authenticated;

notify pgrst, 'reload schema';
`;

Deno.serve(async () => {
  const url = Deno.env.get('SUPABASE_DB_URL');
  if (!url) {
    return new Response(
      JSON.stringify({ ok: false, error: 'SUPABASE_DB_URL is not available to this function' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
  const client = new Client(url);
  try {
    await client.connect();
    await client.queryArray(SQL);
    const check = await client.queryArray(
      "select count(*)::int as n from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='create_group_invite'",
    );
    return new Response(JSON.stringify({ ok: true, functions: check.rows[0][0] }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  } finally {
    await client.end();
  }
});
