-- Device identity for FCM registrations.
--
-- `device_id` is the wrapper's stable per-install identifier and `app_id` is the
-- Firebase Android app id (or package name). Both are optional so a registration
-- from an older APK still succeeds, but when present they let the admin panel
-- tell two devices apart and let a re-registration update the right row.
alter table public.fcm_tokens
  add column if not exists device_id text,
  add column if not exists app_id text;

comment on column public.fcm_tokens.device_id is
  'Stable per-install identifier supplied by the Android wrapper.';
comment on column public.fcm_tokens.app_id is
  'Firebase Android app id or package name that issued the token.';
