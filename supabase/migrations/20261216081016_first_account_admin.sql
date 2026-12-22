-- Bootstrap rule: the first account created on a fresh deployment owns the
-- admin console. Once an admin exists, later sign-ups stay ordinary users.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  bootstrap_admin boolean;
BEGIN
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
    CASE WHEN bootstrap_admin THEN 'admin'::public.user_role ELSE 'user'::public.user_role END
  );
  RETURN NEW;
END;
$$;
