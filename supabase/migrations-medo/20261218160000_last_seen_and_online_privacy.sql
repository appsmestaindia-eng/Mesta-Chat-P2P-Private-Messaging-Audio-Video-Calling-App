-- Last seen and online status visibility enforcement.
--
-- public_profiles previously selected p.last_seen_at directly, ignoring
-- privacy_settings.last_seen completely. Anyone querying the view could see
-- the timestamp even when the owner set it to 'nobody'.
--
-- This migration:
--   1. Adds can_view_last_seen(target, viewer) with check for blocks, owner,
--      exceptions and privacy level.
--   2. Rewrites public_profiles to return last_seen_at ONLY when authorized,
--      masking it as NULL otherwise.
--   3. Sets the column default of online_status to 'contacts' per product policy.

-- ------------------------------------------------------------- online default
alter table public.privacy_settings
  alter column online_status set default 'contacts';

-- ------------------------------------------------------------- can_view_last_seen
create or replace function public.can_view_last_seen(target uuid, viewer uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when target = viewer then true
    -- A blocked relationship hides last seen in both directions.
    when exists (
      select 1 from public.blocks
      where (blocker_id = target and blocked_id = viewer)
         or (blocker_id = viewer and blocked_id = target)
    ) then false
    -- Explicit deny override.
    when exists (
      select 1 from public.privacy_exceptions
      where user_id = target and target_id = viewer and field = 'last_seen' and allowed = false
    ) then false
    else
      case coalesce(
        (select last_seen::text from public.privacy_settings where user_id = target),
        'contacts'
      )
        when 'everyone' then true
        when 'contacts' then public.shares_conversation(target, viewer)
        when 'selected' then exists (
          select 1 from public.privacy_exceptions
          where user_id = target and target_id = viewer and field = 'last_seen' and allowed = true
        )
        when 'nobody' then false
        else false
      end
    end
  end;
$$;

-- ----------------------------------------------------------- can_view_online
create or replace function public.can_view_online(target uuid, viewer uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when target = viewer then true
    when exists (
      select 1 from public.blocks
      where (blocker_id = target and blocked_id = viewer)
         or (blocker_id = viewer and blocked_id = target)
    ) then false
    when exists (
      select 1 from public.privacy_exceptions
      where user_id = target and target_id = viewer and field = 'online_status' and allowed = false
    ) then false
    else
      case coalesce(
        (select online_status::text from public.privacy_settings where user_id = target),
        'contacts'
      )
        when 'everyone' then true
        when 'contacts' then public.shares_conversation(target, viewer)
        when 'selected' then exists (
          select 1 from public.privacy_exceptions
          where user_id = target and target_id = viewer and field = 'online_status' and allowed = true
        )
        when 'nobody' then false
        else false
      end
    end
  end;
$$;

-- ------------------------------------------------------------- public_profiles
create or replace view public.public_profiles as
  select
    p.id,
    p.username,
    p.display_name,
    p.avatar_url,
    p.bio,
    p.status,
    case
      when public.can_view_last_seen(p.id, auth.uid()) then p.last_seen_at
      else null
    end as last_seen_at,
    p.created_at
  from public.profiles p
  where p.status = 'active'::public.account_status;
