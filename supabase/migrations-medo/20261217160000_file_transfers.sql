-- Tracking for direct peer-to-peer file transfers above the 25 MB storage limit.
-- The file itself never touches this table or any bucket: only metadata, progress
-- and the integrity checksum are recorded so both sides can resume and verify.

create table if not exists public.file_transfers (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  file_size bigint not null check (file_size > 0 and file_size <= 2147483648),
  mime_type text not null default 'application/octet-stream',
  sha256 text,
  status text not null default 'pending'
    check (status in ('pending','accepted','declined','transferring','paused','completed','cancelled','failed')),
  bytes_transferred bigint not null default 0,
  relay_used boolean not null default false,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists file_transfers_conversation_idx
  on public.file_transfers (conversation_id, created_at desc);
create index if not exists file_transfers_recipient_idx
  on public.file_transfers (recipient_id, status);

alter table public.file_transfers enable row level security;

-- Only the two participants may ever see a transfer row.
drop policy if exists file_transfers_read on public.file_transfers;
create policy file_transfers_read on public.file_transfers for select
  using (sender_id = auth.uid() or recipient_id = auth.uid());

-- A sender may only open a transfer they own, inside a conversation they belong to.
drop policy if exists file_transfers_insert on public.file_transfers;
create policy file_transfers_insert on public.file_transfers for insert
  with check (
    sender_id = auth.uid()
    and sender_id <> recipient_id
    and exists (
      select 1 from public.conversation_members m
      where m.conversation_id = file_transfers.conversation_id
        and m.user_id = auth.uid()
    )
    and exists (
      select 1 from public.conversation_members m
      where m.conversation_id = file_transfers.conversation_id
        and m.user_id = file_transfers.recipient_id
    )
  );

-- Either side may advance the state (accept, progress, pause, cancel, complete).
drop policy if exists file_transfers_update on public.file_transfers;
create policy file_transfers_update on public.file_transfers for update
  using (sender_id = auth.uid() or recipient_id = auth.uid())
  with check (sender_id = auth.uid() or recipient_id = auth.uid());

drop policy if exists file_transfers_delete on public.file_transfers;
create policy file_transfers_delete on public.file_transfers for delete
  using (sender_id = auth.uid());

create or replace function public.touch_file_transfer()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  if new.status = 'completed' and old.status is distinct from 'completed' then
    new.completed_at = now();
  end if;
  return new;
end;
$$;

drop trigger if exists file_transfers_touch on public.file_transfers;
create trigger file_transfers_touch
  before update on public.file_transfers
  for each row execute function public.touch_file_transfer();

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'file_transfers'
  ) then
    alter publication supabase_realtime add table public.file_transfers;
  end if;
end $$;
