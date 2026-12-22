-- Demo mode: the platform owner account is always Super Admin, and new
-- sign-ups are activated immediately without an email verification step.

UPDATE public.platform_settings
SET value = 'false'::jsonb, updated_at = now()
WHERE key = 'email_verification_required';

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

  INSERT INTO public.profiles (id, email, username, display_name, email_verified, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'username', ''), 'mesta_' || substr(NEW.id::text, 1, 8)),
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'display_name', ''), NULLIF(NEW.raw_user_meta_data->>'username', ''), 'Mesta User'),
    NEW.email_confirmed_at IS NOT NULL,
    CASE WHEN is_owner OR bootstrap_admin THEN 'admin'::public.user_role ELSE 'user'::public.user_role END
  );
  RETURN NEW;
END;
$$;
