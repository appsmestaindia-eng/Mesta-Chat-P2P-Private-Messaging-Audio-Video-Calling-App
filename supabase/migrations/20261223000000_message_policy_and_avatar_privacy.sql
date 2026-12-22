-- ============================================================================
-- Part 1/3: "Who can message me" — Everyone | Through Friend Request
-- ============================================================================
-- A separate column is used instead of reusing privacy_settings.who_can_message
-- (a 4-value visibility_level). Reusing it would silently reinterpret every
-- existing user's saved preference, which the requirement forbids.

create type public.message_policy as enum ('everyone', 'friend_request');

alter table public.privacy_settings
  add column if not exists message_policy public.message_policy not null default 'everyone';

-- ---------------------------------------------------------------- friendship
create or replace function public.is_friend(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.friend_requests
    where status = 'accepted'
      and (
        (sender_id = a and receiver_id = b)
        or (sender_id = b and receiver_id = a)
      )
  );
$$;

-- ------------------------------------------------------------- can_message
-- Preserves the existing who_can_message visibility rules and adds the new
-- friend-request gate on top. Both must pass.
create or replace function public.can_message(p_sender uuid, p_receiver uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  lvl public.visibility_level;
  policy public.message_policy;
begin
  if p_sender = p_receiver then return true; end if;
  if public.is_blocked(p_sender, p_receiver) then return false; end if;

  -- New gate: the receiver may require an accepted friend request.
  select message_policy into policy
  from public.privacy_settings where user_id = p_receiver;
  if policy = 'friend_request' and not public.is_friend(p_sender, p_receiver) then
    return false;
  end if;

  -- Existing visibility rules.
  select who_can_message into lvl
  from public.privacy_settings where user_id = p_receiver;
  if lvl is null or lvl = 'everyone' then return true; end if;
  if lvl = 'nobody' then return false; end if;
  if lvl = 'contacts' then return public.is_contact(p_receiver, p_sender); end if;
  return exists (
    select 1 from public.privacy_exceptions
    where user_id = p_receiver and target_id = p_sender and field = 'message' and allowed
  );
end;
$$;

-- ------------------------------------------------------- create_conversation
-- Existing direct conversations are returned before the gate, so conversations
-- that predate a privacy change keep working. Only new direct conversations
-- are subject to the friend-request requirement.
create or replace function public.create_conversation(
  p_type public.conversation_type,
  p_title text,
  p_member_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_uid uuid := auth.uid();
  v_member uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  if p_type = 'direct' then
    if coalesce(array_length(p_member_ids, 1), 0) <> 1 then
      raise exception 'direct conversations require exactly one peer';
    end if;

    select c.id into v_id
    from public.conversations c
    join public.conversation_members a on a.conversation_id = c.id and a.user_id = v_uid
    join public.conversation_members b on b.conversation_id = c.id and b.user_id = p_member_ids[1]
    where c.type = 'direct'
    limit 1;

    if v_id is not null then
      return v_id;
    end if;

    -- No existing conversation: the receiver's message policy applies.
    if not public.can_message(v_uid, p_member_ids[1]) then
      raise exception 'This person only accepts messages from friends. Send a friend request first.'
        using errcode = '42501';
    end if;
  end if;

  insert into public.conversations (type, title, created_by)
  values (p_type, nullif(trim(coalesce(p_title, '')), ''), v_uid)
  returning id into v_id;

  insert into public.conversation_members (conversation_id, user_id, role)
  values (v_id, v_uid, 'owner');

  foreach v_member in array coalesce(p_member_ids, array[]::uuid[]) loop
    if v_member <> v_uid then
      insert into public.conversation_members (conversation_id, user_id, role)
      values (v_id, v_member, 'member')
      on conflict do nothing;
    end if;
  end loop;

  return v_id;
end;
$$;

-- ============================================================================
-- Part 4: profile photo privacy
-- ============================================================================
-- Root cause: the avatars bucket was public, so every avatar had a permanent
-- unauthenticated URL. Nulling avatar_url in public_profiles hid the link but
-- left the object readable by anyone who knew or guessed the path
-- (<user-id>/<filename>). The bucket is now private and reads are authorized
-- per object against the owner's profile_photo visibility.

update storage.buckets set public = false where id = 'avatars';

drop policy if exists "avatars_public_read" on storage.objects;

drop policy if exists "avatars_owner_or_permitted_read" on storage.objects;
create policy "avatars_owner_or_permitted_read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'avatars'
    and (
      -- The owner always sees their own photo.
      (storage.foldername(name))[1] = auth.uid()::text
      -- Otherwise the owner's profile_photo visibility decides.
      or (
        (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
        and public.can_view_field(
          ((storage.foldername(name))[1])::uuid,
          auth.uid(),
          'profile_photo'
        )
      )
    )
  );
