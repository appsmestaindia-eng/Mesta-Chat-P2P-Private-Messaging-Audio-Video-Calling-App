-- Records that this account has App Lock configured on at least one device.
-- A device with no local PIN but this flag set must set one up before any
-- private content is shown, so a newly linked device is never silently trusted.
alter table public.profiles
  add column if not exists app_lock_enabled boolean not null default false;

comment on column public.profiles.app_lock_enabled is
  'True once App Lock has been configured on any device. New devices must set up a local PIN before showing private content.';
