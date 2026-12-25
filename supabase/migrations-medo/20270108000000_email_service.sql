-- Email Service: editable templates and a send log for the Super Admin panel.
-- Both tables are readable and writable only by a super admin. Nothing here
-- stores a provider credential: the Resend connection lives in function
-- secrets, never in the database.

create table if not exists public.email_templates (
  key text primary key,
  subject text not null,
  body_html text not null,
  body_text text not null default '',
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

create table if not exists public.email_logs (
  id uuid primary key default gen_random_uuid(),
  recipient text not null,
  subject text not null,
  email_type text not null,
  provider_message_id text,
  status text not null default 'queued',
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists email_logs_created_at_idx on public.email_logs (created_at desc);
create index if not exists email_logs_provider_message_id_idx on public.email_logs (provider_message_id);

-- One row per (recipient, type, dedupe key) so a retried request cannot send
-- the same transactional email twice.
create table if not exists public.email_dedupe (
  dedupe_key text primary key,
  created_at timestamptz not null default now()
);

alter table public.email_templates enable row level security;
alter table public.email_logs enable row level security;
alter table public.email_dedupe enable row level security;

drop policy if exists email_templates_super_admin on public.email_templates;
create policy email_templates_super_admin on public.email_templates
  for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

drop policy if exists email_logs_super_admin on public.email_logs;
create policy email_logs_super_admin on public.email_logs
  for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

-- No policy at all: only the service role (the Edge Function) touches this.
revoke all on public.email_dedupe from anon, authenticated;

grant select, insert, update, delete on public.email_templates to authenticated;
grant select, insert, update, delete on public.email_logs to authenticated;

notify pgrst, 'reload schema';
