-- Message editing (60 second window) and the three-way notification preview mode.

-- ---------------------------------------------------------------- message edits
alter table public.messages
  add column if not exists edited_at timestamptz;

comment on column public.messages.edited_at is
  'Set when the sender rewrote the body. The row keeps its id and created_at so ordering never shifts.';

-- The 60 second window is enforced here, not in the client. A client clock can
-- be moved; now() cannot.
create or replace function public.edit_message(
  p_message_id uuid,
  p_ciphertext text,
  p_iv text
) returns public.messages
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.messages;
begin
  select * into m from public.messages where id = p_message_id for update;

  if not found then
    raise exception 'Message not found';
  end if;

  if m.sender_id <> auth.uid() then
    raise exception 'You can only edit your own messages';
  end if;

  if m.deleted_for_everyone then
    raise exception 'This message was deleted';
  end if;

  if now() - m.created_at > interval '60 seconds' then
    raise exception 'Messages can only be edited within 60 seconds of sending';
  end if;

  if p_ciphertext is null or length(p_ciphertext) = 0 then
    raise exception 'Message body is required';
  end if;

  update public.messages
     set ciphertext = p_ciphertext,
         iv = p_iv,
         edited_at = now()
   where id = p_message_id
  returning * into m;

  return m;
end;
$$;

revoke all on function public.edit_message(uuid, text, text) from public;
grant execute on function public.edit_message(uuid, text, text) to authenticated;

-- ------------------------------------------------------- notification preview
alter table public.notification_preferences
  add column if not exists notification_preview text not null default 'full';

alter table public.notification_preferences
  drop constraint if exists notification_preferences_preview_mode_check;

alter table public.notification_preferences
  add constraint notification_preferences_preview_mode_check
  check (notification_preview in ('full', 'encrypted', 'maximum'));

comment on column public.notification_preferences.notification_preview is
  'full = sender + message text, encrypted = sender + "Encrypted Message Received", maximum = app name only.';

-- Existing rows keep whatever they had; the column default makes "full" the
-- starting point for everyone, which is what the product asks for.
update public.notification_preferences
   set notification_preview = 'full'
 where notification_preview is null;
