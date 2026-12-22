-- Respect messaging_privacy setting for read receipts in mark_conversation_read
CREATE OR REPLACE FUNCTION public.mark_conversation_read(p_conversation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_send_read_receipts boolean := true;
BEGIN
  UPDATE public.conversation_members
  SET last_read_at = now()
  WHERE conversation_id = p_conversation_id AND user_id = auth.uid();

  SELECT coalesce(read_receipts, true)
  INTO v_send_read_receipts
  FROM public.messaging_privacy
  WHERE user_id = auth.uid();

  IF v_send_read_receipts IS NULL THEN
    v_send_read_receipts := true;
  END IF;

  IF v_send_read_receipts THEN
    UPDATE public.message_receipts r
    SET read_at = now()
    FROM public.messages m
    WHERE r.message_id = m.id
      AND m.conversation_id = p_conversation_id
      AND r.user_id = auth.uid()
      AND r.read_at IS NULL;
  END IF;
END;
$$;
