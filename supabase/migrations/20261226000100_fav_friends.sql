-- Fav Friends: a reusable custom audience list for Moments.

ALTER TABLE public.movement_settings
  ADD COLUMN fav_friends uuid[] NOT NULL DEFAULT '{}';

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
    WHEN 'fav_friends' THEN EXISTS (
      SELECT 1 FROM public.movement_settings s
      WHERE s.user_id = p_owner AND p_viewer = ANY (s.fav_friends)
    )
    ELSE false
  END;
$$;

DROP FUNCTION public.movement_settings_set(
  public.visibility_level, boolean, public.visibility_level,
  boolean, public.visibility_level, boolean, uuid[], uuid[]
);

CREATE OR REPLACE FUNCTION public.movement_settings_set(
  p_view_audience public.visibility_level DEFAULT NULL,
  p_allow_likes boolean DEFAULT NULL,
  p_like_audience public.visibility_level DEFAULT NULL,
  p_allow_replies boolean DEFAULT NULL,
  p_reply_audience public.visibility_level DEFAULT NULL,
  p_video_sound_default boolean DEFAULT NULL,
  p_selected_contacts uuid[] DEFAULT NULL,
  p_hidden_from uuid[] DEFAULT NULL,
  p_fav_friends uuid[] DEFAULT NULL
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

  IF p_fav_friends IS NOT NULL AND EXISTS (
    SELECT 1 FROM unnest(p_fav_friends) AS x
    WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = x)
  ) THEN
    RAISE EXCEPTION 'Fav Friends contains an unknown account';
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
    fav_friends = COALESCE(p_fav_friends, m.fav_friends),
    updated_at = now()
  WHERE m.user_id = auth.uid()
  RETURNING * INTO s;

  RETURN s;
END;
$$;

GRANT EXECUTE ON FUNCTION public.movement_settings_set(
  public.visibility_level, boolean, public.visibility_level,
  boolean, public.visibility_level, boolean, uuid[], uuid[], uuid[]
) TO authenticated;
