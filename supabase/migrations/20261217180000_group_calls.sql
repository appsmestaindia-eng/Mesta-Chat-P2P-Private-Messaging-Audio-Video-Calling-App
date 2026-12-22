-- Group audio/video calling.
--
-- Every participant owns an independent session row. Leaving, muting or losing
-- connectivity only ever touches that participant's own row, so a group call
-- can never be torn down by one member walking away. Only the call creator or a
-- group admin may end the call for everyone.

create table if not exists public.group_calls (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  call_type public.call_type not null default 'audio',
  status text not null default 'active' check (status in ('active', 'ended')),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create index if not exists group_calls_conversation_idx
  on public.group_calls (conversation_id, status);

create table if not exists public.group_call_participants (
  id uuid primary key default gen_random_uuid(),
  group_call_id uuid not null references public.group_calls(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'joining'
    check (status in ('joining', 'connected', 'reconnecting', 'left')),
  audio_enabled boolean not null default true,
  video_enabled boolean not null default false,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  last_seen_at timestamptz not null default now(),
  unique (group_call_id, user_id)
);

create index if not exists group_call_participants_call_idx
  on public.group_call_participants (group_call_id, status);

-- Local admin check. The advanced-groups helper is not present in every
-- environment, so group-call permissions resolve the role directly.
create or replace function public.group_call_is_admin(p_conversation uuid, p_user uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.conversation_members
    where conversation_id = p_conversation
      and user_id = p_user
      and role::text in ('owner', 'admin')
  );
$$;

alter table public.group_calls enable row level security;
alter table public.group_call_participants enable row level security;

-- Read: any member of the conversation the call belongs to.
drop policy if exists group_calls_select_member on public.group_calls;
create policy group_calls_select_member on public.group_calls for select
  using (public.is_conversation_member(conversation_id, auth.uid()));

-- Writes go through the SECURITY DEFINER functions below, which re-check
-- membership and admin rights. Direct inserts are limited to the creator.
drop policy if exists group_calls_insert_creator on public.group_calls;
create policy group_calls_insert_creator on public.group_calls for insert
  with check (
    created_by = auth.uid()
    and public.is_conversation_member(conversation_id, auth.uid())
  );

drop policy if exists group_calls_update_admin on public.group_calls;
create policy group_calls_update_admin on public.group_calls for update
  using (
    created_by = auth.uid()
    or public.group_call_is_admin(conversation_id, auth.uid())
  )
  with check (
    created_by = auth.uid()
    or public.group_call_is_admin(conversation_id, auth.uid())
  );

drop policy if exists group_participants_select_member on public.group_call_participants;
create policy group_participants_select_member on public.group_call_participants for select
  using (
    exists (
      select 1
      from public.group_calls gc
      where gc.id = group_call_id
        and public.is_conversation_member(gc.conversation_id, auth.uid())
    )
  );

-- A participant may only ever write their own row.
drop policy if exists group_participants_insert_self on public.group_call_participants;
create policy group_participants_insert_self on public.group_call_participants for insert
  with check (user_id = auth.uid());

drop policy if exists group_participants_update_self on public.group_call_participants;
create policy group_participants_update_self on public.group_call_participants for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

/* ------------------------------------------------------------- lifecycle RPCs */

-- Start a group call, or rejoin the one already running in this conversation.
create or replace function public.start_group_call(
  p_conversation_id uuid,
  p_call_type public.call_type
)
returns public.group_calls
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_type text;
  v_call public.group_calls;
begin
  if v_uid is null then
    raise exception 'You need to be signed in to start a call.';
  end if;

  select type::text into v_type
  from public.conversations
  where id = p_conversation_id;

  if v_type is null then
    raise exception 'Conversation not found.';
  end if;

  if v_type <> 'group' then
    raise exception 'Group calling is only available in group conversations.';
  end if;

  if not public.is_conversation_member(p_conversation_id, v_uid) then
    raise exception 'You are not a member of this group.';
  end if;

  select * into v_call
  from public.group_calls
  where conversation_id = p_conversation_id
    and status = 'active'
  order by started_at desc
  limit 1;

  if v_call.id is null then
    insert into public.group_calls (conversation_id, created_by, call_type)
    values (p_conversation_id, v_uid, p_call_type)
    returning * into v_call;
  end if;

  insert into public.group_call_participants (group_call_id, user_id, status, video_enabled)
  values (v_call.id, v_uid, 'connected', p_call_type = 'video')
  on conflict (group_call_id, user_id) do update
    set status = 'connected',
        left_at = null,
        last_seen_at = now(),
        video_enabled = excluded.video_enabled;

  return v_call;
end;
$$;

-- Join an existing group call. Rejoining after a drop restores the same row.
create or replace function public.join_group_call(p_group_call_id uuid)
returns public.group_call_participants
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_call public.group_calls;
  v_row public.group_call_participants;
begin
  if v_uid is null then
    raise exception 'You need to be signed in to join a call.';
  end if;

  select * into v_call from public.group_calls where id = p_group_call_id;

  if v_call.id is null then
    raise exception 'Call not found.';
  end if;

  if v_call.status <> 'active' then
    raise exception 'This call has already ended.';
  end if;

  if not public.is_conversation_member(v_call.conversation_id, v_uid) then
    raise exception 'You are not a member of this group.';
  end if;

  insert into public.group_call_participants (group_call_id, user_id, status)
  values (p_group_call_id, v_uid, 'connected')
  on conflict (group_call_id, user_id) do update
    set status = 'connected',
        left_at = null,
        last_seen_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

-- Leave the call. Only this participant's session is closed. When the last
-- participant leaves, the empty call session is closed automatically.
create or replace function public.leave_group_call(p_group_call_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_remaining integer;
begin
  if v_uid is null then
    raise exception 'You need to be signed in to leave a call.';
  end if;

  update public.group_call_participants
  set status = 'left', left_at = now()
  where group_call_id = p_group_call_id
    and user_id = v_uid;

  select count(*) into v_remaining
  from public.group_call_participants
  where group_call_id = p_group_call_id
    and status <> 'left';

  if v_remaining = 0 then
    update public.group_calls
    set status = 'ended', ended_at = now()
    where id = p_group_call_id
      and status = 'active';
  end if;
end;
$$;

-- End the call for everyone. Restricted to the creator or a group admin.
create or replace function public.end_group_call_for_all(p_group_call_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_call public.group_calls;
begin
  if v_uid is null then
    raise exception 'You need to be signed in to end a call.';
  end if;

  select * into v_call from public.group_calls where id = p_group_call_id;

  if v_call.id is null then
    raise exception 'Call not found.';
  end if;

  if v_call.created_by <> v_uid
     and not public.group_call_is_admin(v_call.conversation_id, v_uid) then
    raise exception 'Only the call creator or a group admin can end the call for everyone.';
  end if;

  update public.group_calls
  set status = 'ended', ended_at = now()
  where id = p_group_call_id;

  update public.group_call_participants
  set status = 'left', left_at = now()
  where group_call_id = p_group_call_id
    and status <> 'left';
end;
$$;

-- Publish this participant's own media state.
create or replace function public.set_group_participant_media(
  p_group_call_id uuid,
  p_audio boolean,
  p_video boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return;
  end if;

  update public.group_call_participants
  set audio_enabled = p_audio,
      video_enabled = p_video,
      last_seen_at = now()
  where group_call_id = p_group_call_id
    and user_id = v_uid;
end;
$$;

-- Keep-alive. A participant that stops heartbeating is treated as reconnecting
-- by the other clients, but their session row is preserved so they can return.
create or replace function public.heartbeat_group_call(p_group_call_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return;
  end if;

  update public.group_call_participants
  set last_seen_at = now(),
      status = case when status = 'reconnecting' then 'connected' else status end
  where group_call_id = p_group_call_id
    and user_id = v_uid
    and status <> 'left';
end;
$$;

-- Flag this participant as reconnecting without disturbing anyone else.
create or replace function public.mark_group_participant_reconnecting(p_group_call_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return;
  end if;

  update public.group_call_participants
  set status = 'reconnecting', last_seen_at = now()
  where group_call_id = p_group_call_id
    and user_id = v_uid
    and status = 'connected';
end;
$$;

-- The live call for a conversation, if any.
create or replace function public.active_group_call(p_conversation_id uuid)
returns public.group_calls
language sql
security definer
set search_path = public
stable
as $$
  select *
  from public.group_calls
  where conversation_id = p_conversation_id
    and status = 'active'
    and public.is_conversation_member(p_conversation_id, auth.uid())
  order by started_at desc
  limit 1;
$$;

grant execute on function public.start_group_call(uuid, public.call_type) to authenticated;
grant execute on function public.join_group_call(uuid) to authenticated;
grant execute on function public.leave_group_call(uuid) to authenticated;
grant execute on function public.end_group_call_for_all(uuid) to authenticated;
grant execute on function public.set_group_participant_media(uuid, boolean, boolean) to authenticated;
grant execute on function public.heartbeat_group_call(uuid) to authenticated;
grant execute on function public.mark_group_participant_reconnecting(uuid) to authenticated;
grant execute on function public.active_group_call(uuid) to authenticated;

/* ------------------------------------------------------------------ realtime */

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'group_calls'
  ) then
    alter publication supabase_realtime add table public.group_calls;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'group_call_participants'
  ) then
    alter publication supabase_realtime add table public.group_call_participants;
  end if;
end;
$$;
