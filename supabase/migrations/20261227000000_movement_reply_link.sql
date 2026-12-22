-- Link a private chat reply to the exact Movement it answers.
ALTER TABLE public.messages
  ADD COLUMN movement_id uuid REFERENCES public.stories(id) ON DELETE SET NULL;

CREATE INDEX messages_movement_idx ON public.messages (movement_id)
  WHERE movement_id IS NOT NULL;

-- Replace the 4-argument version so a 5-argument call cannot resolve to the old body.
DROP FUNCTION public.send_movement_reply(uuid, uuid, text, text);

CREATE FUNCTION public.send_movement_reply(
  p_story_id uuid,
  p_conversation_id uuid,
  p_ciphertext text,
  p_iv text,
  p_message_id uuid DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE owner uuid; new_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;

  -- Idempotency: a retried send with the same client id returns the stored row.
  IF p_message_id IS NOT NULL THEN
    SELECT m.id INTO new_id FROM public.messages m
    WHERE m.id = p_message_id AND m.sender_id = auth.uid();
    IF new_id IS NOT NULL THEN RETURN new_id; END IF;
  END IF;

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

  INSERT INTO public.messages (id, conversation_id, sender_id, ciphertext, iv, msg_type, movement_id)
  VALUES (COALESCE(p_message_id, gen_random_uuid()), p_conversation_id, auth.uid(), p_ciphertext, p_iv, 'text', p_story_id)
  ON CONFLICT (id) DO NOTHING
  RETURNING id INTO new_id;

  IF new_id IS NULL THEN
    SELECT m.id INTO new_id FROM public.messages m WHERE m.id = p_message_id;
  END IF;

  RETURN new_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.send_movement_reply(uuid, uuid, text, text, uuid) TO authenticated;
