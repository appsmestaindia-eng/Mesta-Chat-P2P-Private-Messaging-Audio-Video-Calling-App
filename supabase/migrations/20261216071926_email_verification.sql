-- Email verification + password recovery codes (service-role only writes).

CREATE TABLE public.email_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  email text NOT NULL,
  purpose text NOT NULL DEFAULT 'signup',
  code_hash text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX email_verifications_lookup_idx
  ON public.email_verifications (user_id, purpose, created_at DESC);

ALTER TABLE public.email_verifications ENABLE ROW LEVEL SECURITY;

-- Codes are stored as SHA-256 hashes, so even an administrator cannot reuse them.
CREATE POLICY "email_verifications_select_admin" ON public.email_verifications
  FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "email_verifications_delete_admin" ON public.email_verifications
  FOR DELETE TO authenticated USING (public.is_admin());

INSERT INTO public.platform_settings (key, value, description) VALUES
  ('email_delivery_mode', '"development"'::jsonb, 'Email transport: provider (Resend) or development (code shown in-app)'),
  ('verification_code_ttl_minutes', '10'::jsonb, 'Lifetime of an email verification code'),
  ('verification_max_attempts', '5'::jsonb, 'Wrong code attempts before the code is invalidated');

-- Seed accounts created during setup are already confirmed.
UPDATE public.profiles SET email_verified = true WHERE email IN (
  'admin@mestachat.app', 'aria@mestachat.app', 'kabir@mestachat.app'
);

UPDATE public.profiles SET role = 'admin' WHERE email = 'admin@mestachat.app';
