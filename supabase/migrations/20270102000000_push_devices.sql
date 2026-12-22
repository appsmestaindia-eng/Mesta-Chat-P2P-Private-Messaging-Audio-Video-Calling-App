-- Provider-aware device registry for push notifications.
--
-- `fcm_tokens` stays FCM-only: its rows feed an FCM HTTP v1 sender, and a
-- WebToApp token is not an FCM registration token — FCM rejects it as
-- INVALID_ARGUMENT. WebToApp tokens therefore live here, tagged with their
-- provider, so each sender only ever reads rows it can actually deliver to.
--
-- No IF NOT EXISTS: if a table of this name already exists, this migration must
-- fail loudly rather than silently accept a shape the senders do not expect.

create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  provider text not null,
  token text not null,
  platform text,
  device_id text,
  app_id text,
  app_version text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  constraint push_devices_provider_check check (provider in ('webtoapp', 'fcm', 'webpush')),
  constraint push_devices_token_check check (char_length(token) between 16 and 4096),
  constraint push_devices_provider_token_key unique (provider, token)
);

comment on table public.push_devices is
  'One row per push credential. provider selects the sender allowed to use it.';

create index push_devices_user_active_idx
  on public.push_devices (user_id)
  where revoked_at is null;

create index push_devices_provider_active_idx
  on public.push_devices (provider, last_seen_at desc)
  where revoked_at is null;

alter table public.push_devices enable row level security;

-- Owners read and maintain their own devices. There is deliberately no anon
-- policy: an unauthenticated caller has no device to register and sees nothing.
create policy push_devices_select_own on public.push_devices
  for select to authenticated
  using (user_id = auth.uid());

create policy push_devices_insert_own on public.push_devices
  for insert to authenticated
  with check (user_id = auth.uid());

create policy push_devices_update_own on public.push_devices
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy push_devices_delete_own on public.push_devices
  for delete to authenticated
  using (user_id = auth.uid());

-- Senders run as service_role, which bypasses RLS. Nothing else may reach the
-- table directly, so anon is stripped of every privilege.
revoke all on public.push_devices from anon;
grant select, insert, update, delete on public.push_devices to authenticated;
