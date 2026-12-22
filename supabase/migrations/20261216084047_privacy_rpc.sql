CREATE OR REPLACE FUNCTION public.search_people(p_query text)
RETURNS TABLE (id uuid, username text, display_name text, avatar_url text, bio text, last_seen_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT v.id, v.username, v.display_name, v.avatar_url, v.bio, v.last_seen_at
  FROM public.visible_profiles v
  WHERE v.id <> auth.uid()
    AND public.can_discover(auth.uid(), v.id)
    AND (v.username ILIKE '%' || p_query || '%' OR v.display_name ILIKE '%' || p_query || '%')
  ORDER BY v.username
  LIMIT 20;
$$;

CREATE OR REPLACE FUNCTION public.mutual_contacts(p_other uuid)
RETURNS TABLE (id uuid, username text, display_name text, avatar_url text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH mine AS (
    SELECT m2.user_id AS uid
    FROM public.conversation_members m1
    JOIN public.conversations c ON c.id = m1.conversation_id AND c.type = 'direct'
    JOIN public.conversation_members m2 ON m2.conversation_id = m1.conversation_id
    WHERE m1.user_id = auth.uid() AND m2.user_id <> auth.uid()
  ), theirs AS (
    SELECT m2.user_id AS uid
    FROM public.conversation_members m1
    JOIN public.conversations c ON c.id = m1.conversation_id AND c.type = 'direct'
    JOIN public.conversation_members m2 ON m2.conversation_id = m1.conversation_id
    WHERE m1.user_id = p_other AND m2.user_id <> p_other
  )
  SELECT p.id, p.username, p.display_name, p.avatar_url
  FROM public.profiles p
  JOIN mine ON mine.uid = p.id
  JOIN theirs ON theirs.uid = p.id
  WHERE public.can_discover(auth.uid(), p.id)
  LIMIT 20;
$$;

CREATE OR REPLACE FUNCTION public.suggested_people()
RETURNS TABLE (id uuid, username text, display_name text, avatar_url text, mutual_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH counts AS (
    SELECT m2.user_id AS uid, count(*) AS mutual_count
    FROM public.conversation_members m1
    JOIN public.conversations c ON c.id = m1.conversation_id AND c.type = 'direct'
    JOIN public.conversation_members m2 ON m2.conversation_id = m1.conversation_id
    WHERE m1.user_id = auth.uid() AND m2.user_id <> auth.uid()
    GROUP BY m2.user_id
  )
  SELECT p.id, p.username, p.display_name, p.avatar_url, counts.mutual_count
  FROM public.profiles p
  JOIN counts ON counts.uid = p.id
  WHERE public.can_discover(auth.uid(), p.id)
    AND NOT public.is_blocked(auth.uid(), p.id)
  ORDER BY counts.mutual_count DESC
  LIMIT 12;
$$;

CREATE OR REPLACE FUNCTION public.apply_privacy_preset(p_preset public.privacy_preset)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_preset = 'maximum' THEN
    UPDATE public.privacy_settings SET
      discoverability = 'contacts', who_can_message = 'contacts',
      profile_photo = 'contacts', cover_photo = 'nobody', bio = 'contacts',
      about = 'nobody', online_status = 'nobody', last_seen = 'nobody',
      read_receipts = 'nobody', activity_status = 'nobody',
      auto_privacy_rules = true, updated_at = now()
    WHERE user_id = auth.uid();
  ELSIF p_preset = 'open' THEN
    UPDATE public.privacy_settings SET
      discoverability = 'everyone', who_can_message = 'everyone',
      profile_photo = 'everyone', cover_photo = 'everyone', bio = 'everyone',
      about = 'everyone', online_status = 'everyone', last_seen = 'everyone',
      read_receipts = 'everyone', activity_status = 'everyone',
      auto_privacy_rules = false, updated_at = now()
    WHERE user_id = auth.uid();
  ELSE
    UPDATE public.privacy_settings SET
      discoverability = 'everyone', who_can_message = 'everyone',
      profile_photo = 'everyone', cover_photo = 'contacts', bio = 'everyone',
      about = 'contacts', online_status = 'contacts', last_seen = 'contacts',
      read_receipts = 'contacts', activity_status = 'contacts',
      auto_privacy_rules = true, updated_at = now()
    WHERE user_id = auth.uid();
  END IF;
  UPDATE public.notification_preferences SET preset = p_preset, updated_at = now() WHERE user_id = auth.uid();
  INSERT INTO public.privacy_audit (user_id, action, detail)
  VALUES (auth.uid(), 'preset_applied', jsonb_build_object('preset', p_preset));
END;
$$;
