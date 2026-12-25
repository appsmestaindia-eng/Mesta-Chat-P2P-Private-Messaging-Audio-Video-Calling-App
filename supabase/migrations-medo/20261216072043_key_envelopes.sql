-- Track which device produced each wrapped conversation key envelope.
ALTER TABLE public.conversation_keys
  ADD COLUMN sender_device_id uuid REFERENCES public.devices(id) ON DELETE CASCADE;

CREATE INDEX conversation_keys_conversation_idx
  ON public.conversation_keys (conversation_id);
