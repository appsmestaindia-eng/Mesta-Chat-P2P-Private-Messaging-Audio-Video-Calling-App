-- Disappearing messages: OFF must mean OFF.
--
-- Root cause of the reported bug:
--   * purge_expired_messages() deleted every row with a past expires_at and
--     never consulted the conversation's current setting.
--   * Turning the timer off only wrote disappearing_seconds = 0. The
--     expires_at values already stamped on pending messages were left in
--     place, so the next purge deleted them anyway.
--   * Every client also hid those rows locally from the stale timestamps.
--
-- This migration makes the conversation setting the single source of truth for
-- both stamping and deletion.

-- 1. New messages never carry a timer while the conversation is OFF, even when
--    a client sends an explicit expires_at.
create or replace function public.apply_disappearing_timer()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seconds integer;
begin
  select nullif(disappearing_seconds, 0) into v_seconds
  from public.conversations
  where id = new.conversation_id;

  if v_seconds is null then
    new.expires_at := null;
  else
    -- The server owns the timestamp. A client cannot extend or shorten it, and
    -- a message delivered late still gets a full window from delivery.
    new.expires_at := greatest(new.created_at, now()) + (v_seconds || ' seconds')::interval;
  end if;

  return new;
end;
$$;

-- 2. A message can never gain a timer while its conversation is OFF.
create or replace function public.guard_message_expiry()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seconds integer;
begin
  select nullif(disappearing_seconds, 0) into v_seconds
  from public.conversations
  where id = new.conversation_id;

  if v_seconds is null then
    new.expires_at := null;
  end if;

  return new;
end;
$$;

drop trigger if exists on_message_expiry_guard on public.messages;
create trigger on_message_expiry_guard
  before update of expires_at on public.messages
  for each row
  execute function public.guard_message_expiry();

-- 3. Changing the setting reconciles the messages that are still alive.
--    OFF cancels every pending expiration. ON gives messages that never had a
--    timer a full window from now, so switching the timer on can never delete
--    older history the moment it is enabled.
create or replace function public.reconcile_disappearing_timer()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seconds integer := nullif(new.disappearing_seconds, 0);
begin
  if v_seconds is null then
    update public.messages
       set expires_at = null
     where conversation_id = new.id
       and expires_at is not null;
  else
    update public.messages
       set expires_at = now() + (v_seconds || ' seconds')::interval
     where conversation_id = new.id
       and expires_at is null;
  end if;

  return null;
end;
$$;

drop trigger if exists on_conversation_disappearing on public.conversations;
create trigger on_conversation_disappearing
  after update of disappearing_seconds on public.conversations
  for each row
  when (old.disappearing_seconds is distinct from new.disappearing_seconds)
  execute function public.reconcile_disappearing_timer();

-- 4. The purge only deletes messages whose conversation still has a timer.
--    The conversation rows are locked first so a purge that starts while an
--    OFF update is committing waits for it, re-reads the setting and then
--    skips that conversation entirely.
create or replace function public.purge_expired_messages()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  perform 1
    from public.conversations c
   where coalesce(c.disappearing_seconds, 0) > 0
     and exists (
       select 1
         from public.messages m
        where m.conversation_id = c.id
          and m.expires_at is not null
          and m.expires_at < now()
     )
     for update;

  delete from public.messages m
   using public.conversations c
   where c.id = m.conversation_id
     and coalesce(c.disappearing_seconds, 0) > 0
     and m.expires_at is not null
     and m.expires_at < now();

  get diagnostics n = row_count;

  delete from public.stories where expires_at < now();

  return n;
end;
$$;

-- 5. Repair rows that were stamped before this fix and whose conversation is
--    already OFF, so no stale timestamp survives the deploy.
update public.messages m
   set expires_at = null
  from public.conversations c
 where c.id = m.conversation_id
   and coalesce(c.disappearing_seconds, 0) = 0
   and m.expires_at is not null;
