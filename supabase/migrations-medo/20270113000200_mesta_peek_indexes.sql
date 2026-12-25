-- Foreign-key indexes so cascade deletes and per-conversation lookups do not
-- scan the whole payload table.
create index peek_payloads_conversation_idx on public.peek_payloads (conversation_id);
create index peek_payloads_sender_idx on public.peek_payloads (sender_id);
