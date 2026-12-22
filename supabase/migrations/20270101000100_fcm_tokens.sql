-- FCM device tokens for the Android APK.
--
-- Web Push and FCM are separate transports for the same notification. A user
-- can have both: a phone on the APK and a laptop in a browser. Neither table
-- replaces the other.

create table if not exists public.fcm_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null unique,
  platform text not null default 'android',
  device_label text,
  app_version text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz
);

create index if not exists fcm_tokens_user_active_idx
  on public.fcm_tokens (user_id)
  where revoked_at is null;

alter table public.fcm_tokens enable row level security;

drop policy if exists fcm_tokens_select_own on public.fcm_tokens;
create policy fcm_tokens_select_own on public.fcm_tokens
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists fcm_tokens_insert_own on public.fcm_tokens;
create policy fcm_tokens_insert_own on public.fcm_tokens
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists fcm_tokens_update_own on public.fcm_tokens;
create policy fcm_tokens_update_own on public.fcm_tokens
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists fcm_tokens_delete_own on public.fcm_tokens;
create policy fcm_tokens_delete_own on public.fcm_tokens
  for delete to authenticated using (auth.uid() = user_id);

-- Firebase service account. Deliberately has NO policies: the private key must
-- never be readable by a client, not even an admin one. Only the service role
-- (Edge Functions) can touch this table, and the admin UI goes through
-- `fcm-admin`, which returns a masked summary and never the key.
create table if not exists public.fcm_credentials (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  project_id text,
  client_email text,
  private_key text,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

alter table public.fcm_credentials enable row level security;

insert into public.fcm_credentials (id, enabled)
values (true, false)
on conflict (id) do nothing;
