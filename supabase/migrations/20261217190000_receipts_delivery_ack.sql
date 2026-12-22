-- Receipt RPCs returned void, so the client could never read back the rows it
-- had just written and fell through to a fallback that only returned the
-- caller's own receipts. Senders therefore never received the recipient's
-- delivery/read rows from the RPC path and depended entirely on a live
-- realtime event. Both functions now return the affected rows.

drop function if exists public.acknowledge_delivery(uuid);
drop function if exists public.mark_conversation_read(uuid);

create function public.acknowledge_delivery(p_conversation_id uuid)
returns setof public.message_receipts
language plpgsql
security definer
set search_path = public
as $$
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

  insert into public.message_receipts (message_id, user_id, delivered_at)
  select m.id, auth.uid(), now()
  from public.messages m
  where m.conversation_id = p_conversation_id
    and m.sender_id <> auth.uid()
  on conflict (message_id, user_id) do update
    set delivered_at = coalesce(public.message_receipts.delivered_at, now());

  return query
    select r.*
    from public.message_receipts r
    join public.messages m on m.id = r.message_id
    where m.conversation_id = p_conversation_id
      and r.user_id = auth.uid();
end;
$$;

create function public.mark_conversation_read(p_conversation_id uuid)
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

  return query
    select r.*
    from public.message_receipts r
    join public.messages m on m.id = r.message_id
    where m.conversation_id = p_conversation_id
      and r.user_id = auth.uid();
end;
$$;

revoke all on function public.acknowledge_delivery(uuid) from public;
revoke all on function public.mark_conversation_read(uuid) from public;
grant execute on function public.acknowledge_delivery(uuid) to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
