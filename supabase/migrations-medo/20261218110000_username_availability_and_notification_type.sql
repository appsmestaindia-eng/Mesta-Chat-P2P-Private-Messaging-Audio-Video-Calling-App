-- Case-insensitive username uniqueness. The existing unique constraint is
-- case-sensitive, so "Darshan" and "darshan" could both exist.
create unique index profiles_username_lower_key on public.profiles (lower(username));

-- Availability probe. Returns a boolean and nothing else: no row, no id, no
-- email, no hint about who owns the name.
create or replace function public.check_username_available(p_username text)
returns boolean
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v text := lower(btrim(coalesce(p_username, '')));
begin
  if v !~ '^[a-z0-9_]{3,20}$' then
    return false;
  end if;
  return not exists (select 1 from public.profiles where lower(username) = v);
end;
$$;

revoke all on function public.check_username_available(text) from public;
grant execute on function public.check_username_available(text) to anon, authenticated;

-- Notification type collapses to exactly two options: plain text or encrypted.
alter table public.notification_preferences
  drop constraint notification_preferences_preview_mode_check;

update public.notification_preferences
   set notification_preview = case
     when notification_preview = 'full' then 'plain'
     else 'encrypted'
   end
 where notification_preview in ('full', 'maximum');

alter table public.notification_preferences
  alter column notification_preview set default 'plain';

alter table public.notification_preferences
  add constraint notification_preferences_preview_mode_check
  check (notification_preview in ('plain', 'encrypted'));

comment on column public.notification_preferences.notification_preview is
  'plain = sender + message text, encrypted = sender + "Encrypted Message Received."';
