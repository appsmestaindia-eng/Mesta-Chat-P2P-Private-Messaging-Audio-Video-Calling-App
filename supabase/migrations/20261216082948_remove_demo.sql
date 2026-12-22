-- Remove seeded demo accounts and test probes so only real sign-ups remain.
DELETE FROM auth.users
WHERE lower(email) IN ('admin@mestachat.app', 'aria@mestachat.app', 'kabir@mestachat.app')
   OR lower(email) LIKE 'probe%@mestachat.app'
   OR lower(email) LIKE 'demo%@mestachat.app';

-- Super admin flag: only the platform owner reaches the admin console.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_super_admin boolean NOT NULL DEFAULT false;

UPDATE public.profiles
SET is_super_admin = true
WHERE lower(email) = 'apps.mestaindia@gmail.com';

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  bootstrap_admin boolean;
  is_owner boolean;
BEGIN
  is_owner := lower(coalesce(NEW.email, '')) = 'apps.mestaindia@gmail.com';

  SELECT NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE role = 'admin'
  ) INTO bootstrap_admin;

  INSERT INTO public.profiles (id, email, username, display_name, email_verified, role, is_super_admin)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'username', ''), 'mesta_' || substr(NEW.id::text, 1, 8)),
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'display_name', ''), NULLIF(NEW.raw_user_meta_data->>'username', ''), 'Mesta User'),
    NEW.email_confirmed_at IS NOT NULL,
    CASE WHEN is_owner OR bootstrap_admin THEN 'admin'::public.user_role ELSE 'user'::public.user_role END,
    is_owner OR bootstrap_admin
  );
  RETURN NEW;
END;
$$;
