-- An open chat listens to messages, receipts and key rows on one channel. The
-- server refuses the whole channel when one table is not published, so open
-- chats got no live updates at all. The rows hold keys wrapped for one device,
-- and row level security still decides who receives them.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conversation_keys'
  ) then
    alter publication supabase_realtime add table public.conversation_keys;
  end if;
end $$;
