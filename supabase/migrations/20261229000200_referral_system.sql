-- Personal referral system.
--
-- A referral code is permanent and unique per user. Attribution is recorded
-- once per referred account: referrals.referred_id is UNIQUE, so a second
-- claim is a no-op rather than a duplicate. Self-referral is blocked by a
-- CHECK constraint as well as by the claim function.

create table public.referral_codes (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{8}$'),
  created_at timestamptz not null default now()
);

create table public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users (id) on delete cascade,
  referred_id uuid not null unique references auth.users (id) on delete cascade,
  code text not null,
  status text not null default 'registered' check (status in ('registered', 'active')),
  created_at timestamptz not null default now(),
  activated_at timestamptz,
  constraint referrals_no_self check (referrer_id <> referred_id)
);

create index referrals_referrer_idx on public.referrals (referrer_id, created_at desc);
create index referrals_status_idx on public.referrals (status);

alter table public.referral_codes enable row level security;
alter table public.referrals enable row level security;

create policy referral_codes_select_own on public.referral_codes
  for select to authenticated
  using (user_id = auth.uid());

create policy referral_codes_select_admin on public.referral_codes
  for select to authenticated
  using (public.is_super_admin());

create policy referrals_select_own on public.referrals
  for select to authenticated
  using (referrer_id = auth.uid() or referred_id = auth.uid());

create policy referrals_select_admin on public.referrals
  for select to authenticated
  using (public.is_super_admin());

-- Returns the caller's permanent code, creating it on first use. The retry
-- loop covers both a code collision and a concurrent first call for the same
-- user (the primary key makes the second insert fail, and we then read the
-- winner's row).
create or replace function public.ensure_referral_code()
returns text
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_try integer := 0;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  select rc.code into v_code from public.referral_codes rc where rc.user_id = v_uid;
  if v_code is not null then
    return v_code;
  end if;

  while v_try < 8 loop
    v_try := v_try + 1;
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    begin
      insert into public.referral_codes (user_id, code) values (v_uid, v_code);
      return v_code;
    exception when unique_violation then
      select rc.code into v_code from public.referral_codes rc where rc.user_id = v_uid;
      if v_code is not null then
        return v_code;
      end if;
    end;
  end loop;

  raise exception 'could not allocate a referral code';
end;
$fn$;

-- Records attribution for the signed-in account. Returns true only when a new
-- row was written, so the caller can tell "attributed" from "already known".
create or replace function public.claim_referral(p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
  v_referrer uuid;
  v_code text := upper(trim(coalesce(p_code, '')));
  v_inserted integer;
begin
  if v_uid is null or v_code = '' then
    return false;
  end if;

  select rc.user_id into v_referrer from public.referral_codes rc where rc.code = v_code;
  if v_referrer is null or v_referrer = v_uid then
    return false;
  end if;

  insert into public.referrals (referrer_id, referred_id, code)
  values (v_referrer, v_uid, v_code)
  on conflict (referred_id) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted > 0;
end;
$fn$;

create or replace function public.my_referral_stats()
returns table (
  code text,
  total_invited bigint,
  registered bigint,
  active bigint
)
language sql
stable
security definer
set search_path = public
as $fn$
  select
    rc.code,
    count(r.id) as total_invited,
    count(r.id) filter (where r.status in ('registered', 'active')) as registered,
    count(r.id) filter (where r.status = 'active') as active
  from public.referral_codes rc
  left join public.referrals r on r.referrer_id = rc.user_id
  where rc.user_id = auth.uid()
  group by rc.code;
$fn$;

revoke execute on function public.ensure_referral_code() from anon, public;
revoke execute on function public.claim_referral(text) from anon, public;
revoke execute on function public.my_referral_stats() from anon, public;
grant execute on function public.ensure_referral_code() to authenticated;
grant execute on function public.claim_referral(text) to authenticated;
grant execute on function public.my_referral_stats() to authenticated;
