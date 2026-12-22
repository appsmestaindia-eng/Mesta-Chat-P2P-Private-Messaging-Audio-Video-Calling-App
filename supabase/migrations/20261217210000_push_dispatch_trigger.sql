-- Push must not depend on the sender's browser staying open.
--
-- Until now the sender's tab called push-send after inserting the message. If
-- that tab was closed, backgrounded or throttled before the request left, the
-- recipient got nothing. The message row is the real source of truth, so the
-- database now announces it itself: the insert commits, the trigger fires, and
-- pg_net delivers the request asynchronously. The sender can close the app the
-- instant they hit send.

create extension if not exists pg_net;

-- The database authenticates to push-send with a shared secret rather than a
-- service-role key, so no privileged credential is ever written into a
-- migration. Generated once, read at call time.
insert into public.platform_settings (key, value, description)
values (
  'push_dispatch_secret',
  to_jsonb(
    replace(gen_random_uuid()::text, '-', '') ||
    replace(gen_random_uuid()::text, '-', '')
  ),
  'Shared secret the database uses to call push-send without a user session.'
)
on conflict (key) do nothing;

create or replace function public.dispatch_message_push()
returns trigger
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
    return new;
  end if;

  -- Fire and forget: pg_net queues the request, so a slow push service can
  -- never hold up the message insert.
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
$fn$;

drop trigger if exists on_message_push on public.messages;
create trigger on_message_push
after insert on public.messages
for each row execute function public.dispatch_message_push();
