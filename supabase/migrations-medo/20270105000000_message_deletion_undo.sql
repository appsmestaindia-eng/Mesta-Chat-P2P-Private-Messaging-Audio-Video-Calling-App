-- Delete for Everyone used to wipe the row the instant it was called, so an
-- "Undo" could only ever be cosmetic. The deletion is now a server-side request
-- with a deadline: the content stays intact until the deadline passes, and
-- cancelling the request is a real cancellation because nothing was destroyed.

create table if not exists public.message_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  conversation_id uuid not null,
  requested_by uuid not null references auth.users(id) on delete cascade,
  execute_after timestamptz not null,
  executed_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists message_deletion_requests_due_idx
  on public.message_deletion_requests (execute_after)
  where executed_at is null and cancelled_at is null;

create index if not exists message_deletion_requests_message_idx
  on public.message_deletion_requests (message_id);

alter table public.message_deletion_requests enable row level security;

drop policy if exists "own deletion requests" on public.message_deletion_requests;
create policy "own deletion requests" on public.message_deletion_requests
  for select to authenticated using (auth.uid() = requested_by);

grant select on public.message_deletion_requests to authenticated;
grant all on public.message_deletion_requests to service_role;

-- Wipes one message in place and returns its media path so the caller can drop
-- the storage object. Internal: callers must have checked permission already.
create or replace function public.apply_message_tombstone(p_message_id uuid)
returns text
language plpgsql
security definer
set search_path to 'public'
as $$
declare v_media text;
begin
  select media_path into v_media from public.messages where id = p_message_id;

  update public.messages
     set deleted_for_everyone = true,
         ciphertext = '',
         iv = '',
         media_path = null,
         media_meta = null,
         preview_text = null,
         edited_at = null
   where id = p_message_id
     and deleted_for_everyone = false;

  if v_media is not null then
    delete from storage.objects where bucket_id = 'media' and name = v_media;
  end if;

  return v_media;
end;
$$;

revoke all on function public.apply_message_tombstone(uuid) from public, anon, authenticated;

-- Start the countdown. Nothing is destroyed here.
create or replace function public.request_message_deletion(
  p_message_id uuid,
  p_delay_seconds integer default 5
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.messages;
  v_delay integer := greatest(0, least(coalesce(p_delay_seconds, 5), 60));
  v_id uuid;
  v_after timestamptz;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;

  select * into v_row from public.messages where id = p_message_id;
  if v_row.id is null then raise exception 'Message not found'; end if;
  if v_row.sender_id <> v_uid then
    raise exception 'Only the sender can delete this message for everyone';
  end if;
  if v_row.deleted_for_everyone then
    return jsonb_build_object('request_id', null, 'execute_after', null, 'already_deleted', true);
  end if;

  -- One live request per message: a second tap replaces the first deadline.
  update public.message_deletion_requests
     set cancelled_at = now()
   where message_id = p_message_id
     and executed_at is null
     and cancelled_at is null;

  v_after := now() + make_interval(secs => v_delay);

  insert into public.message_deletion_requests (message_id, conversation_id, requested_by, execute_after)
  values (p_message_id, v_row.conversation_id, v_uid, v_after)
  returning id into v_id;

  return jsonb_build_object(
    'request_id', v_id,
    'execute_after', v_after,
    'already_deleted', false
  );
end;
$$;

-- Undo. Only the requester, and only while the deadline has not passed.
create or replace function public.cancel_message_deletion(p_request_id uuid)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $$
declare v_uid uuid := auth.uid(); v_count integer;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;

  update public.message_deletion_requests
     set cancelled_at = now()
   where id = p_request_id
     and requested_by = v_uid
     and executed_at is null
     and cancelled_at is null
     and execute_after > now();

  get diagnostics v_count = row_count;
  return v_count > 0;
end;
$$;

-- Runs every due request. Safe to call from anywhere, any number of times.
create or replace function public.execute_due_message_deletions()
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare r record; v_done integer := 0;
begin
  for r in
    select id, message_id
      from public.message_deletion_requests
     where executed_at is null
       and cancelled_at is null
       and execute_after <= now()
     order by execute_after
     for update skip locked
  loop
    perform public.apply_message_tombstone(r.message_id);
    update public.message_deletion_requests set executed_at = now() where id = r.id;
    v_done := v_done + 1;
  end loop;
  return v_done;
end;
$$;

grant execute on function public.request_message_deletion(uuid, integer) to authenticated;
grant execute on function public.cancel_message_deletion(uuid) to authenticated;
grant execute on function public.execute_due_message_deletions() to authenticated, service_role;

-- Any read of a conversation settles overdue deletions first, so a message can
-- never come back after a refresh even if the scheduler is unavailable.
create or replace function public.fetch_hidden_message_ids(p_conversation_id uuid)
returns setof uuid
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  perform public.execute_due_message_deletions();
  return query
    select d.message_id
      from public.message_deletions d
      join public.messages m on m.id = d.message_id
     where d.user_id = auth.uid()
       and m.conversation_id = p_conversation_id;
end;
$$;

-- Scheduler. pg_cron may not be installed on every project, so this is best
-- effort: the lazy sweep above is the guarantee, cron is the fast path.
do $$
begin
  create extension if not exists pg_cron;
exception when others then
  raise notice 'pg_cron unavailable: %', sqlerrm;
end;
$$;

do $$
begin
  perform cron.unschedule('mesta-message-deletion-sweep');
exception when others then
  null;
end;
$$;

do $$
begin
  perform cron.schedule(
    'mesta-message-deletion-sweep',
    '5 seconds',
    $cron$select public.execute_due_message_deletions();$cron$
  );
exception when others then
  raise notice 'cron schedule skipped: %', sqlerrm;
end;
$$;

notify pgrst, 'reload schema';
