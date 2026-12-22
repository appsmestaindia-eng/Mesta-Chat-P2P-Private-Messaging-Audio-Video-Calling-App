CREATE TABLE IF NOT EXISTS public.messaging_privacy (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  typing_indicators boolean NOT NULL DEFAULT true,
  recording_indicators boolean NOT NULL DEFAULT true,
  read_receipts boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.messaging_privacy ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own messaging privacy" ON public.messaging_privacy;
CREATE POLICY "own messaging privacy" ON public.messaging_privacy
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
