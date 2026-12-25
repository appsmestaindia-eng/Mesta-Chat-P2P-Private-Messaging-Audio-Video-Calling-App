-- Per-user Moments (Movements) privacy + interaction preferences.
-- Every rule here is enforced by RLS / SECURITY DEFINER functions, never by the UI alone.

CREATE TABLE public.movement_settings (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  view_audience public.visibility_level NOT NULL DEFAULT 'everyone',
  allow_likes boolean NOT NULL DEFAULT true,
  like_audience public.visibility_level NOT NULL DEFAULT 'everyone',
  allow_replies boolean NOT NULL DEFAULT true,
  reply_audience public.visibility_level NOT NULL DEFAULT 'everyone',
  video_sound_default boolean NOT NULL DEFAULT true,
  selected_contacts uuid[] NOT NULL DEFAULT '{}',
  hidden_from uuid[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.movement_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "movement_settings_select_own" ON public.movement_settings
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "movement_settings_select_admin" ON public.movement_settings
  FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "movement_settings_insert_own" ON public.movement_settings
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "movement_settings_update_own" ON public.movement_settings
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "movement_settings_delete_own" ON public.movement_settings
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- ---------------------------------------------------------------- audience math

CREATE OR REPLACE FUNCTION public.movement_audience_allows(
  p_audience public.visibility_level,
  p_owner uuid,
  p_viewer uuid
) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE p_audience
    WHEN 'everyone' THEN true
    WHEN 'contacts' THEN public.is_contact(p_owner, p_viewer)
    WHEN 'selected' THEN EXISTS (
      SELECT 1 FROM public.movement_settings s
      WHERE s.user_id = p_owner AND p_viewer = ANY (s.selected_contacts)
    )
    ELSE false
  END;
$$;

CREATE OR REPLACE FUNCTION public.movement_can_view(p_owner uuid, p_viewer uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.movement_settings;
BEGIN
  IF p_viewer IS NULL OR p_owner IS NULL THEN RETURN false; END IF;
  IF p_owner = p_viewer THEN RETURN true; END IF;
  IF public.is_blocked(p_owner, p_viewer) THEN RETURN false; END IF;
  SELECT * INTO s FROM public.movement_settings WHERE user_id = p_owner;
  IF NOT FOUND THEN RETURN true; END IF;
  IF p_viewer = ANY (s.hidden_from) THEN RETURN false; END IF;
  RETURN public.movement_audience_allows(s.view_audience, p_owner, p_viewer);
END;
$$;

CREATE OR REPLACE FUNCTION public.movement_can_like(p_owner uuid, p_viewer uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.movement_settings;
BEGIN
  IF p_viewer IS NULL OR p_owner IS NULL THEN RETURN false; END IF;
  IF p_owner = p_viewer THEN RETURN false; END IF;
  IF public.is_blocked(p_owner, p_viewer) THEN RETURN false; END IF;
  SELECT * INTO s FROM public.movement_settings WHERE user_id = p_owner;
  IF NOT FOUND THEN RETURN true; END IF;
  IF NOT s.allow_likes THEN RETURN false; END IF;
  IF p_viewer = ANY (s.hidden_from) THEN RETURN false; END IF;
  RETURN public.movement_audience_allows(s.like_audience, p_owner, p_viewer);
END;
$$;

CREATE OR REPLACE FUNCTION public.movement_can_reply(p_owner uuid, p_viewer uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.movement_settings;
BEGIN
  IF p_viewer IS NULL OR p_owner IS NULL THEN RETURN false; END IF;
  IF p_owner = p_viewer THEN RETURN false; END IF;
  IF public.is_blocked(p_owner, p_viewer) THEN RETURN false; END IF;
  SELECT * INTO s FROM public.movement_settings WHERE user_id = p_owner;
  IF NOT FOUND THEN RETURN true; END IF;
  IF NOT s.allow_replies THEN RETURN false; END IF;
  IF p_viewer = ANY (s.hidden_from) THEN RETURN false; END IF;
  RETURN public.movement_audience_allows(s.reply_audience, p_owner, p_viewer);
END;
$$;

CREATE OR REPLACE FUNCTION public.movement_story_owner(p_story uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT user_id FROM public.stories WHERE id = p_story;
$$;

CREATE OR REPLACE FUNCTION public.movement_can_view_story(p_story uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.movement_can_view(public.movement_story_owner(p_story), auth.uid());
$$;

-- ------------------------------------------------------- enforce on the tables

DROP POLICY "stories_select_connected" ON public.stories;
CREATE POLICY "stories_select_connected" ON public.stories
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR (
      public.shares_conversation(user_id, auth.uid())
      AND public.movement_can_view(user_id, auth.uid())
    )
  );

DROP POLICY "story_likes_write" ON public.story_likes;
CREATE POLICY "story_likes_write" ON public.story_likes
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND public.movement_can_like(public.movement_story_owner(story_id), auth.uid())
  );

DROP POLICY "story_views_insert" ON public.story_views;
DROP POLICY "story_views_insert_own" ON public.story_views;
CREATE POLICY "story_views_insert" ON public.story_views
  FOR INSERT TO authenticated
  WITH CHECK (viewer_id = auth.uid() AND public.movement_can_view_story(story_id));

-- ------------------------------------------------------------------- settings API

CREATE OR REPLACE FUNCTION public.movement_settings_get()
RETURNS public.movement_settings LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.movement_settings;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  INSERT INTO public.movement_settings (user_id) VALUES (auth.uid())
    ON CONFLICT (user_id) DO NOTHING;
  SELECT * INTO s FROM public.movement_settings WHERE user_id = auth.uid();
  RETURN s;
END;
$$;

CREATE OR REPLACE FUNCTION public.movement_settings_set(
  p_view_audience public.visibility_level DEFAULT NULL,
  p_allow_likes boolean DEFAULT NULL,
  p_like_audience public.visibility_level DEFAULT NULL,
  p_allow_replies boolean DEFAULT NULL,
  p_reply_audience public.visibility_level DEFAULT NULL,
  p_video_sound_default boolean DEFAULT NULL,
  p_selected_contacts uuid[] DEFAULT NULL,
  p_hidden_from uuid[] DEFAULT NULL
) RETURNS public.movement_settings LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.movement_settings;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;

  IF p_selected_contacts IS NOT NULL AND EXISTS (
    SELECT 1 FROM unnest(p_selected_contacts) AS x
    WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = x)
  ) THEN
    RAISE EXCEPTION 'Selected contacts contain an unknown account';
  END IF;

  IF p_hidden_from IS NOT NULL AND EXISTS (
    SELECT 1 FROM unnest(p_hidden_from) AS x
    WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = x)
  ) THEN
    RAISE EXCEPTION 'Hidden list contains an unknown account';
  END IF;

  INSERT INTO public.movement_settings (user_id) VALUES (auth.uid())
    ON CONFLICT (user_id) DO NOTHING;

  UPDATE public.movement_settings m SET
    view_audience = COALESCE(p_view_audience, m.view_audience),
    allow_likes = COALESCE(p_allow_likes, m.allow_likes),
    like_audience = COALESCE(p_like_audience, m.like_audience),
    allow_replies = COALESCE(p_allow_replies, m.allow_replies),
    reply_audience = COALESCE(p_reply_audience, m.reply_audience),
    video_sound_default = COALESCE(p_video_sound_default, m.video_sound_default),
    selected_contacts = COALESCE(p_selected_contacts, m.selected_contacts),
    hidden_from = COALESCE(p_hidden_from, m.hidden_from),
    updated_at = now()
  WHERE m.user_id = auth.uid()
  RETURNING * INTO s;

  RETURN s;
END;
$$;

-- What a viewer is allowed to do with someone else's Movements. Never returns
-- the owner's contact lists, only the resolved booleans.
CREATE OR REPLACE FUNCTION public.movement_interaction_flags(p_owner uuid)
RETURNS TABLE(can_view boolean, can_like boolean, can_reply boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    public.movement_can_view(p_owner, auth.uid()),
    public.movement_can_like(p_owner, auth.uid()),
    public.movement_can_reply(p_owner, auth.uid());
$$;

-- ------------------------------------------------------------- like enforcement

CREATE OR REPLACE FUNCTION public.toggle_story_like(p_story_id uuid, p_emoji text DEFAULT '❤️')
RETURNS TABLE(liked boolean, emoji text) LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE owner uuid; existing text;
BEGIN
  SELECT s.user_id INTO owner FROM public.stories s WHERE s.id = p_story_id;
  IF owner IS NULL THEN RAISE EXCEPTION 'Movement not found'; END IF;

  SELECT l.emoji INTO existing FROM public.story_likes l
    WHERE l.story_id = p_story_id AND l.user_id = auth.uid();

  IF existing IS NOT NULL THEN
    DELETE FROM public.story_likes l
      WHERE l.story_id = p_story_id AND l.user_id = auth.uid();
    RETURN QUERY SELECT false, existing;
    RETURN;
  END IF;

  IF NOT public.movement_can_like(owner, auth.uid()) THEN
    RAISE EXCEPTION 'Likes are not available for this movement';
  END IF;

  INSERT INTO public.story_likes (story_id, user_id, emoji)
  VALUES (p_story_id, auth.uid(), COALESCE(p_emoji, '❤️'))
  ON CONFLICT (story_id, user_id) DO UPDATE SET emoji = excluded.emoji;

  RETURN QUERY SELECT true, COALESCE(p_emoji, '❤️');
END;
$$;

-- ------------------------------------------------------------ reply enforcement

CREATE OR REPLACE FUNCTION public.send_movement_reply(
  p_story_id uuid,
  p_conversation_id uuid,
  p_ciphertext text,
  p_iv text
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE owner uuid; new_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;

  SELECT s.user_id INTO owner FROM public.stories s WHERE s.id = p_story_id;
  IF owner IS NULL THEN RAISE EXCEPTION 'Movement not found'; END IF;

  IF NOT public.movement_can_reply(owner, auth.uid()) THEN
    RAISE EXCEPTION 'This person is not accepting replies to this movement';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.conversation_members m
    WHERE m.conversation_id = p_conversation_id AND m.user_id = auth.uid()
  ) OR NOT EXISTS (
    SELECT 1 FROM public.conversation_members m
    WHERE m.conversation_id = p_conversation_id AND m.user_id = owner
  ) THEN
    RAISE EXCEPTION 'There is no direct conversation with this author';
  END IF;

  INSERT INTO public.messages (conversation_id, sender_id, ciphertext, iv, msg_type)
  VALUES (p_conversation_id, auth.uid(), p_ciphertext, p_iv, 'text')
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.movement_settings_get() TO authenticated;
GRANT EXECUTE ON FUNCTION public.movement_settings_set(public.visibility_level, boolean, public.visibility_level, boolean, public.visibility_level, boolean, uuid[], uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.movement_interaction_flags(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_movement_reply(uuid, uuid, text, text) TO authenticated;
