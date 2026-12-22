-- Secret Chats authentication lockout.
--
-- The counter and the lock live in the database, not in localStorage, so
-- reloading, restarting, clearing storage or switching devices cannot reset
-- them. Clients may read their own row but can only change it through the
-- security-definer functions below.

create table if not exists public.secret_chat_lockouts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  failed_attempts integer not null default 0 check (failed_attempts >= 0),
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.secret_chat_lockouts enable row level security;

drop policy if exists "read own lockout" on public.secret_chat_lockouts;
create policy "read own lockout"
  on public.secret_chat_lockouts
  for select
  to authenticated
  using (user_id = auth.uid());

-- No insert/update/delete policies: only the functions below may write.

create or replace function public.secret_auth_status()
returns table (failed_attempts integer, locked_until timestamptz)
language plpgsql
security definer
set search_path = public
as $fn$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    return;
  end if;

  return query
  select l.failed_attempts, l.locked_until
  from public.secret_chat_lockouts l
  where l.user_id = uid;
end;
$fn$;

-- Records one failed attempt. The third consecutive failure locks for 5 hours.
create or replace function public.record_secret_auth_failure()
returns table (failed_attempts integer, locked_until timestamptz)
language plpgsql
security definer
set search_path = public
as $fn$
#variable_conflict use_column
declare
  uid uuid := auth.uid();
  current_locked timestamptz;
  next_attempts integer;
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  select l.locked_until into current_locked
  from public.secret_chat_lockouts l
  where l.user_id = uid;

  -- An active lock is never extended by further attempts.
  if current_locked is not null and current_locked > now() then
    return query select l.failed_attempts, l.locked_until
      from public.secret_chat_lockouts l where l.user_id = uid;
    return;
  end if;

  insert into public.secret_chat_lockouts (user_id, failed_attempts, locked_until, updated_at)
  values (uid, 1, null, now())
  on conflict (user_id) do update
    set failed_attempts = case
          when public.secret_chat_lockouts.locked_until is not null
               and public.secret_chat_lockouts.locked_until <= now()
          then 1
          else public.secret_chat_lockouts.failed_attempts + 1
        end,
        updated_at = now()
  returning failed_attempts into next_attempts;

  if next_attempts >= 3 then
    update public.secret_chat_lockouts
    set locked_until = now() + interval '5 hours',
        failed_attempts = 0,
        updated_at = now()
    where user_id = uid;
  end if;

  return query select l.failed_attempts, l.locked_until
    from public.secret_chat_lockouts l where l.user_id = uid;
end;
$fn$;

create or replace function public.clear_secret_auth_failures()
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  update public.secret_chat_lockouts
  set failed_attempts = 0, updated_at = now()
  where user_id = uid and (locked_until is null or locked_until <= now());
end;
$fn$;

revoke all on function public.secret_auth_status() from public;
revoke all on function public.record_secret_auth_failure() from public;
revoke all on function public.clear_secret_auth_failures() from public;

grant execute on function public.secret_auth_status() to authenticated;
grant execute on function public.record_secret_auth_failure() to authenticated;
grant execute on function public.clear_secret_auth_failures() to authenticated;
