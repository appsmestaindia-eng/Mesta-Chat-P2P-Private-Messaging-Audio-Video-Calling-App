-- MESTA CHAT — advanced group management schema
-- Run AFTER tasks/APPLY_ALL.sql (which creates group_invites).
-- Every function is SECURITY DEFINER and re-checks the caller's role server-side.

-- ---------------------------------------------------------------- helpers

create or replace function public.group_role(p_conversation uuid, p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(
    (select role::text from conversation_members
      where conversation_id = p_conversation and user_id = p_user),
    'none');
$$;

create or replace function public.is_group_admin(p_conversation uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.group_role(p_conversation, p_user) in ('owner', 'admin');
$$;

create or replace function public.has_group_perm(p_conversation uuid, p_user uuid, p_perm text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.group_role(p_conversation, p_user) = 'owner' then true
    when public.group_role(p_conversation, p_user) <> 'admin' then false
    else coalesce((
      select case p_perm
        when 'add_members'      then can_add_members
        when 'remove_members'   then can_remove_members
        when 'invite'           then can_invite
        when 'edit_profile'     then can_edit_profile
        when 'promote'          then can_promote
        when 'delete_messages'  then can_delete_messages
        when 'manage_settings'  then can_manage_settings
        when 'approve_members'  then can_approve_members
        else false end
      from group_admin_permissions
      where conversation_id = p_conversation and user_id = p_user
        and (expires_at is null or expires_at > now())
    ), false)
  end;
$$;

-- ---------------------------------------------------------------- tables

create table if not exists public.group_settings (
  conversation_id uuid primary key references conversations(id) on delete cascade,
  group_username text unique,
  description text,
  cover_url text,
  theme text not null default 'purple',
  welcome_message text,
  who_can_add text not null default 'everyone'
    check (who_can_add in ('everyone','contacts','admins','nobody')),
  who_can_edit text not null default 'admins'
    check (who_can_edit in ('everyone','admins','owner')),
  who_can_invite text not null default 'admins'
    check (who_can_invite in ('everyone','admins','owner')),
  who_can_view_members text not null default 'everyone'
    check (who_can_view_members in ('everyone','members','admins')),
  messaging_mode text not null default 'everyone'
    check (messaging_mode in ('everyone','admins')),
  slow_mode_seconds int not null default 0 check (slow_mode_seconds >= 0),
  disappearing_seconds int check (disappearing_seconds is null or disappearing_seconds > 0),
  require_join_approval boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.group_admin_permissions (
  conversation_id uuid not null references conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  can_add_members boolean not null default true,
  can_remove_members boolean not null default true,
  can_invite boolean not null default true,
  can_edit_profile boolean not null default false,
  can_promote boolean not null default false,
  can_delete_messages boolean not null default true,
  can_manage_settings boolean not null default false,
  can_approve_members boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table if not exists public.group_join_requests (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  unique (conversation_id, user_id)
);

create table if not exists public.group_activity (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_id uuid,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists group_activity_conv_idx
  on public.group_activity (conversation_id, created_at desc);
create index if not exists group_join_requests_conv_idx
  on public.group_join_requests (conversation_id, status);

-- ---------------------------------------------------------------- RLS

alter table public.group_settings enable row level security;
alter table public.group_admin_permissions enable row level security;
alter table public.group_join_requests enable row level security;
alter table public.group_activity enable row level security;

drop policy if exists group_settings_read on public.group_settings;
create policy group_settings_read on public.group_settings for select
  using (exists (select 1 from conversation_members m
    where m.conversation_id = group_settings.conversation_id and m.user_id = auth.uid()));

drop policy if exists group_perms_read on public.group_admin_permissions;
create policy group_perms_read on public.group_admin_permissions for select
  using (user_id = auth.uid() or public.group_role(conversation_id, auth.uid()) = 'owner');

drop policy if exists group_requests_read on public.group_join_requests;
create policy group_requests_read on public.group_join_requests for select
  using (user_id = auth.uid() or public.is_group_admin(conversation_id, auth.uid()));

drop policy if exists group_activity_read on public.group_activity;
create policy group_activity_read on public.group_activity for select
  using (public.is_group_admin(conversation_id, auth.uid()));

-- ---------------------------------------------------------------- settings

create or replace function public.ensure_group_settings(p_conversation uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into group_settings (conversation_id) values (p_conversation)
  on conflict (conversation_id) do nothing;
end;
$$;

create or replace function public.update_group_settings(
  p_conversation uuid,
  p_patch jsonb
) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_group_perm(p_conversation, auth.uid(), 'manage_settings') then
    raise exception 'Not allowed to change group settings';
  end if;
  perform public.ensure_group_settings(p_conversation);
  update group_settings set
    description = coalesce(p_patch->>'description', description),
    group_username = coalesce(p_patch->>'group_username', group_username),
    cover_url = coalesce(p_patch->>'cover_url', cover_url),
    theme = coalesce(p_patch->>'theme', theme),
    welcome_message = coalesce(p_patch->>'welcome_message', welcome_message),
    who_can_add = coalesce(p_patch->>'who_can_add', who_can_add),
    who_can_edit = coalesce(p_patch->>'who_can_edit', who_can_edit),
    who_can_invite = coalesce(p_patch->>'who_can_invite', who_can_invite),
    who_can_view_members = coalesce(p_patch->>'who_can_view_members', who_can_view_members),
    messaging_mode = coalesce(p_patch->>'messaging_mode', messaging_mode),
    slow_mode_seconds = coalesce((p_patch->>'slow_mode_seconds')::int, slow_mode_seconds),
    disappearing_seconds = coalesce((p_patch->>'disappearing_seconds')::int, disappearing_seconds),
    require_join_approval = coalesce((p_patch->>'require_join_approval')::boolean, require_join_approval),
    updated_at = now()
  where conversation_id = p_conversation;

  insert into group_activity (conversation_id, actor_id, action, detail)
  values (p_conversation, auth.uid(), 'settings_updated', p_patch);
end;
$$;

-- ---------------------------------------------------------------- roles

create or replace function public.set_group_admin(
  p_conversation uuid,
  p_user uuid,
  p_role text,
  p_expires_at timestamptz default null
) returns void language plpgsql security definer set search_path = public as $$
declare v_caller_role text := public.group_role(p_conversation, auth.uid());
begin
  if v_caller_role <> 'owner' and not public.has_group_perm(p_conversation, auth.uid(), 'promote') then
    raise exception 'Not allowed to change roles';
  end if;
  if p_role not in ('admin','member') then
    raise exception 'Invalid role';
  end if;
  if public.group_role(p_conversation, p_user) = 'owner' then
    raise exception 'The owner cannot be demoted';
  end if;

  update conversation_members set role = p_role::member_role
  where conversation_id = p_conversation and user_id = p_user;

  if p_role = 'admin' then
    insert into group_admin_permissions (conversation_id, user_id, expires_at)
    values (p_conversation, p_user, p_expires_at)
    on conflict (conversation_id, user_id) do update set expires_at = excluded.expires_at;
  else
    delete from group_admin_permissions
    where conversation_id = p_conversation and user_id = p_user;
  end if;

  insert into group_activity (conversation_id, actor_id, action, target_id, detail)
  values (p_conversation, auth.uid(), 'role_changed', p_user,
          jsonb_build_object('role', p_role, 'expires_at', p_expires_at));
end;
$$;

create or replace function public.set_admin_permission(
  p_conversation uuid,
  p_user uuid,
  p_perm text,
  p_value boolean
) returns void language plpgsql security definer set search_path = public as $$
begin
  if public.group_role(p_conversation, auth.uid()) <> 'owner' then
    raise exception 'Only the owner can change admin permissions';
  end if;
  if p_perm not in ('can_add_members','can_remove_members','can_invite','can_edit_profile',
                    'can_promote','can_delete_messages','can_manage_settings','can_approve_members') then
    raise exception 'Unknown permission';
  end if;
  execute format(
    'update group_admin_permissions set %I = $1 where conversation_id = $2 and user_id = $3',
    p_perm) using p_value, p_conversation, p_user;
  insert into group_activity (conversation_id, actor_id, action, target_id, detail)
  values (p_conversation, auth.uid(), 'permission_changed', p_user,
          jsonb_build_object('permission', p_perm, 'value', p_value));
end;
$$;

create or replace function public.transfer_group_ownership(p_conversation uuid, p_new_owner uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_old uuid := auth.uid();
begin
  if public.group_role(p_conversation, v_old) <> 'owner' then
    raise exception 'Only the owner can transfer ownership';
  end if;
  if public.group_role(p_conversation, p_new_owner) not in ('admin','member') then
    raise exception 'The new owner must be a member of this group';
  end if;
  update conversation_members set role = 'admin'::member_role
    where conversation_id = p_conversation and user_id = v_old;
  update conversation_members set role = 'owner'::member_role
    where conversation_id = p_conversation and user_id = p_new_owner;
  delete from group_admin_permissions
    where conversation_id = p_conversation and user_id in (v_old, p_new_owner);
  insert into group_activity (conversation_id, actor_id, action, target_id)
  values (p_conversation, v_old, 'ownership_transferred', p_new_owner);
end;
$$;

-- ---------------------------------------------------------------- join requests

create or replace function public.request_group_join(p_conversation uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_approval boolean;
begin
  if exists (select 1 from conversation_members
             where conversation_id = p_conversation and user_id = auth.uid()) then
    return 'already_member';
  end if;
  select require_join_approval into v_approval from group_settings where conversation_id = p_conversation;
  if coalesce(v_approval, false) then
    insert into group_join_requests (conversation_id, user_id) values (p_conversation, auth.uid())
    on conflict (conversation_id, user_id) do update set status = 'pending', decided_at = null;
    return 'pending';
  end if;
  insert into conversation_members (conversation_id, user_id, role)
  values (p_conversation, auth.uid(), 'member'::member_role)
  on conflict do nothing;
  return 'joined';
end;
$$;

create or replace function public.decide_join_request(p_request uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_conv uuid; v_user uuid;
begin
  select conversation_id, user_id into v_conv, v_user
  from group_join_requests where id = p_request and status = 'pending';
  if v_conv is null then raise exception 'Request not found'; end if;
  if not public.has_group_perm(v_conv, auth.uid(), 'approve_members') then
    raise exception 'Not allowed to approve members';
  end if;
  update group_join_requests set status = case when p_approve then 'approved' else 'rejected' end,
    decided_by = auth.uid(), decided_at = now() where id = p_request;
  if p_approve then
    insert into conversation_members (conversation_id, user_id, role)
    values (v_conv, v_user, 'member'::member_role) on conflict do nothing;
  end if;
  insert into group_activity (conversation_id, actor_id, action, target_id, detail)
  values (v_conv, auth.uid(), case when p_approve then 'join_approved' else 'join_rejected' end,
          v_user, '{}'::jsonb);
end;
$$;

-- ---------------------------------------------------------------- messaging gate

create or replace function public.can_send_in_group(p_conversation uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when not exists (select 1 from conversation_members
      where conversation_id = p_conversation and user_id = auth.uid()) then false
    when coalesce((select messaging_mode from group_settings
      where conversation_id = p_conversation), 'everyone') = 'admins'
      then public.is_group_admin(p_conversation, auth.uid())
    else true
  end;
$$;

-- ---------------------------------------------------------------- realtime

do $$
begin
  begin execute 'alter publication supabase_realtime add table public.group_settings'; exception when others then null; end;
  begin execute 'alter publication supabase_realtime add table public.group_join_requests'; exception when others then null; end;
  begin execute 'alter publication supabase_realtime add table public.group_activity'; exception when others then null; end;
end $$;
