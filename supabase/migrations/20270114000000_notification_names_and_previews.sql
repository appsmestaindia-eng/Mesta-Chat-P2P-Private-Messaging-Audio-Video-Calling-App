-- Notifications show who wrote and what, unless the user hides it.
--
-- This setting used to default to on, so every account got only "Mesta Chat /
-- New message", calls included. Existing rows carry that default rather than a
-- choice, so they are switched once. It stays available in Settings.
alter table public.notification_preferences
  alter column hide_content_on_lock_screen set default false;
update public.notification_preferences
  set hide_content_on_lock_screen = false
  where hide_content_on_lock_screen is distinct from false;

-- Quiet hours and Do Not Disturb are clock times on the user's own phone.
alter table public.notification_preferences
  add column if not exists timezone text not null default 'Asia/Kolkata';

notify pgrst, 'reload schema';
