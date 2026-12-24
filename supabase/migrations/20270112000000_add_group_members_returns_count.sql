-- add_group_members returned void, so the client could not tell how many rows
-- were actually inserted. It reported "N members added" for every selected user
-- even when `on conflict do nothing` skipped them all, and the member count
-- never matched what the user was told. Return the real inserted count, dedupe
-- the input, and stop counting already-present members against the group limit.

drop function if exists public.add_group_members(uuid, uuid[]);

create function public.add_group_members(
  p_conversation_id uuid,
  p_user_ids uuid[]
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member uuid;
  v_max integer;
  v_added integer := 0;
  v_ids uuid[];
begin
  if not public.is_conversation_member(p_conversation_id, auth.uid()) then
    raise exception 'not a member of this conversation';
  end if;

  if not public.can_add_members(p_conversation_id, auth.uid()) then
    raise exception 'Only group admins can add members to this group.';
  end if;

  -- The same id twice must never count twice.
  select coalesce(array_agg(distinct x), array[]::uuid[])
  into v_ids
  from unnest(coalesce(p_user_ids, array[]::uuid[])) as x;

  if coalesce(array_length(v_ids, 1), 0) = 0 then
    return 0;
  end if;

  select coalesce((select (value)::text::int from public.platform_settings where key = 'max_group_members'), 256)
  into v_max;

  -- Only ids that are not already members can push the group over the limit.
  if (select count(*) from public.conversation_members where conversation_id = p_conversation_id)
     + (select count(*) from unnest(v_ids) as x
        where not exists (
          select 1 from public.conversation_members m
          where m.conversation_id = p_conversation_id and m.user_id = x
        )) > v_max then
    raise exception 'group member limit reached';
  end if;

  foreach v_member in array v_ids loop
    insert into public.conversation_members (conversation_id, user_id, role)
    values (p_conversation_id, v_member, 'member')
    on conflict do nothing;
    if found then
      v_added := v_added + 1;
    end if;
  end loop;

  return v_added;
end;
$$;
