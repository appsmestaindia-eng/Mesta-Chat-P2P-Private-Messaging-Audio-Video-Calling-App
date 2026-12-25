-- Per-field privacy enforcement for profile reads.
--
-- public_profiles previously exposed avatar_url, bio and status unconditionally
-- and only gated last_seen_at. Every field that has a visibility_level in
-- privacy_settings is now gated by can_view_field(), which already implements
-- everyone / contacts / selected / nobody plus privacy_exceptions.
--
-- Gating happens in the view, so restricted values never leave the database:
-- they are not merely hidden in React, and they cannot leak through a cached
-- profile row or a realtime payload built from this view.
--
-- Column order is preserved because CREATE OR REPLACE VIEW cannot rename or
-- reorder existing columns; new columns are appended at the end.

create or replace view public.public_profiles as
  select
    p.id,
    p.username,
    p.display_name,
    case
      when public.can_view_field(p.id, auth.uid(), 'profile_photo') then p.avatar_url
      else null
    end as avatar_url,
    case
      when public.can_view_field(p.id, auth.uid(), 'bio') then p.bio
      else null
    end as bio,
    p.status,
    case
      when public.can_view_field(p.id, auth.uid(), 'last_seen') then p.last_seen_at
      else null
    end as last_seen_at,
    p.created_at,
    case
      when public.can_view_field(p.id, auth.uid(), 'about') then p.about_me
      else null
    end as about_me,
    case
      when public.can_view_field(p.id, auth.uid(), 'online_status')
        then p.last_seen_at > (now() - interval '2 minutes')
      else null
    end as is_online
  from public.profiles p
  where p.status = 'active'::public.account_status;

grant select on public.public_profiles to authenticated;

-- The base table must not be readable by other users, otherwise the view above
-- is bypassable. Owners keep full access to their own row.
alter table public.profiles enable row level security;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = auth.uid());
