-- Structured notification metadata so the app can render identity and content
-- without parsing the title string. No plaintext message body is stored here
-- beyond the same preview already held in notification_events.body.
alter table public.notification_events
  add column if not exists metadata jsonb not null default '{}'::jsonb;
