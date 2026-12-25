-- The user_id index must be non-partial. A partial index cannot back the
-- auth.users cascade, and the FK linter flags it. The plain index still serves
-- the active-device lookup, since revoked_at is filtered after the index scan.

drop index public.push_devices_user_active_idx;

create index push_devices_user_id_idx on public.push_devices (user_id);
