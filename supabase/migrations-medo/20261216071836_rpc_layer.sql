-- Mesta Chat RPC layer: discovery, conversations, receipts, admin governance.

-- Tighten profile visibility: admins read through admin_profiles (masked email only).
DROP POLICY "profiles_select_admin" ON public.profiles;
DROP POLICY "profiles_update_admin" ON public.profiles;

CREATE VIEW public.admin_profiles AS
  SELECT
    id, username, display_name, avatar_url, role, status, email_verified,
    created_at, last_seen_at,
    CASE
      WHEN email IS NULL THEN NULL
      ELSE left(email, 1) || '***' || substring(email from position('@' in email))
    END AS email_masked
  FROM public.profiles
  WHERE public.is_admin();

GRANT SELECT ON public.admin_profiles TO authenticated;

-- ------------------------------------------------------------ discovery
CREATE FUNCTION public.is_username_available(p_username text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE lower(username) = lower(trim(p_username))
  );
$$;

CREATE FUNCTION public.search_users(p_query text)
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
    AND p.username ILIKE '%' || trim(p_query) || '%'
  ORDER BY (lower(p.username) = lower(trim(p_query))) DESC, p.username
  LIMIT 20;
$$;

-- --------------------------------------------------------- conversations
CREATE FUNCTION public.create_conversation(
  p_type public.conversation_type,
  p_title text,
  p_member_ids uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_uid uuid := auth.uid();
  v_member uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  IF p_type = 'direct' THEN
    IF coalesce(array_length(p_member_ids, 1), 0) <> 1 THEN
      RAISE EXCEPTION 'direct conversations require exactly one peer';
    END IF;
    SELECT c.id INTO v_id
    FROM public.conversations c
    JOIN public.conversation_members a ON a.conversation_id = c.id AND a.user_id = v_uid
    JOIN public.conversation_members b ON b.conversation_id = c.id AND b.user_id = p_member_ids[1]
    WHERE c.type = 'direct'
    LIMIT 1;
    IF v_id IS NOT NULL THEN
      RETURN v_id;
    END IF;
  END IF;

  INSERT INTO public.conversations (type, title, created_by)
  VALUES (p_type, nullif(trim(coalesce(p_title, '')), ''), v_uid)
  RETURNING id INTO v_id;

  INSERT INTO public.conversation_members (conversation_id, user_id, role)
  VALUES (v_id, v_uid, 'owner');

  FOREACH v_member IN ARRAY coalesce(p_member_ids, ARRAY[]::uuid[]) LOOP
    IF v_member <> v_uid THEN
      INSERT INTO public.conversation_members (conversation_id, user_id, role)
      VALUES (v_id, v_member, 'member')
      ON CONFLICT DO NOTHING;
    END IF;
  END LOOP;

  RETURN v_id;
END;
$$;

CREATE FUNCTION public.add_group_members(p_conversation_id uuid, p_user_ids uuid[])
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member uuid;
  v_max integer;
BEGIN
  IF NOT public.is_conversation_member(p_conversation_id, auth.uid()) THEN
    RAISE EXCEPTION 'not a member of this conversation';
  END IF;

  SELECT coalesce((SELECT (value)::text::int FROM public.platform_settings WHERE key = 'max_group_members'), 256)
  INTO v_max;

  IF (SELECT count(*) FROM public.conversation_members WHERE conversation_id = p_conversation_id)
     + coalesce(array_length(p_user_ids, 1), 0) > v_max THEN
    RAISE EXCEPTION 'group member limit reached';
  END IF;

  FOREACH v_member IN ARRAY coalesce(p_user_ids, ARRAY[]::uuid[]) LOOP
    INSERT INTO public.conversation_members (conversation_id, user_id, role)
    VALUES (p_conversation_id, v_member, 'member')
    ON CONFLICT DO NOTHING;
  END LOOP;
END;
$$;

CREATE FUNCTION public.leave_conversation(p_conversation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.conversation_members
  WHERE conversation_id = p_conversation_id AND user_id = auth.uid();
END;
$$;

CREATE FUNCTION public.conversation_summaries()
RETURNS TABLE (
  id uuid,
  type public.conversation_type,
  title text,
  avatar_url text,
  last_message_at timestamptz,
  disappearing_seconds integer,
  unread_count bigint,
  member_count bigint,
  peer_id uuid,
  peer_username text,
  peer_display_name text,
  peer_avatar_url text,
  last_ciphertext text,
  last_iv text,
  last_type public.message_type,
  last_sender uuid,
  last_created_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT
    c.id, c.type, c.title, c.avatar_url, c.last_message_at, c.disappearing_seconds,
    (
      SELECT count(*) FROM public.messages m2
      WHERE m2.conversation_id = c.id
        AND m2.sender_id <> auth.uid()
        AND m2.created_at > me.last_read_at
    ) AS unread_count,
    (SELECT count(*) FROM public.conversation_members cm3 WHERE cm3.conversation_id = c.id) AS member_count,
    peer.id, peer.username, peer.display_name, peer.avatar_url,
    lm.ciphertext, lm.iv, lm.msg_type, lm.sender_id, lm.created_at
  FROM public.conversations c
  JOIN public.conversation_members me ON me.conversation_id = c.id AND me.user_id = auth.uid()
  LEFT JOIN LATERAL (
    SELECT p.id, p.username, p.display_name, p.avatar_url
    FROM public.conversation_members cm
    JOIN public.profiles p ON p.id = cm.user_id
    WHERE cm.conversation_id = c.id AND cm.user_id <> auth.uid()
    ORDER BY cm.joined_at
    LIMIT 1
  ) peer ON c.type = 'direct'::public.conversation_type
  LEFT JOIN LATERAL (
    SELECT m.ciphertext, m.iv, m.msg_type, m.sender_id, m.created_at
    FROM public.messages m
    WHERE m.conversation_id = c.id
    ORDER BY m.created_at DESC
    LIMIT 1
  ) lm ON true
  ORDER BY c.last_message_at DESC
  LIMIT 200;
$$;

-- -------------------------------------------------------------- receipts
CREATE FUNCTION public.mark_conversation_read(p_conversation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.conversation_members
  SET last_read_at = now()
  WHERE conversation_id = p_conversation_id AND user_id = auth.uid();

  UPDATE public.message_receipts r
  SET read_at = now()
  FROM public.messages m
  WHERE r.message_id = m.id
    AND m.conversation_id = p_conversation_id
    AND r.user_id = auth.uid()
    AND r.read_at IS NULL;
END;
$$;

CREATE FUNCTION public.acknowledge_delivery(p_conversation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.message_receipts (message_id, user_id, delivered_at)
  SELECT m.id, auth.uid(), now()
  FROM public.messages m
  WHERE m.conversation_id = p_conversation_id
    AND m.sender_id <> auth.uid()
  ON CONFLICT (message_id, user_id)
  DO UPDATE SET delivered_at = coalesce(public.message_receipts.delivered_at, now());
END;
$$;

-- ------------------------------------------------------- security helpers
CREATE FUNCTION public.sync_my_verification()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_verified boolean;
BEGIN
  SELECT (email_confirmed_at IS NOT NULL) INTO v_verified
  FROM auth.users WHERE id = auth.uid();

  IF v_verified IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.profiles
  SET email_verified = v_verified
  WHERE id = auth.uid() AND email_verified IS DISTINCT FROM v_verified;

  RETURN v_verified;
END;
$$;

CREATE FUNCTION public.log_security_event(
  p_event_type text,
  p_severity text DEFAULT 'info',
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.security_logs (user_id, event_type, severity, metadata)
  VALUES (auth.uid(), p_event_type, p_severity, p_metadata);
END;
$$;

CREATE FUNCTION public.check_login_throttle(p_identifier text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_max integer;
  v_window integer;
  v_fails integer;
BEGIN
  SELECT coalesce((SELECT (value)::text::int FROM public.platform_settings WHERE key = 'login_max_attempts'), 5) INTO v_max;
  SELECT coalesce((SELECT (value)::text::int FROM public.platform_settings WHERE key = 'login_lockout_minutes'), 15) INTO v_window;

  SELECT count(*) INTO v_fails
  FROM public.security_logs
  WHERE event_type = 'login_failed'
    AND lower(metadata->>'identifier') = lower(trim(p_identifier))
    AND created_at > now() - (v_window || ' minutes')::interval;

  RETURN jsonb_build_object(
    'locked', v_fails >= v_max,
    'attempts', v_fails,
    'max', v_max,
    'window_minutes', v_window
  );
END;
$$;

-- ------------------------------------------------------- admin governance
CREATE FUNCTION public.admin_set_user_status(p_user_id uuid, p_status public.account_status)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'cannot change your own account status';
  END IF;

  UPDATE public.profiles SET status = p_status WHERE id = p_user_id;

  INSERT INTO public.admin_audit_logs (admin_id, action, target_type, target_id, details)
  VALUES (auth.uid(), 'set_user_status', 'profile', p_user_id::text, jsonb_build_object('status', p_status));
END;
$$;

CREATE FUNCTION public.admin_set_user_role(p_user_id uuid, p_role public.user_role)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'cannot change your own role';
  END IF;

  UPDATE public.profiles SET role = p_role WHERE id = p_user_id;

  INSERT INTO public.admin_audit_logs (admin_id, action, target_type, target_id, details)
  VALUES (auth.uid(), 'set_user_role', 'profile', p_user_id::text, jsonb_build_object('role', p_role));
END;
$$;

CREATE FUNCTION public.admin_reveal_email(p_user_id uuid)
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

  SELECT email INTO v_email FROM public.profiles WHERE id = p_user_id;

  INSERT INTO public.admin_audit_logs (admin_id, action, target_type, target_id, details)
  VALUES (auth.uid(), 'reveal_email', 'profile', p_user_id::text, jsonb_build_object('purpose', 'administrative review'));

  RETURN v_email;
END;
$$;

CREATE FUNCTION public.admin_list_users(
  p_search text DEFAULT '',
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  role public.user_role,
  status public.account_status,
  email_verified boolean,
  email_masked text,
  created_at timestamptz,
  last_seen_at timestamptz,
  message_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  RETURN QUERY
  SELECT
    p.id, p.username, p.display_name, p.avatar_url, p.role, p.status, p.email_verified,
    CASE
      WHEN p.email IS NULL THEN NULL
      ELSE left(p.email, 1) || '***' || substring(p.email from position('@' in p.email))
    END,
    p.created_at, p.last_seen_at,
    (SELECT count(*) FROM public.messages m WHERE m.sender_id = p.id)
  FROM public.profiles p
  WHERE trim(coalesce(p_search, '')) = ''
     OR p.username ILIKE '%' || trim(p_search) || '%'
     OR p.display_name ILIKE '%' || trim(p_search) || '%'
  ORDER BY p.created_at DESC
  LIMIT greatest(1, least(p_limit, 200))
  OFFSET greatest(0, p_offset);
END;
$$;

CREATE FUNCTION public.admin_dashboard_stats()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT jsonb_build_object(
    'total_users', (SELECT count(*) FROM public.profiles),
    'verified_users', (SELECT count(*) FROM public.profiles WHERE email_verified),
    'unverified_users', (SELECT count(*) FROM public.profiles WHERE NOT email_verified),
    'suspended_users', (SELECT count(*) FROM public.profiles WHERE status = 'suspended'),
    'admins', (SELECT count(*) FROM public.profiles WHERE role = 'admin'),
    'new_users_7d', (SELECT count(*) FROM public.profiles WHERE created_at > now() - interval '7 days'),
    'conversations', (SELECT count(*) FROM public.conversations),
    'group_conversations', (SELECT count(*) FROM public.conversations WHERE type = 'group'),
    'messages', (SELECT count(*) FROM public.messages),
    'messages_24h', (SELECT count(*) FROM public.messages WHERE created_at > now() - interval '24 hours'),
    'stories_active', (SELECT count(*) FROM public.stories WHERE expires_at > now()),
    'calls_total', (SELECT count(*) FROM public.calls),
    'open_reports', (SELECT count(*) FROM public.reports WHERE status = 'open'),
    'security_events_24h', (SELECT count(*) FROM public.security_logs WHERE created_at > now() - interval '24 hours')
  ) INTO r;

  RETURN r;
END;
$$;

CREATE FUNCTION public.admin_database_health()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT jsonb_build_object(
    'db_size_bytes', pg_database_size(current_database()),
    'public_tables', (SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'),
    'rls_enabled_tables', (
      SELECT count(*) FROM pg_tables t
      JOIN pg_class c ON c.relname = t.tablename
      JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = t.schemaname
      WHERE t.schemaname = 'public' AND c.relrowsecurity
    ),
    'active_connections', (SELECT count(*) FROM pg_stat_activity WHERE datname = current_database()),
    'storage_objects', (SELECT count(*) FROM storage.objects),
    'expired_messages', (SELECT count(*) FROM public.messages WHERE expires_at IS NOT NULL AND expires_at < now()),
    'oldest_message_at', (SELECT min(created_at) FROM public.messages),
    'latest_migration', (SELECT max(version) FROM supabase_migrations.schema_migrations)
  ) INTO r;

  RETURN r;
END;
$$;

CREATE FUNCTION public.purge_expired_messages()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n integer;
BEGIN
  DELETE FROM public.messages WHERE expires_at IS NOT NULL AND expires_at < now();
  GET DIAGNOSTICS n = ROW_COUNT;
  DELETE FROM public.stories WHERE expires_at < now();
  RETURN n;
END;
$$;

-- ------------------------------------------------------------- grants
GRANT EXECUTE ON FUNCTION public.is_username_available(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_users(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_conversation(public.conversation_type, text, uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_group_members(uuid, uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_conversation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.conversation_summaries() TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_conversation_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.acknowledge_delivery(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.sync_my_verification() TO authenticated;
GRANT EXECUTE ON FUNCTION public.log_security_event(text, text, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_login_throttle(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_user_status(uuid, public.account_status) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_user_role(uuid, public.user_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_reveal_email(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_users(text, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_dashboard_stats() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_database_health() TO authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_messages() TO authenticated;
