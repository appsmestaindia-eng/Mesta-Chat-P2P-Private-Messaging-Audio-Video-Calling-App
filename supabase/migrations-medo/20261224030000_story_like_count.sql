-- Aggregate like total for a Movement.
--
-- `story_likes_list` is owner-only because it returns identities. Viewers still
-- need to see how many people liked a Movement, so this exposes the count and
-- nothing else: no user ids, no names, no timestamps.
CREATE OR REPLACE FUNCTION public.story_like_count(p_story_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::int FROM public.story_likes WHERE story_id = p_story_id;
$$;

REVOKE ALL ON FUNCTION public.story_like_count(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.story_like_count(uuid) TO authenticated;
