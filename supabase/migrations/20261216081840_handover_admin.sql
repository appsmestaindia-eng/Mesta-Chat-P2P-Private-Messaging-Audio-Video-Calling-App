-- Hand the Super Admin role to the first account that signs up.
-- The seeded demo admin steps down so the bootstrap rule in handle_new_user
-- can grant the role to the next registration.

UPDATE public.profiles
SET role = 'user'
WHERE username = 'mesta_admin'
  AND role = 'admin'
  AND (SELECT count(*) FROM public.profiles WHERE role = 'admin') = 1;

INSERT INTO public.security_logs (user_id, event_type, severity, metadata)
SELECT
  p.id,
  'admin_role_revoked',
  'warning',
  jsonb_build_object('reason', 'bootstrap handover to the first signup', 'actor', 'system')
FROM public.profiles p
WHERE p.username = 'mesta_admin'
  AND p.role = 'user'
  AND NOT EXISTS (
    SELECT 1 FROM public.security_logs s
    WHERE s.user_id = p.id AND s.event_type = 'admin_role_revoked'
  );
