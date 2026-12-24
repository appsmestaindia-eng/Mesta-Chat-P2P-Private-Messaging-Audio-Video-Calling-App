-- peek_send takes two genuinely optional values: a Peek can be text-only, and it
-- can be sent without replying to anything. Declaring the defaults keeps the
-- generated TypeScript honest instead of forcing a null cast at the call site.
create or replace function public.peek_send(
  p_conversation_id uuid,
  p_msg_type public.message_type,
  p_label_ciphertext text,
  p_label_iv text,
  p_ciphertext text,
  p_iv text,
  p_media_path text default null,
  p_media_meta jsonb default null,
  p_display_meta jsonb default null,
  p_reply_to_id uuid default null,
  p_preview_text text default null
)
returns public.messages
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.messages;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not public.can_send_in_conversation(p_conversation_id, v_uid) then
    raise exception 'NOT_A_MEMBER';
  end if;
  if p_msg_type not in ('text', 'image', 'video', 'document', 'voice') then
    raise exception 'UNSUPPORTED_TYPE';
  end if;

  insert into public.messages (
    conversation_id, sender_id, ciphertext, iv, msg_type, media_path, media_meta, reply_to_id, preview_text
  ) values (
    p_conversation_id, v_uid, p_label_ciphertext, p_label_iv, p_msg_type, null,
    coalesce(p_display_meta, '{}'::jsonb) || jsonb_build_object('peek', true),
    p_reply_to_id, p_preview_text
  )
  returning * into v_row;

  insert into public.peek_payloads (
    message_id, conversation_id, sender_id, ciphertext, iv, media_path, media_meta
  ) values (
    v_row.id, p_conversation_id, v_uid, p_ciphertext, p_iv, p_media_path, p_media_meta
  );

  return v_row;
end;
$$;

revoke all on function public.peek_send(uuid, public.message_type, text, text, text, text, text, jsonb, jsonb, uuid, text) from public, anon;
grant execute on function public.peek_send(uuid, public.message_type, text, text, text, text, text, jsonb, jsonb, uuid, text) to authenticated;
