-- Privacy hardening: discovery is username-only.
-- Email addresses are private account data and must never be searchable.

CREATE OR REPLACE FUNCTION public.search_users(p_query text)
RETURNS TABLE (id uuid, username text, display_name text, avatar_url text, bio text, last_seen_at timestamptz)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT p.id, p.username, p.display_name, p.avatar_url, p.bio, p.last_seen_at
  FROM public.profiles p
  WHERE p.id <> auth.uid()
    AND p.status = 'active'
    AND position('@' in trim(p_query)) = 0
    AND length(trim(p_query)) BETWEEN 1 AND 32
    AND p.username ILIKE '%' || trim(p_query) || '%'
  ORDER BY (lower(p.username) = lower(trim(p_query))) DESC, p.username
  LIMIT 20;
$$;

-- Public profile surface: username identity only, never the mailbox.
CREATE OR REPLACE VIEW public.public_profiles AS
SELECT
  p.id,
  p.username,
  p.display_name,
  p.avatar_url,
  p.bio,
  p.status,
  p.last_seen_at,
  p.created_at
FROM public.profiles p
WHERE p.status = 'active';

GRANT SELECT ON public.public_profiles TO authenticated;

-- Email access is an audited administrative action.
CREATE OR REPLACE FUNCTION public.admin_reveal_email(p_user_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT u.email INTO v_email FROM auth.users u WHERE u.id = p_user_id;

  INSERT INTO public.admin_audit_logs (admin_id, action, target_type, target_id, details)
  VALUES (
    auth.uid(),
    'reveal_email',
    'user',
    p_user_id,
    jsonb_build_object('reason', 'administrative review', 'at', now())
  );

  RETURN v_email;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_reveal_email(uuid) TO authenticated;
