-- Scheduled message delivery hardening.
--
-- The previous function already claimed rows with FOR UPDATE SKIP LOCKED, so
-- duplicate execution under concurrency was not the defect. What it lacked was
-- Secret Chats suppression, blocking checks, a processing state, retry with
-- backoff, and stale-lock recovery. Those are added here.
--
-- No existing row is deleted. Pending jobs keep their ciphertext and their
-- scheduled_for value untouched.

alter table public.scheduled_messages
  add column if not exists attempts integer not null default 0,
  add column if not exists locked_at timestamptz,
  add column if not exists locked_by text,
  add column if not exists next_attempt_at timestamptz;

-- The worker needs two states the original constraint did not allow:
-- 'processing' while a job is claimed, and 'suppressed' for Secret Chats.
alter table public.scheduled_messages
  drop constraint if exists scheduled_messages_status_check;

alter table public.scheduled_messages
  add constraint scheduled_messages_status_check
  check (status = any (array['pending', 'processing', 'sent', 'cancelled', 'failed', 'suppressed']));

-- The worker scans by status and due time on every run.
create index if not exists scheduled_messages_due_idx
  on public.scheduled_messages (status, scheduled_for)
  where status in ('pending', 'processing');

-- A scheduled message may only ever produce one message row.
create unique index if not exists scheduled_messages_sent_unique
  on public.scheduled_messages (sent_message_id)
  where sent_message_id is not null;

create or replace function public.deliver_due_scheduled_messages(
  p_worker_id text default 'worker',
  p_batch integer default 50
)
returns table (delivered integer, suppressed integer, failed integer, retried integer)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  row_rec record;
  new_message_id uuid;
  v_delivered integer := 0;
  v_suppressed integer := 0;
  v_failed integer := 0;
  v_retried integer := 0;
  v_secret boolean;
  v_blocked boolean;
  v_member boolean;
  v_attempts integer;
  v_backoff interval;
begin
  -- Reclaim rows whose worker died mid-flight. Without this a crash between
  -- claiming and committing would strand the job in 'processing' forever.
  update public.scheduled_messages
     set status = 'pending',
         locked_at = null,
         locked_by = null
   where status = 'processing'
     and locked_at < now() - interval '5 minutes';

  for row_rec in
    select *
      from public.scheduled_messages
     where status = 'pending'
       and scheduled_for <= now()
       and (next_attempt_at is null or next_attempt_at <= now())
     order by scheduled_for
     limit p_batch
     for update skip locked
  loop
    -- Claim. The row is locked for the duration of this transaction, so a
    -- second worker running at the same time skips it rather than duplicating.
    update public.scheduled_messages
       set status = 'processing',
           locked_at = now(),
           locked_by = p_worker_id
     where id = row_rec.id;

    v_attempts := coalesce(row_rec.attempts, 0);

    -- Secret Chats never deliver and never notify. Checked before anything is
    -- written so a suppressed job cannot leak into the message timeline.
    select exists (
      select 1 from public.secret_chats sc
       where sc.conversation_id = row_rec.conversation_id
    ) into v_secret;

    if v_secret then
      update public.scheduled_messages
         set status = 'suppressed',
             failure_reason = 'Secret Chats never deliver scheduled messages.',
             locked_at = null,
             locked_by = null
       where id = row_rec.id;
      v_suppressed := v_suppressed + 1;
      continue;
    end if;

    -- The sender must still belong to the conversation.
    select exists (
      select 1 from public.conversation_members m
       where m.conversation_id = row_rec.conversation_id
         and m.user_id = row_rec.sender_id
    ) into v_member;

    if not v_member then
      update public.scheduled_messages
         set status = 'failed',
             failure_reason = 'Sender is no longer a member of this conversation.',
             locked_at = null,
             locked_by = null
       where id = row_rec.id;
      v_failed := v_failed + 1;
      continue;
    end if;

    -- A recipient who blocked the sender must not receive the message.
    select exists (
      select 1
        from public.conversation_members m
       where m.conversation_id = row_rec.conversation_id
         and m.user_id <> row_rec.sender_id
         and public.is_blocked(m.user_id, row_rec.sender_id)
    ) into v_blocked;

    if v_blocked then
      update public.scheduled_messages
         set status = 'failed',
             failure_reason = 'A recipient has blocked the sender.',
             locked_at = null,
             locked_by = null
       where id = row_rec.id;
      v_failed := v_failed + 1;
      continue;
    end if;

    begin
      insert into public.messages (
        conversation_id, sender_id, ciphertext, iv, msg_type,
        media_path, media_meta, reply_to_id
      ) values (
        row_rec.conversation_id, row_rec.sender_id, row_rec.ciphertext, row_rec.iv,
        row_rec.msg_type, row_rec.media_path, row_rec.media_meta, row_rec.reply_to_id
      )
      returning id into new_message_id;

      update public.scheduled_messages
         set status = 'sent',
             sent_message_id = new_message_id,
             attempts = v_attempts + 1,
             locked_at = null,
             locked_by = null,
             failure_reason = null
       where id = row_rec.id;

      v_delivered := v_delivered + 1;
    exception when others then
      -- Transient failure. Back off exponentially and try again, up to five
      -- attempts, then give up and leave a reason the sender can read.
      v_attempts := v_attempts + 1;
      v_backoff := least(interval '1 hour', interval '30 seconds' * power(2, v_attempts));

      update public.scheduled_messages
         set attempts = v_attempts,
             status = case when v_attempts >= 5 then 'failed' else 'pending' end,
             next_attempt_at = case when v_attempts >= 5 then null else now() + v_backoff end,
             failure_reason = case
               when v_attempts >= 5 then 'Delivery failed after 5 attempts: ' || sqlerrm
               else 'Retrying after error: ' || sqlerrm
             end,
             locked_at = null,
             locked_by = null
       where id = row_rec.id;

      if v_attempts >= 5 then
        v_failed := v_failed + 1;
      else
        v_retried := v_retried + 1;
      end if;
    end;
  end loop;

  return query select v_delivered, v_suppressed, v_failed, v_retried;
end;
$function$;

revoke all on function public.deliver_due_scheduled_messages(text, integer) from public;
revoke all on function public.deliver_due_scheduled_messages(text, integer) from anon;
revoke all on function public.deliver_due_scheduled_messages(text, integer) from authenticated;
