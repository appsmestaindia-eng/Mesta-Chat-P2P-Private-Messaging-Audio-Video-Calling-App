-- The Movements unread dot is derived from story_views. Without this table in
-- the realtime publication, viewing a movement would not clear the dot on the
-- user's other devices until a reload.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'story_views'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.story_views;
  END IF;
END $$;
