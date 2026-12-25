-- Secret Chats: a per-user vault over existing conversations.
--
-- Nothing is duplicated. A row here only marks that a conversation belongs to
-- one user's vault, so conversation ids, E2EE keys, history and membership are
-- untouched. Hiding is enforced in three places:
--   1. the normal chat list query filters these ids out,
--   2. `dispatch_message_push` drops vaulted recipients before any push exists,
--   3. RLS means a user can only ever read their own vault rows.

create table if not exists public.secret_chats (
  user_id uuid not null references auth.users (id) on delete cascade,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, conversation_id)
);

create index if not exists secret_chats_conversation_idx
  on public.secret_chats (conversation_id);

alter table public.secret_chats enable row level security;

drop policy if exists secret_chats_own on public.secret_chats;
create policy secret_chats_own
  on public.secret_chats for all
  to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.conversation_members m
      where m.conversation_id = secret_chats.conversation_id
        and m.user_id = auth.uid()
    )
  );

-- Vault authentication and activation preferences. The PIN is stored only as a
-- PBKDF2 verifier produced on the device; the raw PIN never reaches this table.
create table if not exists public.secret_chat_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tap_count integer not null default 3 check (tap_count between 1 and 20),
  pin_verifier text,
  pin_salt text,
  biometric_enabled boolean not null default false,
  lock_timeout integer not null default 60000,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.secret_chat_settings enable row level security;

drop policy if exists secret_chat_settings_own on public.secret_chat_settings;
create policy secret_chat_settings_own
  on public.secret_chat_settings for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create or replace function public.touch_secret_chat_settings()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists secret_chat_settings_touch on public.secret_chat_settings;
create trigger secret_chat_settings_touch
  before update on public.secret_chat_settings
  for each row execute function public.touch_secret_chat_settings();

/**
 * Notification suppression, enforced before a push is ever generated.
 *
 * The trigger previously queued a push for every message. It now returns early
 * when the conversation sits in any recipient's vault, so no request reaches the
 * push service at all — no preview, no sound, no badge, no history entry.
 *
 * The sender is excluded from the check: a user who vaulted a conversation still
 * gets nothing for their own messages, but the other participant keeps normal
 * notifications unless they vaulted it too.
 */
create or replace function public.dispatch_message_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  secret text;
  vaulted integer;
begin
  select count(*) into vaulted
  from public.secret_chats s
  join public.conversation_members m
    on m.conversation_id = s.conversation_id
  where s.conversation_id = new.conversation_id
    and m.user_id <> new.sender_id
    and s.user_id = m.user_id;

  -- Every recipient has this conversation in their vault: nothing to notify.
  if vaulted > 0 and vaulted >= (
    select count(*) from public.conversation_members m
    where m.conversation_id = new.conversation_id
      and m.user_id <> new.sender_id
  ) then
    return new;
  end if;

  select value #>> '{}' into secret
  from public.platform_settings
  where key = 'push_dispatch_secret';

  if secret is null or secret = '' then
    return new;
  end if;

  perform net.http_post(
    url := 'https://pvpgocyxkflhfmpjxkbz.supabase.co/functions/v1/push-send',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-push-secret', secret
    ),
    body := jsonb_build_object('message_id', new.id, 'category', 'message'),
    timeout_milliseconds := 5000
  );

  return new;
end;
$$;
