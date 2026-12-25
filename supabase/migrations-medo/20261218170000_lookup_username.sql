-- Exact-username lookup for "Block by Username".
--
-- Returns only the fields needed to confirm the account: id, username,
-- display_name and avatar_url. No bio, no last_seen_at, no email, no status.
-- Exact match only, so it cannot be used to enumerate accounts.

create or replace function public.lookup_username(p_username text)
returns table (
  id uuid,
  username text,
  display_name text,
  avatar_url text
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.username, p.display_name, p.avatar_url
  from public.profiles p
  where lower(p.username) = lower(trim(p_username))
    and p.status = 'active'::public.account_status
  limit 1;
$$;

revoke all on function public.lookup_username(text) from public;
grant execute on function public.lookup_username(text) to authenticated;
