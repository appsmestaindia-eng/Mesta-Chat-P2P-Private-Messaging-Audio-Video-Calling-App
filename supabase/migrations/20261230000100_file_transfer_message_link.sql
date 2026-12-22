-- Links a direct transfer to the chat message that represents it, so the
-- receiver knows which message to attach the locally stored blob to.
alter table public.file_transfers
  add column if not exists message_id uuid references public.messages(id) on delete cascade;

create index if not exists file_transfers_message_id_idx
  on public.file_transfers (message_id);
