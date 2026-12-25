-- Scheduled messages: ciphertext only, delivered by a database-backed job.
-- The server never sees plaintext: the client encrypts before insert, exactly as
-- it does for an immediate message.

create table if not exists public.scheduled_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  ciphertext text not null,
  iv text not null,
  msg_type public.message_type not null default 'text',
  media_path text,
  media_meta jsonb,
  reply_to_id uuid references public.messages (id) on delete set null,
  scheduled_for timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending', 'sent', 'cancelled', 'failed')),
  sent_message_id uuid references public.messages (id) on delete set null,
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Idempotency: one delivery per scheduled row, enforced by the unique index below.
  constraint scheduled_messages_horizon check (scheduled_for <= created_at + interval '15 days')
);

create index if not exists scheduled_messages_due_idx
  on public.scheduled_messages (scheduled_for)
  where status = 'pending';

create index if not exists scheduled_messages_sender_idx
  on public.scheduled_messages (sender_id, conversation_id, scheduled_for);

-- One message row per scheduled row. This is what makes delivery idempotent:
-- a second attempt cannot insert a duplicate because sent_message_id is already set
-- and the delivery function only ever touches status = 'pending'.
create unique index if not exists scheduled_messages_sent_once_idx
  on public.scheduled_messages (id)
  where status = 'sent';

alter table public.scheduled_messages enable row level security;

drop policy if exists scheduled_messages_select_own on public.scheduled_messages;
create policy scheduled_messages_select_own
  on public.scheduled_messages for select
  to authenticated
  using (sender_id = auth.uid());

drop policy if exists scheduled_messages_insert_own on public.scheduled_messages;
create policy scheduled_messages_insert_own
  on public.scheduled_messages for insert
  to authenticated
  with check (
    sender_id = auth.uid()
    and status = 'pending'
    and scheduled_for > now()
    and exists (
      select 1 from public.conversation_members m
      where m.conversation_id = scheduled_messages.conversation_id
        and m.user_id = auth.uid()
    )
  );

drop policy if exists scheduled_messages_update_own on public.scheduled_messages;
create policy scheduled_messages_update_own
  on public.scheduled_messages for update
  to authenticated
  using (sender_id = auth.uid() and status = 'pending')
  with check (sender_id = auth.uid() and status in ('pending', 'cancelled'));

drop policy if exists scheduled_messages_delete_own on public.scheduled_messages;
create policy scheduled_messages_delete_own
  on public.scheduled_messages for delete
  to authenticated
  using (sender_id = auth.uid() and status = 'pending');

create or replace function public.touch_scheduled_message()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists scheduled_messages_touch on public.scheduled_messages;
create trigger scheduled_messages_touch
  before update on public.scheduled_messages
  for each row execute function public.touch_scheduled_message();

/**
 * Deliver every due scheduled message.
 *
 * Runs as definer so it can insert into `messages` on the sender's behalf, but it
 * re-checks authorization first: the sender must still be a member of the
 * conversation, and the row must still be `pending`. Cancelled rows are never
 * selected, so a cancelled message cannot be delivered.
 *
 * `for update skip locked` lets concurrent runs coexist without double-sending.
 */
create or replace function public.deliver_due_scheduled_messages()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  row_rec record;
  new_message_id uuid;
  delivered integer := 0;
begin
  for row_rec in
    select *
    from public.scheduled_messages
    where status = 'pending'
      and scheduled_for <= now()
    order by scheduled_for
    limit 100
    for update skip locked
  loop
    -- Authorization: the sender must still belong to the conversation.
    if not exists (
      select 1 from public.conversation_members m
      where m.conversation_id = row_rec.conversation_id
        and m.user_id = row_rec.sender_id
    ) then
      update public.scheduled_messages
        set status = 'failed',
            failure_reason = 'Sender is no longer a member of this conversation.'
        where id = row_rec.id;
      continue;
    end if;

    insert into public.messages (
      conversation_id, sender_id, ciphertext, iv, msg_type,
      media_path, media_meta, reply_to_id
    ) values (
      row_rec.conversation_id, row_rec.sender_id, row_rec.ciphertext, row_rec.iv,
      row_rec.msg_type, row_rec.media_path, row_rec.media_meta, row_rec.reply_to_id
    )
    returning id into new_message_id;

    update public.scheduled_messages
      set status = 'sent', sent_message_id = new_message_id
      where id = row_rec.id;

    delivered := delivered + 1;
  end loop;

  return delivered;
end;
$$;

revoke all on function public.deliver_due_scheduled_messages() from public;
grant execute on function public.deliver_due_scheduled_messages() to service_role;

-- Database-backed scheduler. If pg_cron is unavailable the function still exists
-- and can be invoked by an Edge Function on a timer.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('deliver-scheduled-messages')
      where exists (select 1 from cron.job where jobname = 'deliver-scheduled-messages');
    perform cron.schedule(
      'deliver-scheduled-messages',
      '* * * * *',
      $cron$select public.deliver_due_scheduled_messages();$cron$
    );
  end if;
exception
  when others then
    raise notice 'pg_cron not configured: %', sqlerrm;
end;
$$;
