-- Any conversation member may wrap the conversation key for another member's device,
-- but nobody can read an envelope that is not addressed to their own device.
DROP POLICY "ckeys_insert_own" ON public.conversation_keys;

CREATE POLICY "ckeys_insert_member" ON public.conversation_keys
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_conversation_member(conversation_id, auth.uid())
    AND public.is_conversation_member(conversation_id, user_id)
  );

CREATE POLICY "ckeys_delete_member" ON public.conversation_keys
  FOR DELETE TO authenticated
  USING (public.is_conversation_member(conversation_id, auth.uid()));
