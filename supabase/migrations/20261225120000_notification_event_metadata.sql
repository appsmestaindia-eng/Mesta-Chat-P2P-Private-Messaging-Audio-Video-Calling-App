-- push-send stores extra details with each notification and falls back to a
-- second insert when this column is missing, which delayed every push.
alter table public.notification_events add column if not exists metadata jsonb;
