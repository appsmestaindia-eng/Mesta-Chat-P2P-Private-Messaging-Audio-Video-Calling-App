-- Server-side unread count for Movements.
--
-- Counting in the database removes the client-side row limit entirely: every
-- live, non-expired movement from another author that this user has not opened
-- is counted, however many there are.
--
-- security invoker keeps RLS in force, so the function can only ever see rows
-- the calling user is already allowed to read.
CREATE OR REPLACE FUNCTION public.count_unseen_movements()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT count(*)::int
  FROM public.stories s
  WHERE s.expires_at > now()
    AND s.user_id <> auth.uid()
    AND NOT EXISTS (
      SELECT 1
      FROM public.story_views v
      WHERE v.story_id = s.id
        AND v.viewer_id = auth.uid()
    );
$$;

REVOKE ALL ON FUNCTION public.count_unseen_movements() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.count_unseen_movements() TO authenticated;
