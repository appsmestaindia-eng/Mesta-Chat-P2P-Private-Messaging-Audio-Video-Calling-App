-- Synchronise notification read state with conversation reading and provide
-- idempotent read marking RPCs.

-- 1. Extend mark_conversation_read to mark all unread notification_events for that
-- conversation as read for the calling user.
create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns setof public.message_receipts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_send_read_receipts boolean := true;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation_id and user_id = auth.uid()
  ) then
    raise exception 'Not a member of this conversation';
  end if;

  update public.conversation_members
  set last_read_at = now()
  where conversation_id = p_conversation_id and user_id = auth.uid();

  select coalesce(read_receipts, true)
  into v_send_read_receipts
  from public.messaging_privacy
  where user_id = auth.uid();

  if v_send_read_receipts is null then
    v_send_read_receipts := true;
  end if;

  -- Reading implies delivery: create the row when the recipient opened the
  -- chat before the delivery acknowledgement landed.
  insert into public.message_receipts (message_id, user_id, delivered_at, read_at)
  select m.id, auth.uid(), now(), case when v_send_read_receipts then now() else null end
  from public.messages m
  where m.conversation_id = p_conversation_id
    and m.sender_id <> auth.uid()
  on conflict (message_id, user_id) do update
    set delivered_at = coalesce(public.message_receipts.delivered_at, now()),
        read_at = case
          when v_send_read_receipts then coalesce(public.message_receipts.read_at, now())
          else public.message_receipts.read_at
        end;

  -- Mark notification events for this conversation read for auth.uid()
  update public.notification_events
  set read_at = now()
  where user_id = auth.uid()
    and conversation_id = p_conversation_id
    and read_at is null;

  return query
    select r.*
    from public.message_receipts r
    join public.messages m on m.id = r.message_id
    where m.conversation_id = p_conversation_id
      and r.user_id = auth.uid();
end;
$$;

-- 2. Add an explicit RPC to mark notification event(s) read by message ID or event ID
create or replace function public.mark_notification_read(p_event_id uuid default null, p_message_id uuid default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if p_event_id is not null then
    update public.notification_events
    set read_at = now()
    where id = p_event_id and user_id = auth.uid() and read_at is null;
  end if;

  if p_message_id is not null then
    update public.notification_events
    set read_at = now()
    where message_id = p_message_id and user_id = auth.uid() and read_at is null;
  end if;
end;
$$;

grant execute on function public.mark_notification_read(uuid, uuid) to authenticated;
