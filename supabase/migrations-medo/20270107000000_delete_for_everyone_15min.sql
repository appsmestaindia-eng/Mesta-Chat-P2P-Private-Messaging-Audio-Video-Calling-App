-- Delete for Everyone is limited to 15 minutes after the message was sent.
create or replace function public.request_message_deletion(p_message_id uuid, p_delay_seconds integer default 5)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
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

  if v_row.created_at < now() - interval '15 minutes' then
    raise exception 'Delete for everyone is only available for 15 minutes after sending';
  end if;

  update public.message_deletion_requests
     set cancelled_at = now()
   where message_id = p_message_id
     and executed_at is null
     and cancelled_at is null;

  v_after := now() + make_interval(secs => v_delay);

  insert into public.message_deletion_requests (message_id, conversation_id, requested_by, execute_after)
  values (p_message_id, v_row.conversation_id, v_uid, v_after)
  returning id into v_id;

  return jsonb_build_object('request_id', v_id, 'execute_after', v_after, 'already_deleted', false);
end;
$function$;
