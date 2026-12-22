-- Individual notification events, per-category controls, and activity dispatch.
--
-- Two problems this fixes:
--   1. Every message in a conversation shared one notification tag, so the
--      operating system replaced each new alert with the next one. Five
--      messages produced one visible notification. Events are now recorded
--      individually and pushed with a tag unique to the event.
--   2. Only chat messages and a coarse "movement" ping existed. Movements,
--      story replies, story likes and calls now dispatch their own events.

-- 1. Per-category controls ------------------------------------------------
create table public.notification_category_settings (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category text not null,
  enabled boolean not null default true,
  sound_enabled boolean not null default true,
  vibration_enabled boolean not null default true,
  preview_enabled boolean not null default true,
  sound_id text not null default 'chime',
  updated_at timestamptz not null default now(),
  primary key (user_id, category),
  constraint notification_category_settings_category_check check (
    category in (
      'messages', 'media', 'voice', 'groups', 'audio_calls', 'video_calls',
      'movements', 'story_replies', 'story_likes', 'group_invites', 'security'
    )
  )
);

alter table public.notification_category_settings enable row level security;

create policy notification_category_settings_select_own
on public.notification_category_settings for select to authenticated
using (user_id = auth.uid());

create policy notification_category_settings_insert_own
on public.notification_category_settings for insert to authenticated
with check (user_id = auth.uid());

create policy notification_category_settings_update_own
on public.notification_category_settings for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy notification_category_settings_delete_own
on public.notification_category_settings for delete to authenticated
using (user_id = auth.uid());

-- 2. In-app notification centre -------------------------------------------
-- Metadata only. Message bodies stay end-to-end encrypted, so the client
-- decrypts the preview locally instead of the server storing it here.
create table public.notification_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null,
  actor_id uuid references auth.users (id) on delete set null,
  conversation_id uuid references public.conversations (id) on delete cascade,
  message_id uuid references public.messages (id) on delete cascade,
  story_id uuid references public.stories (id) on delete cascade,
  call_id uuid references public.calls (id) on delete cascade,
  msg_type text,
  title text not null,
  body text not null,
  deep_link text not null,
  read_at timestamptz,
  dismissed_at timestamptz,
  expires_at timestamptz not null default now() + interval '30 days',
  created_at timestamptz not null default now()
);

create index notification_events_user_created_idx
  on public.notification_events (user_id, created_at desc);

create index notification_events_user_unread_idx
  on public.notification_events (user_id)
  where read_at is null;

alter table public.notification_events enable row level security;

create policy notification_events_select_own
on public.notification_events for select to authenticated
using (user_id = auth.uid());

create policy notification_events_update_own
on public.notification_events for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy notification_events_delete_own
on public.notification_events for delete to authenticated
using (user_id = auth.uid());

-- Events are written by push-send with the service role. A client must never
-- be able to forge an activity row in someone else's centre.
create policy notification_events_no_client_insert
on public.notification_events for insert to authenticated
with check (false);

alter publication supabase_realtime add table public.notification_events;

-- 3. Delivery log links ---------------------------------------------------
alter table public.notification_deliveries
  add column event_id uuid references public.notification_events (id) on delete cascade;

alter table public.notification_deliveries
  add column expires_at timestamptz not null default now() + interval '30 days';

-- 4. Seed the eleven categories for accounts that already exist -----------
insert into public.notification_category_settings (user_id, category)
select p.id, c.category
from public.profiles p
cross join (
  values ('messages'), ('media'), ('voice'), ('groups'), ('audio_calls'),
         ('video_calls'), ('movements'), ('story_replies'), ('story_likes'),
         ('group_invites'), ('security')
) as c (category)
where not exists (
  select 1
  from public.notification_category_settings s
  where s.user_id = p.id and s.category = c.category
);

-- 5. Shared dispatch helper ----------------------------------------------
create or replace function public.push_dispatch(payload jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  secret text;
begin
  select value #>> '{}' into secret
  from public.platform_settings
  where key = 'push_dispatch_secret';

  if secret is null or secret = '' then
    return;
  end if;

  perform net.http_post(
    url := 'https://pvpgocyxkflhfmpjxkbz.supabase.co/functions/v1/push-send',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-push-secret', secret
    ),
    body := payload,
    timeout_milliseconds := 5000
  );
end;
$fn$;

revoke all on function public.push_dispatch(jsonb) from public;

-- 6. Movements ------------------------------------------------------------
create or replace function public.dispatch_story_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  perform public.push_dispatch(jsonb_build_object(
    'category', 'movement',
    'story_id', new.id,
    'actor_id', new.user_id
  ));
  return new;
end;
$fn$;

create trigger on_story_push
after insert on public.stories
for each row execute function public.dispatch_story_push();

create or replace function public.dispatch_story_answer_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  perform public.push_dispatch(jsonb_build_object(
    'category', 'story_reply',
    'story_id', new.story_id,
    'actor_id', new.user_id
  ));
  return new;
end;
$fn$;

create trigger on_story_answer_push
after insert on public.story_answers
for each row execute function public.dispatch_story_answer_push();

create or replace function public.dispatch_story_like_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  perform public.push_dispatch(jsonb_build_object(
    'category', 'story_like',
    'story_id', new.story_id,
    'actor_id', new.user_id
  ));
  return new;
end;
$fn$;

create trigger on_story_like_push
after insert on public.story_likes
for each row execute function public.dispatch_story_like_push();

-- 7. Calls ----------------------------------------------------------------
create or replace function public.dispatch_call_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  perform public.push_dispatch(jsonb_build_object(
    'category', 'call',
    'call_id', new.id,
    'actor_id', new.initiator_id
  ));
  return new;
end;
$fn$;

create trigger on_call_push
after insert on public.calls
for each row execute function public.dispatch_call_push();

-- A ringing notification must not outlive the call. Every terminal status
-- dispatches a dismissal so the recipient's tray clears itself.
create or replace function public.dispatch_call_end_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if new.status = old.status then
    return new;
  end if;

  if new.status not in ('ended', 'declined', 'missed') then
    return new;
  end if;

  perform public.push_dispatch(jsonb_build_object(
    'category', 'call_end',
    'call_id', new.id,
    'actor_id', new.initiator_id,
    'call_status', new.status
  ));
  return new;
end;
$fn$;

create trigger on_call_end_push
after update on public.calls
for each row execute function public.dispatch_call_end_push();
