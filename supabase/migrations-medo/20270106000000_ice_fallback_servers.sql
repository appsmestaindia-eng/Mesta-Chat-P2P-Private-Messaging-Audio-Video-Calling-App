-- ICE relay configuration.
--
-- `turn_servers` already existed but was never seeded, so the app fell back to
-- STUN only. `ice_fallback_servers` is the list used when the primary list is
-- empty or when the primary relays fail to establish a connection, which is the
-- common case on carrier networks behind CGNAT.
--
-- Both rows are seeded empty on purpose: an empty list is a valid, honest state
-- (STUN only) and the app degrades to it cleanly. Real credentials are entered
-- by a super admin through the admin settings page.

insert into public.platform_settings (key, value, description)
values
  (
    'turn_servers',
    '[]'::jsonb,
    'Primary ICE relay list. JSON array of { urls, username, credential }. TURN entries without credentials are ignored.'
  ),
  (
    'ice_fallback_servers',
    '[]'::jsonb,
    'Fallback ICE relay list, used when the primary list is empty or fails, and preferred first on cellular networks. Same shape as turn_servers.'
  )
on conflict (key) do update
  set description = excluded.description;

notify pgrst, 'reload schema';
