-- View Once: a self-destruct timer for unread View Once messages.
--
-- The sender may attach a deadline to a View Once message. Until it is opened the
-- content is only reachable through peek_open, so the deadline is enforced there:
-- once it passes the ciphertext is deleted and every later open is refused. The
-- timer therefore only ever runs while the message is unread, which is exactly
-- what "self-destruct if nobody opens it" means.

alter table public.peek_payloads
  add column if not exists expires_at timestamptz;

create index if not exists peek_payloads_expires_idx
  on public.peek_payloads (expires_at)
  where expires_at is not null;

-- The previous definition had eleven arguments. Adding a twelfth with a default
-- would leave both overloads callable with eleven arguments, so the old one goes
-- first rather than making every call ambiguous.
drop function if exists public.peek_send(
  uuid, public.message_type, text, text, text, text, text, jsonb, jsonb, uuid, text
);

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
  p_preview_text text default null,
  p_expires_at timestamptz default null
)
returns public.messages
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.messages;
  v_meta jsonb;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not public.can_send_in_conversation(p_conversation_id, v_uid) then
    raise exception 'NOT_A_MEMBER';
  end if;
  if p_msg_type not in ('text', 'image', 'video', 'document', 'voice') then
    raise exception 'UNSUPPORTED_TYPE';
  end if;
  if p_expires_at is not null and p_expires_at <= now() then
    raise exception 'INVALID_EXPIRY';
  end if;

  -- The deadline is public metadata: the card has to show a countdown and an
  -- expired state without ever reading the sealed payload.
  v_meta := coalesce(p_display_meta, '{}'::jsonb) || jsonb_build_object('peek', true);
  if p_expires_at is not null then
    v_meta := v_meta || jsonb_build_object('peekExpiresAt', p_expires_at);
  end if;

  insert into public.messages (
    conversation_id, sender_id, ciphertext, iv, msg_type, media_path, media_meta, reply_to_id, preview_text
  ) values (
    p_conversation_id, v_uid, p_label_ciphertext, p_label_iv, p_msg_type, null,
    v_meta, p_reply_to_id, p_preview_text
  )
  returning * into v_row;

  insert into public.peek_payloads (
    message_id, conversation_id, sender_id, ciphertext, iv, media_path, media_meta, expires_at
  ) values (
    v_row.id, p_conversation_id, v_uid, p_ciphertext, p_iv, p_media_path, p_media_meta, p_expires_at
  );

  return v_row;
end;
$$;

revoke all on function public.peek_send(
  uuid, public.message_type, text, text, text, text, text, jsonb, jsonb, uuid, text, timestamptz
) from public, anon;
grant execute on function public.peek_send(
  uuid, public.message_type, text, text, text, text, text, jsonb, jsonb, uuid, text, timestamptz
) to authenticated;

-- Same single-use gate as before, with the deadline checked before the claim is
-- written. An expired payload is destroyed on the spot, so a later call cannot
-- recover it even if the sweep has not run yet.
create or replace function public.peek_open(p_message_id uuid)
returns table (ciphertext text, iv text, media_path text, media_meta jsonb)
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
    raise exception 'EXPIRED';
  end if;

  begin
    insert into public.peek_views (message_id, viewer_id) values (p_message_id, v_uid);
  exception when unique_violation then
    raise exception 'ALREADY_OPENED';
  end;

  return query
    select v_payload.ciphertext, v_payload.iv, v_payload.media_path, v_payload.media_meta;
end;
$$;

-- Sweeps payloads nobody ever opened. Returns the media paths it dropped so the
-- caller can delete the matching objects from the private bucket; the ciphertext
-- itself is already gone by the time this returns.
create or replace function public.peek_purge_expired()
returns table (media_path text)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
    with gone as (
      delete from public.peek_payloads p
      where p.expires_at is not null and p.expires_at <= now()
      returning p.media_path
    )
    select gone.media_path from gone;
end;
$$;

-- Only the service role sweeps: it has to reach every expired payload, not just
-- the caller's own conversations.
revoke all on function public.peek_purge_expired() from public, anon, authenticated;
grant execute on function public.peek_purge_expired() to service_role;
