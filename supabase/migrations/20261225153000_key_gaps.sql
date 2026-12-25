-- The same account can be open in the app and on the website. A device that
-- signed in later could read older chats only after someone wrote in them,
-- because only then did another device pass on the chat key. This lists, for
-- the caller's device, which member devices still miss a key it holds. The keys
-- stay wrapped: the server hands out nothing the caller could not already read.
create or replace function public.missing_conversation_keys(p_device_id uuid)
returns table (
  conversation_id uuid,
  user_id uuid,
  device_id uuid,
  public_key jsonb,
  wrapped_key text,
  iv text,
  sender_public_key jsonb
)
language sql
stable
security definer
set search_path = public
as $$
  select mine.conversation_id, theirs.user_id, theirs.id, theirs.public_key,
         mine.wrapped_key, mine.iv, sender.public_key
  from public.devices me
  join public.conversation_keys mine on mine.device_id = me.id
  join public.devices sender on sender.id = mine.sender_device_id
  join public.conversation_members self
    on self.conversation_id = mine.conversation_id and self.user_id = me.user_id
  join public.conversation_members member on member.conversation_id = mine.conversation_id
  join public.devices theirs on theirs.user_id = member.user_id
  where me.id = p_device_id
    and me.user_id = auth.uid()
    and not exists (
      select 1 from public.conversation_keys k
      where k.conversation_id = mine.conversation_id and k.device_id = theirs.id
    )
  order by theirs.last_active_at desc
  limit 200;
$$;

revoke all on function public.missing_conversation_keys(uuid) from public, anon;
grant execute on function public.missing_conversation_keys(uuid) to authenticated;

create index if not exists conversation_keys_device_idx on public.conversation_keys (device_id);
create index if not exists devices_user_idx on public.devices (user_id);
