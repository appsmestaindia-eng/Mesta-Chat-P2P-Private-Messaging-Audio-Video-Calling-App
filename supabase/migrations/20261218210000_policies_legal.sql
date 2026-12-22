-- Policies & Legal Management.
--
-- Authorization is enforced here, not in the UI: every write path is gated on
-- profiles.is_super_admin, and published versions are immutable snapshots.

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(
    (select p.is_super_admin from public.profiles p where p.id = auth.uid()),
    false
  );
$fn$;

-- 1. Policies -------------------------------------------------------------
create table if not exists public.policies (
  id uuid primary key default gen_random_uuid(),
  policy_key text not null unique,
  title text not null,
  category text not null,
  description text not null default '',
  content text not null default '',
  status text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),
  version integer not null default 1 check (version >= 1),
  effective_date date,
  applies_to text not null default 'both'
    check (applies_to in ('new', 'existing', 'both')),
  mandatory boolean not null default false,
  requires_acceptance boolean not null default false,
  requires_reacceptance boolean not null default true,
  language text not null default 'en',
  is_public boolean not null default true,
  jurisdiction text not null default '',
  company_identity text not null default '',
  legal_review_required boolean not null default true,
  legal_reviewed_at timestamptz,
  legal_reviewed_by uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index if not exists policies_status_idx on public.policies (status);
create index if not exists policies_category_idx on public.policies (category);

-- 2. Immutable version snapshots -----------------------------------------
create table if not exists public.policy_versions (
  id uuid primary key default gen_random_uuid(),
  policy_id uuid not null references public.policies (id) on delete cascade,
  version integer not null,
  title text not null,
  description text not null default '',
  content text not null default '',
  status text not null default 'published',
  change_note text not null default '',
  created_by uuid references public.profiles (id) on delete set null,
  approved_by uuid references public.profiles (id) on delete set null,
  published_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  published_at timestamptz,
  unique (policy_id, version)
);

create index if not exists policy_versions_policy_idx
  on public.policy_versions (policy_id, version desc);

-- 3. Acceptance records ---------------------------------------------------
create table if not exists public.policy_acceptances (
  id uuid primary key default gen_random_uuid(),
  policy_id uuid not null references public.policies (id) on delete cascade,
  version integer not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  accepted_at timestamptz not null default now(),
  unique (policy_id, version, user_id)
);

create index if not exists policy_acceptances_user_idx
  on public.policy_acceptances (user_id);

-- 4. Audit log ------------------------------------------------------------
create table if not exists public.policy_audit_logs (
  id uuid primary key default gen_random_uuid(),
  policy_id uuid references public.policies (id) on delete set null,
  policy_key text,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists policy_audit_created_idx
  on public.policy_audit_logs (created_at desc);

-- 5. RLS ------------------------------------------------------------------
alter table public.policies enable row level security;
alter table public.policy_versions enable row level security;
alter table public.policy_acceptances enable row level security;
alter table public.policy_audit_logs enable row level security;

drop policy if exists policies_admin_all on public.policies;
create policy policies_admin_all on public.policies
  for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists policies_public_read on public.policies;
create policy policies_public_read on public.policies
  for select to authenticated
  using (status = 'published' and is_public = true);

drop policy if exists policy_versions_admin_all on public.policy_versions;
create policy policy_versions_admin_all on public.policy_versions
  for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists policy_versions_public_read on public.policy_versions;
create policy policy_versions_public_read on public.policy_versions
  for select to authenticated
  using (
    exists (
      select 1 from public.policies p
      where p.id = policy_versions.policy_id
        and p.status = 'published'
        and p.is_public = true
    )
  );

drop policy if exists policy_acceptances_own on public.policy_acceptances;
create policy policy_acceptances_own on public.policy_acceptances
  for select to authenticated
  using (user_id = auth.uid() or public.is_super_admin());

drop policy if exists policy_acceptances_insert_own on public.policy_acceptances;
create policy policy_acceptances_insert_own on public.policy_acceptances
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists policy_audit_admin_read on public.policy_audit_logs;
create policy policy_audit_admin_read on public.policy_audit_logs
  for select to authenticated
  using (public.is_super_admin());

-- 6. Audit helper ---------------------------------------------------------
create or replace function public.log_policy_action(
  p_policy_id uuid,
  p_policy_key text,
  p_action text,
  p_detail jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  insert into public.policy_audit_logs (policy_id, policy_key, actor_id, action, detail)
  values (p_policy_id, p_policy_key, auth.uid(), p_action, coalesce(p_detail, '{}'::jsonb));
end;
$fn$;

-- 7. Publish: snapshot the current content as an immutable version --------
create or replace function public.publish_policy(
  p_policy_id uuid,
  p_change_note text default ''
)
returns public.policies
language plpgsql
security definer
set search_path = public
as $fn$
declare
  pol public.policies;
  next_version integer;
begin
  if not public.is_super_admin() then
    raise exception 'Not authorized';
  end if;

  select * into pol from public.policies where id = p_policy_id for update;
  if pol.id is null then
    raise exception 'Policy not found';
  end if;

  -- A published policy is never overwritten in place: the next publication
  -- always becomes a new version.
  next_version := case when pol.status = 'published' then pol.version + 1 else pol.version end;

  insert into public.policy_versions (
    policy_id, version, title, description, content, status,
    change_note, created_by, approved_by, published_by, published_at
  )
  values (
    pol.id, next_version, pol.title, pol.description, pol.content, 'published',
    coalesce(p_change_note, ''), auth.uid(), pol.legal_reviewed_by, auth.uid(), now()
  )
  on conflict (policy_id, version) do update
    set title = excluded.title,
        description = excluded.description,
        content = excluded.content,
        published_at = now(),
        published_by = auth.uid();

  update public.policies
  set status = 'published',
      version = next_version,
      updated_by = auth.uid(),
      updated_at = now(),
      archived_at = null
  where id = pol.id
  returning * into pol;

  perform public.log_policy_action(
    pol.id, pol.policy_key, 'publish',
    jsonb_build_object('version', next_version, 'change_note', coalesce(p_change_note, ''))
  );

  return pol;
end;
$fn$;

-- 8. Accept ---------------------------------------------------------------
create or replace function public.accept_policy(p_policy_id uuid, p_version integer)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  uid uuid := auth.uid();
  pol public.policies;
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  select * into pol from public.policies where id = p_policy_id;
  if pol.id is null or pol.status <> 'published' then
    raise exception 'Policy is not published';
  end if;
  if p_version <> pol.version then
    raise exception 'Version mismatch';
  end if;

  insert into public.policy_acceptances (policy_id, version, user_id)
  values (p_policy_id, p_version, uid)
  on conflict (policy_id, version, user_id) do nothing;

  perform public.log_policy_action(
    p_policy_id, pol.policy_key, 'accept',
    jsonb_build_object('version', p_version, 'user_id', uid)
  );
end;
$fn$;

-- 9. Pending acceptances for the current user -----------------------------
create or replace function public.pending_policy_acceptances()
returns table (policy_id uuid, policy_key text, title text, version integer, content text)
language sql
stable
security definer
set search_path = public
as $fn$
  select p.id, p.policy_key, p.title, p.version, p.content
  from public.policies p
  where p.status = 'published'
    and p.requires_acceptance = true
    and p.is_public = true
    and (p.effective_date is null or p.effective_date <= current_date)
    and not exists (
      select 1 from public.policy_acceptances a
      where a.policy_id = p.id
        and a.version = p.version
        and a.user_id = auth.uid()
    );
$fn$;

revoke all on function public.log_policy_action(uuid, text, text, jsonb) from public;
revoke all on function public.publish_policy(uuid, text) from public;
revoke all on function public.accept_policy(uuid, integer) from public;
revoke all on function public.pending_policy_acceptances() from public;

grant execute on function public.publish_policy(uuid, text) to authenticated;
grant execute on function public.accept_policy(uuid, integer) to authenticated;
grant execute on function public.pending_policy_acceptances() to authenticated;

-- 10. Seed the policy library as drafts -----------------------------------
insert into public.policies (policy_key, title, category, description, content, status, requires_acceptance, mandatory)
values
  ('terms-of-service', 'Terms of Service', 'Legal & Corporate', 'The contract between Mesta Chat and each user.', '', 'draft', true, true),
  ('privacy-policy', 'Privacy Policy', 'Legal & Corporate', 'What data Mesta Chat collects and how it is used.', '', 'draft', true, true),
  ('user-agreement', 'User Agreement', 'Legal & Corporate', 'Rules a user accepts when creating an account.', '', 'draft', true, true),
  ('acceptable-use-policy', 'Acceptable Use Policy', 'Legal & Corporate', 'Permitted and prohibited uses of the service.', '', 'draft', false, false),
  ('legal-compliance-policy', 'Legal Compliance Policy', 'Legal & Corporate', 'How Mesta Chat responds to applicable legal obligations.', '', 'draft', false, false),
  ('copyright-policy', 'Copyright Policy', 'Legal & Corporate', 'Copyright ownership and takedown handling.', '', 'draft', false, false),
  ('intellectual-property-policy', 'Intellectual Property Policy', 'Legal & Corporate', 'Ownership of the Mesta Chat name, marks and software.', '', 'draft', false, false),
  ('law-enforcement-request-policy', 'Law Enforcement Request Policy', 'Legal & Corporate', 'How requests from authorities are reviewed and answered.', '', 'draft', false, false),
  ('disclaimer-policy', 'Disclaimer Policy', 'Legal & Corporate', 'Limits of the service and of any statements made about it.', '', 'draft', false, false),

  ('community-guidelines', 'Community Guidelines', 'User Safety', 'Expected conduct across Mesta Chat.', '', 'draft', false, false),
  ('anti-harassment-policy', 'Anti-Harassment Policy', 'User Safety', 'Harassment is not permitted.', '', 'draft', false, false),
  ('anti-bullying-policy', 'Anti-Bullying Policy', 'User Safety', 'Bullying and targeted abuse are not permitted.', '', 'draft', false, false),
  ('threats-and-abuse-policy', 'Threats and Abuse Policy', 'User Safety', 'Threats of violence and abusive behaviour.', '', 'draft', false, false),
  ('spam-prevention-policy', 'Spam Prevention Policy', 'User Safety', 'Bulk unsolicited messaging and automated abuse.', '', 'draft', false, false),
  ('impersonation-policy', 'Impersonation Policy', 'User Safety', 'Pretending to be another person or organisation.', '', 'draft', false, false),
  ('child-safety-policy', 'Child Safety Policy', 'User Safety', 'Protection of minors and reporting obligations.', '', 'draft', false, false),
  ('reporting-and-blocking-policy', 'Reporting and Blocking Policy', 'User Safety', 'How reporting and blocking work.', '', 'draft', false, false),

  ('account-security-policy', 'Account Security Policy', 'Security', 'Protecting access to an account.', '', 'draft', false, false),
  ('e2ee-policy', 'End-to-End Encryption Policy', 'Security', 'What is and is not end-to-end encrypted in Mesta Chat.', '', 'draft', false, false),
  ('password-and-authentication-policy', 'Password and Authentication Policy', 'Security', 'Credential and sign-in requirements.', '', 'draft', false, false),
  ('account-recovery-policy', 'Account Recovery Policy', 'Security', 'Regaining access to an account.', '', 'draft', false, false),
  ('device-linking-policy', 'Device Linking Policy', 'Security', 'How additional devices are linked to an account.', '', 'draft', false, false),
  ('session-management-policy', 'Session Management Policy', 'Security', 'Active sessions and how they are ended.', '', 'draft', false, false),
  ('security-incident-response-policy', 'Security Incident Response Policy', 'Security', 'How security incidents are handled.', '', 'draft', false, false),
  ('vulnerability-disclosure-policy', 'Vulnerability Disclosure Policy', 'Security', 'How to report a security vulnerability.', '', 'draft', false, false),

  ('data-retention-policy', 'Data Retention Policy', 'Privacy & Data', 'How long data is kept.', '', 'draft', false, false),
  ('data-deletion-policy', 'Data Deletion Policy', 'Privacy & Data', 'How data is deleted and what deletion covers.', '', 'draft', false, false),
  ('data-portability-policy', 'Data Portability Policy', 'Privacy & Data', 'Exporting your own data.', '', 'draft', false, false),
  ('cookie-policy', 'Cookie Policy', 'Privacy & Data', 'Cookies and local storage used by the web app.', '', 'draft', false, false),
  ('backup-and-recovery-policy', 'Backup and Recovery Policy', 'Privacy & Data', 'Backups and restoration.', '', 'draft', false, false),
  ('metadata-handling-policy', 'Metadata Handling Policy', 'Privacy & Data', 'What metadata exists and how it is handled.', '', 'draft', false, false),
  ('user-consent-policy', 'User Consent Policy', 'Privacy & Data', 'How consent is requested and withdrawn.', '', 'draft', false, false),
  ('notification-privacy-policy', 'Notification Privacy Policy', 'Privacy & Data', 'What appears in notifications and previews.', '', 'draft', false, false),
  ('secret-chats-privacy-policy', 'Secret Chats Privacy Policy', 'Privacy & Data', 'How Secret Chats are hidden and what that does and does not protect.', '', 'draft', false, false),

  ('messaging-policy', 'Messaging Policy', 'Platform Usage', 'Rules for direct messaging.', '', 'draft', false, false),
  ('group-chat-policy', 'Group Chat Policy', 'Platform Usage', 'Rules for group conversations.', '', 'draft', false, false),
  ('group-administration-policy', 'Group Administration Policy', 'Platform Usage', 'Powers and duties of group admins.', '', 'draft', false, false),
  ('voice-and-video-calling-policy', 'Voice and Video Calling Policy', 'Platform Usage', 'Rules for calls.', '', 'draft', false, false),
  ('stories-and-movements-policy', 'Stories and Movements Policy', 'Platform Usage', 'Rules for Movements and stories.', '', 'draft', false, false),
  ('media-sharing-policy', 'Media Sharing Policy', 'Platform Usage', 'Rules for sharing images, video and files.', '', 'draft', false, false),
  ('third-party-integration-policy', 'Third-Party Integration Policy', 'Platform Usage', 'External services connected to Mesta Chat.', '', 'draft', false, false),
  ('service-availability-policy', 'Service Availability Policy', 'Platform Usage', 'Uptime expectations and maintenance.', '', 'draft', false, false),
  ('account-suspension-and-termination-policy', 'Account Suspension and Termination Policy', 'Platform Usage', 'When accounts are suspended or terminated.', '', 'draft', false, false)
on conflict (policy_key) do nothing;
