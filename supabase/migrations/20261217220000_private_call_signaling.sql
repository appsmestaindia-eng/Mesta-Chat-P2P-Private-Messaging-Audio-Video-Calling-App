-- Private call signaling.
--
-- Call SDP and ICE candidates used to travel over a public broadcast channel:
-- anyone holding the call id and the anon key could subscribe and read them.
-- These policies move call signaling onto private channels, where Realtime
-- checks realtime.messages RLS before delivering a single message.

create or replace function public.is_group_call_member(gcid uuid, uid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.group_calls gc
    join public.conversation_members cm on cm.conversation_id = gc.conversation_id
    where gc.id = gcid and cm.user_id = uid
  );
$$;

-- Parses a signaling topic ('call:<uuid>' or 'groupcall:<uuid>') and answers
-- whether the caller may read or write on it. Anything else is denied.
create or replace function public.realtime_topic_allowed(p_topic text, p_uid uuid)
returns boolean
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  prefix text;
  raw_id text;
  target uuid;
begin
  if p_uid is null then
    return false;
  end if;

  prefix := split_part(p_topic, ':', 1);
  raw_id := split_part(p_topic, ':', 2);

  if raw_id !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    return false;
  end if;

  target := raw_id::uuid;

  if prefix = 'call' then
    return public.is_call_member(target, p_uid);
  end if;

  if prefix = 'groupcall' then
    return public.is_group_call_member(target, p_uid);
  end if;

  return false;
end;
$$;

revoke all on function public.realtime_topic_allowed(text, uuid) from public;
grant execute on function public.realtime_topic_allowed(text, uuid) to authenticated;

create policy call_signal_read
on realtime.messages
for select
to authenticated
using (
  extension = 'broadcast'
  and public.realtime_topic_allowed(topic, auth.uid())
);

create policy call_signal_write
on realtime.messages
for insert
to authenticated
with check (
  extension = 'broadcast'
  and public.realtime_topic_allowed(topic, auth.uid())
);
