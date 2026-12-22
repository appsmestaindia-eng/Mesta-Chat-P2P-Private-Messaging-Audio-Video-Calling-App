-- Applied remotely by the debug pass as version 20261218133431.
-- Recorded here so local and remote migration history match.
--
-- distributeConversationKey() needs to know which devices already hold a key
-- so it can skip them. Under the previous own-only SELECT policy it could only
-- see the sender's own rows, so every other member device looked uncovered and
-- the insert collided with the unique constraint, failing the whole batch.

drop policy if exists ckeys_select_own on public.conversation_keys;

create policy ckeys_select_member on public.conversation_keys
  for select
  using (
    user_id = auth.uid()
    or public.is_conversation_member(conversation_id, auth.uid())
  );
