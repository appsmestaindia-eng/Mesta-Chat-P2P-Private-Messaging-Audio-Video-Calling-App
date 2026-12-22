-- ============================================================ alert sounds
-- Custom alert tones and volume for web push notifications.
-- The tone is synthesised in the browser, so only its name is stored here.

ALTER TABLE public.notification_preferences
  ADD COLUMN IF NOT EXISTS alert_sound text NOT NULL DEFAULT 'chime',
  ADD COLUMN IF NOT EXISTS call_sound text NOT NULL DEFAULT 'ring',
  ADD COLUMN IF NOT EXISTS alert_volume integer NOT NULL DEFAULT 70;

ALTER TABLE public.notification_preferences
  DROP CONSTRAINT IF EXISTS notification_preferences_alert_volume_check;

ALTER TABLE public.notification_preferences
  ADD CONSTRAINT notification_preferences_alert_volume_check
  CHECK (alert_volume >= 0 AND alert_volume <= 100);

ALTER TABLE public.notification_preferences
  DROP CONSTRAINT IF EXISTS notification_preferences_alert_sound_check;

ALTER TABLE public.notification_preferences
  ADD CONSTRAINT notification_preferences_alert_sound_check
  CHECK (alert_sound IN ('chime','ping','bell','drop','pulse','marimba','none'));

ALTER TABLE public.notification_preferences
  DROP CONSTRAINT IF EXISTS notification_preferences_call_sound_check;

ALTER TABLE public.notification_preferences
  ADD CONSTRAINT notification_preferences_call_sound_check
  CHECK (call_sound IN ('ring','chime','bell','pulse','none'));
