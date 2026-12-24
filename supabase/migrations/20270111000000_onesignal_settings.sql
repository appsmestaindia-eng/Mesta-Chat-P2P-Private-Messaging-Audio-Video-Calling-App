-- OneSignal replaces the direct-FCM band for the Android app.
--
-- The REST API key is stored here rather than in code or in the client, the same
-- way `push_dispatch_secret` and the VAPID keys are held. The value is left empty
-- on purpose: sending stays disabled until the key is filled in, and the send
-- path reports `onesignal_not_configured` instead of failing silently.
insert into platform_settings (key, value)
values
  ('onesignal_app_id', to_jsonb('a9af1d13-d1e4-4b1b-9ce8-951e26ce37ac'::text)),
  ('onesignal_rest_api_key', to_jsonb(''::text))
on conflict (key) do update
  set value = excluded.value
  where platform_settings.value is null or platform_settings.value = '""'::jsonb;
