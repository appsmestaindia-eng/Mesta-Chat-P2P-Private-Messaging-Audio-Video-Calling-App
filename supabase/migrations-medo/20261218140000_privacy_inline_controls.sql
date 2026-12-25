-- User-level privacy controls that had no home before.
--
-- Group invitation privacy and IP protection were previously only reachable
-- through the Privacy Center page. They are now edited inline in Settings, so
-- they need real columns on privacy_settings rather than a second table.

alter table public.privacy_settings
  add column if not exists who_can_add_to_groups text not null default 'everyone'
    check (who_can_add_to_groups in ('everyone', 'contacts', 'nobody'));

alter table public.privacy_settings
  add column if not exists ip_protection boolean not null default false;

comment on column public.privacy_settings.who_can_add_to_groups is
  'Who may add this user to a group.';
comment on column public.privacy_settings.ip_protection is
  'When true, the client asks the relay to mask the user IP during calls.';
