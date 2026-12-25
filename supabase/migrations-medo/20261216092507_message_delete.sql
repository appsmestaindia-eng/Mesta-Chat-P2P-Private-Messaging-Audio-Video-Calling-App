ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS deleted_for_everyone boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.message_deletions (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, message_id)
);

ALTER TABLE public.message_deletions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own deletions" ON public.message_deletions;
CREATE POLICY "own deletions" ON public.message_deletions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
