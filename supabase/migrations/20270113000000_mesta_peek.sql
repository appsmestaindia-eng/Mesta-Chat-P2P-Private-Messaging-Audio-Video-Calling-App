-- Mesta Peek: one-time view messages.
--
-- The content of a Peek never lives on the message row. `messages` carries only
-- a decoy label so the thread, the conversation list and push notifications keep
-- working, while the real ciphertext sits in `peek_payloads`. That table has RLS
-- enabled and no policies at all, so no client role can read it directly: the
-- only way in is through the SECURITY DEFINER functions below. That is what
-- makes "open once" a server rule instead of a UI rule.

create table public.peek_payloads (
  message_id uuid primary key references public.messages(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  ciphertext text not null,
  iv text not null,
  media_path text,
  media_meta jsonb,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.peek_payloads enable row level security;

create table public.peek_views (
  message_id uuid not null references public.messages(id) on delete cascade,
  viewer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (message_id, viewer_id)
);

alter table public.peek_views enable row level security;

create index peek_views_viewer_idx on public.peek_views (viewer_id);

-- A policy on peek_views cannot read messages inline without inheriting the
-- caller's RLS, so the sender check is a definer function.
create or replace function public.peek_is_sender(p_message_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.messages m
    where m.id = p_message_id and m.sender_id = auth.uid()
  );
$$;

create policy peek_views_select_own on public.peek_views
  for select to authenticated using (viewer_id = auth.uid());

create policy peek_views_select_sender on public.peek_views
  for select to authenticated using (public.peek_is_sender(message_id));

create policy peek_views_select_admin on public.peek_views
  for select to authenticated using (is_admin());

create policy peek_views_delete_admin on public.peek_views
  for delete to authenticated using (is_admin());

-- Creates the thread row and the sealed payload in one transaction. The message
-- row keeps a decoy label so previews and notifications never touch the content.
create or replace function public.peek_send(
  p_conversation_id uuid,
  p_msg_type public.message_type,
  p_label_ciphertext text,
  p_label_iv text,
  p_ciphertext text,
  p_iv text,
  p_media_path text,
  p_media_meta jsonb,
  p_display_meta jsonb,
  p_reply_to_id uuid,
  p_preview_text text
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

-- The single-use gate. The primary key on (message_id, viewer_id) is the lock:
-- two devices racing for the same account both reach the insert, exactly one
-- commits, and the loser is told the Peek is already open.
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

  begin
    insert into public.peek_views (message_id, viewer_id) values (p_message_id, v_uid);
  exception when unique_violation then
    raise exception 'ALREADY_OPENED';
  end;

  return query
    select v_payload.ciphertext, v_payload.iv, v_payload.media_path, v_payload.media_meta;
end;
$$;

create or replace function public.peek_revoke(p_message_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_sender uuid;
  v_revoked timestamptz;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;

  select sender_id into v_sender from public.messages where id = p_message_id;
  if v_sender is null then raise exception 'NOT_FOUND'; end if;
  if v_sender <> v_uid then raise exception 'NOT_SENDER'; end if;

  select revoked_at into v_revoked from public.peek_payloads where message_id = p_message_id;
  if v_revoked is not null then return true; end if;
  if exists (select 1 from public.peek_views where message_id = p_message_id) then
    raise exception 'ALREADY_VIEWED';
  end if;

  update public.peek_payloads set revoked_at = now() where message_id = p_message_id;
  return true;
end;
$$;

-- Per-recipient view state. In a group every member gets their own row, so one
-- person opening the Peek never consumes it for anybody else.
create or replace function public.peek_status(p_message_id uuid)
returns table (user_id uuid, viewed_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_msg public.messages;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;

  select * into v_msg from public.messages where id = p_message_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_msg.sender_id <> v_uid and not is_admin() then raise exception 'NOT_SENDER'; end if;

  return query
    select cm.user_id, pv.viewed_at
    from public.conversation_members cm
    left join public.peek_views pv
      on pv.message_id = p_message_id and pv.viewer_id = cm.user_id
    where cm.conversation_id = v_msg.conversation_id
      and cm.user_id <> v_msg.sender_id
    order by pv.viewed_at nulls last, cm.user_id;
end;
$$;

revoke all on function public.peek_is_sender(uuid) from public, anon;
revoke all on function public.peek_send(uuid, public.message_type, text, text, text, text, text, jsonb, jsonb, uuid, text) from public, anon;
revoke all on function public.peek_open(uuid) from public, anon;
revoke all on function public.peek_revoke(uuid) from public, anon;
revoke all on function public.peek_status(uuid) from public, anon;

grant execute on function public.peek_is_sender(uuid) to authenticated;
grant execute on function public.peek_send(uuid, public.message_type, text, text, text, text, text, jsonb, jsonb, uuid, text) to authenticated;
grant execute on function public.peek_open(uuid) to authenticated;
grant execute on function public.peek_revoke(uuid) to authenticated;
grant execute on function public.peek_status(uuid) to authenticated;

-- Peek media lives in its own private bucket. The public `media` bucket cannot
-- be used: a public object URL would hand the ciphertext to anyone who saw it.
create policy peek_media_owner_write on storage.objects
  for insert to authenticated
  with check (bucket_id = 'peek_media' and (storage.foldername(name))[1] = auth.uid()::text);

create policy peek_media_owner_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'peek_media' and (storage.foldername(name))[1] = auth.uid()::text);

alter publication supabase_realtime add table public.peek_views;
