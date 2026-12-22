-- Realtime delivery hardening: full row images so filtered UPDATE/DELETE
-- events carry every column the client filters on.
alter table public.messages replica identity full;
alter table public.message_receipts replica identity full;
alter table public.conversations replica identity full;

-- Guarantee the tables are published (idempotent).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message_receipts'
  ) then
    alter publication supabase_realtime add table public.message_receipts;
  end if;
end $$;
