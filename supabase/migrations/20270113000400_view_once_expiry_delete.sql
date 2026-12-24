-- peek_open has to destroy an expired payload and still report the refusal.
-- Raising inside the same block rolls the delete back, so the refusal is returned
-- as a status row instead and the edge function turns it into an error response.
-- The one-time claim is unchanged: the primary key on (message_id, viewer_id) is
-- still what makes a second open impossible.

drop function if exists public.peek_open(uuid);

create function public.peek_open(p_message_id uuid)
returns table (status text, ciphertext text, iv text, media_path text, media_meta jsonb)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_msg public.messages;
  v_payload public.peek_payloads;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;

  select * into v_msg from public.messages where id = p_message_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_msg.sender_id = v_uid then raise exception 'SENDER_CANNOT_OPEN'; end if;
  if not exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = v_msg.conversation_id and cm.user_id = v_uid
  ) then
    raise exception 'NOT_A_MEMBER';
  end if;

  select * into v_payload from public.peek_payloads where message_id = p_message_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_payload.revoked_at is not null then raise exception 'REVOKED'; end if;

  if v_payload.expires_at is not null and v_payload.expires_at <= now() then
    delete from public.peek_payloads where message_id = p_message_id;
    return query select 'EXPIRED'::text, null::text, null::text, null::text, null::jsonb;
    return;
  end if;

  begin
    insert into public.peek_views (message_id, viewer_id) values (p_message_id, v_uid);
  exception when unique_violation then
    raise exception 'ALREADY_OPENED';
  end;

  return query
    select 'OK'::text, v_payload.ciphertext, v_payload.iv, v_payload.media_path, v_payload.media_meta;
end;
$$;

revoke all on function public.peek_open(uuid) from public, anon;
grant execute on function public.peek_open(uuid) to authenticated;
