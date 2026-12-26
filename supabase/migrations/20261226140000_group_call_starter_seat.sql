-- The person who starts a group call never got a participant row, so the server
-- saw an empty call, and ended it, as soon as the last person who joined left.

create or replace function public.start_group_call(p_conversation_id uuid, p_call_type public.call_type)
returns public.group_calls
language plpgsql security definer
set search_path to 'public'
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

  if not public.can_start_calls(p_conversation_id, v_uid) then
    raise exception 'Only group admins can start calls in this group.';
  end if;

  -- A call whose phones all disappeared without leaving is over. Phones report
  -- every ten seconds.
  update public.group_calls c
  set status = 'ended', ended_at = now()
  where c.conversation_id = p_conversation_id
    and c.status = 'active'
    and c.started_at < now() - interval '5 minutes'
    and not exists (
      select 1 from public.group_call_participants p
      where p.group_call_id = c.id
        and p.status <> 'left'
        and p.last_seen_at > now() - interval '5 minutes'
    );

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

  insert into public.group_call_participants (group_call_id, user_id, status)
  values (v_call.id, v_uid, 'connected')
  on conflict (group_call_id, user_id) do update
    set status = 'connected', left_at = null, last_seen_at = now();

  return v_call;
end;
$$;

create or replace function public.leave_group_call(p_group_call_id uuid)
returns void
language plpgsql security definer
set search_path to 'public'
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'You need to be signed in to leave a call.';
  end if;

  -- One at a time, so two people leaving together cannot both see the other.
  perform 1 from public.group_calls where id = p_group_call_id for update;

  update public.group_call_participants
  set status = 'left', left_at = now()
  where group_call_id = p_group_call_id
    and user_id = v_uid;

  -- Only an empty call ends. Someone not heard from for five minutes is gone.
  update public.group_calls c
  set status = 'ended', ended_at = now()
  where c.id = p_group_call_id
    and c.status = 'active'
    and not exists (
      select 1 from public.group_call_participants p
      where p.group_call_id = c.id
        and p.status <> 'left'
        and p.last_seen_at > now() - interval '5 minutes'
    );
end;
$$;
