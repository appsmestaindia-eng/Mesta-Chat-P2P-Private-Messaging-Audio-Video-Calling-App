-- Group permission enforcement for the two SECURITY DEFINER RPCs.
--
-- RLS policies cannot help here: both functions run as the definer, so the
-- table policies are bypassed entirely. A member could call
-- `start_group_call` or `add_group_members` directly over PostgREST and the
-- `who_can_*` columns would never be consulted. These guards close that hole.

create or replace function public.add_group_members(p_conversation_id uuid, p_user_ids uuid[])
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_member uuid;
  v_max integer;
begin
  if not public.is_conversation_member(p_conversation_id, auth.uid()) then
    raise exception 'not a member of this conversation';
  end if;

  if not public.can_add_members(p_conversation_id, auth.uid()) then
    raise exception 'Only group admins can add members to this group.';
  end if;

  select coalesce((select (value)::text::int from public.platform_settings where key = 'max_group_members'), 256)
  into v_max;

  if (select count(*) from public.conversation_members where conversation_id = p_conversation_id)
     + coalesce(array_length(p_user_ids, 1), 0) > v_max then
    raise exception 'group member limit reached';
  end if;

  foreach v_member in array coalesce(p_user_ids, array[]::uuid[]) loop
    insert into public.conversation_members (conversation_id, user_id, role)
    values (p_conversation_id, v_member, 'member')
    on conflict do nothing;
  end loop;
end;
$function$;

create or replace function public.start_group_call(p_conversation_id uuid, p_call_type call_type)
returns public.group_calls
language plpgsql
security definer
set search_path to 'public'
as $function$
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

  return v_call;
end;
$function$;
