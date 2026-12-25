-- Group membership must never destroy data outside the group.
--
-- Two defects are fixed here:
--
--   1. `conversations.created_by` used ON DELETE CASCADE. Deleting one profile
--      deleted every conversation that person had created — including groups
--      other people were still in, taking their message history with it.
--      The column becomes nullable and the FK becomes ON DELETE SET NULL, so a
--      departed creator leaves the group intact.
--
--   2. `members_delete_own` allowed `user_id = auth.uid() OR is_admin()`, where
--      `is_admin()` is the *platform* admin check. A group owner therefore could
--      not remove anyone: RLS filtered the row out, PostgREST returned success
--      with zero rows affected, and the UI reported "Member removed" anyway.
--      The policy now recognises the conversation owner.
--
-- Nothing here touches direct conversations, contacts or message history.

-- 1. Creator may leave without taking the conversation with them.
alter table public.conversations
  alter column created_by drop not null;

alter table public.conversations
  drop constraint if exists conversations_created_by_fkey;

alter table public.conversations
  add constraint conversations_created_by_fkey
  foreign key (created_by) references public.profiles(id) on delete set null;

-- 2. Per-conversation ownership check.
create or replace function public.is_conversation_owner(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select exists (
    select 1
    from public.conversation_members m
    where m.conversation_id = p_conversation_id
      and m.user_id = auth.uid()
      and m.role = 'owner'
  );
$fn$;

grant execute on function public.is_conversation_owner(uuid) to authenticated;

-- 3. Leave your own membership, or remove someone else if you own the group.
drop policy if exists members_delete_own on public.conversation_members;

create policy members_delete_own on public.conversation_members
  for delete
  using (
    user_id = auth.uid()
    or public.is_conversation_owner(conversation_id)
    or public.is_admin()
  );
