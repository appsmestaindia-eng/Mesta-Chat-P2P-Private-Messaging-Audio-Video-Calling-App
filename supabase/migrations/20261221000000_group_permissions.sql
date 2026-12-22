-- Granular group permissions.
--
-- Every control added here is enforced by RLS or a trigger, so hiding a button
-- in the UI is never the only thing standing between a member and an action.
-- Defaults are 'everyone', which is exactly how groups behaved before this
-- migration, so no existing group changes behaviour.

do $$
begin
  if not exists (select 1 from pg_type where typname = 'group_permission') then
    create type public.group_permission as enum ('everyone', 'admins');
  end if;
end $$;

-- The UI has always offered an "Admin" role, but member_role only contained
-- member and owner, so choosing Admin failed at the database. Adding the value
-- makes that existing control real instead of adding a second concept.
alter type public.member_role add value if not exists 'admin';

alter table public.conversations
  add column if not exists who_can_send public.group_permission not null default 'everyone',
  add column if not exists who_can_add_members public.group_permission not null default 'everyone',
  add column if not exists who_can_start_calls public.group_permission not null default 'everyone',
  add column if not exists who_can_pin public.group_permission not null default 'everyone';

-- Owner or admin of a group. SECURITY DEFINER so the lookup does not recurse
-- through conversation_members RLS.
create or replace function public.is_conversation_admin(cid uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select exists (
    select 1
    from public.conversation_members m
    where m.conversation_id = cid
      and m.user_id = uid
      and m.role::text in ('owner', 'admin')
  );
$$;

-- Direct conversations have no admins, so every permission check passes there.
-- The setting is only meaningful for groups.
create or replace function public.conversation_permission(cid uuid, p_column text)
returns public.group_permission
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  v_type public.conversation_type;
  v_value public.group_permission;
begin
  select c.type, case p_column
                   when 'send' then c.who_can_send
                   when 'add_members' then c.who_can_add_members
                   when 'start_calls' then c.who_can_start_calls
                   when 'pin' then c.who_can_pin
                 end
    into v_type, v_value
  from public.conversations c
  where c.id = cid;

  if v_type is null or v_type = 'direct' then
    return 'everyone';
  end if;

  return coalesce(v_value, 'everyone');
end;
$$;

create or replace function public.can_send_in_conversation(cid uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select public.is_conversation_member(cid, uid)
     and (
       public.conversation_permission(cid, 'send') = 'everyone'
       or public.is_conversation_admin(cid, uid)
     );
$$;

create or replace function public.can_add_members(cid uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select public.is_conversation_member(cid, uid)
     and (
       public.conversation_permission(cid, 'add_members') = 'everyone'
       or public.is_conversation_admin(cid, uid)
     );
$$;

create or replace function public.can_start_calls(cid uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select public.is_conversation_member(cid, uid)
     and (
       public.conversation_permission(cid, 'start_calls') = 'everyone'
       or public.is_conversation_admin(cid, uid)
     );
$$;

create or replace function public.can_pin_in_conversation(cid uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select public.is_conversation_member(cid, uid)
     and (
       public.conversation_permission(cid, 'pin') = 'everyone'
       or public.is_conversation_admin(cid, uid)
     );
$$;

-- RLS cannot compare OLD and NEW, so a trigger guards the permission columns.
-- Without this any member could widen their own permissions through the
-- existing conversations_update_member policy.
create or replace function public.enforce_group_permission_changes()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if new.who_can_send is distinct from old.who_can_send
     or new.who_can_add_members is distinct from old.who_can_add_members
     or new.who_can_start_calls is distinct from old.who_can_start_calls
     or new.who_can_pin is distinct from old.who_can_pin then
    -- auth.uid() is null for the service role, which bypasses RLS by design.
    if auth.uid() is not null
       and not public.is_conversation_admin(old.id, auth.uid())
       and not public.is_admin() then
      raise exception 'Only the group owner or an admin can change group permissions.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_group_permission_changes on public.conversations;
create trigger trg_enforce_group_permission_changes
  before update on public.conversations
  for each row
  execute function public.enforce_group_permission_changes();

-- Messages: sending is now gated by who_can_send.
drop policy if exists messages_insert_member on public.messages;
create policy messages_insert_member on public.messages
  for insert
  with check (
    sender_id = auth.uid()
    and public.can_send_in_conversation(conversation_id, auth.uid())
  );

-- Members: adding someone else is gated by who_can_add_members.
-- Joining yourself stays allowed so group creation and rejoin keep working.
drop policy if exists members_insert_member on public.conversation_members;
create policy members_insert_member on public.conversation_members
  for insert
  with check (
    public.is_conversation_member(conversation_id, auth.uid())
    and (
      user_id = auth.uid()
      or public.can_add_members(conversation_id, auth.uid())
    )
  );

-- Group calls: starting one is gated by who_can_start_calls.
drop policy if exists group_calls_insert_creator on public.group_calls;
create policy group_calls_insert_creator on public.group_calls
  for insert
  with check (
    created_by = auth.uid()
    and public.can_start_calls(conversation_id, auth.uid())
  );

-- Pinning: gated by who_can_pin.
drop policy if exists message_pins_insert on public.message_pins;
create policy message_pins_insert on public.message_pins
  for insert
  with check (
    pinned_by = auth.uid()
    and public.can_pin_in_conversation(conversation_id, auth.uid())
  );

revoke all on function public.conversation_permission(uuid, text) from public;
grant execute on function public.conversation_permission(uuid, text) to authenticated;
