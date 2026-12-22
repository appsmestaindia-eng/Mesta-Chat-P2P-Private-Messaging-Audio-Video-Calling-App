-- Pinned messages (max 3 per conversation), pinned chats (max 3 per user)
-- and timed conversation muting.

-- ---------------------------------------------------------------- timed mute
alter table public.conversation_members
  add column if not exists muted_until timestamptz;

comment on column public.conversation_members.muted_until is
  'Null means not muted. A timestamp in the future silences notifications until then.';

-- ------------------------------------------------------------ pinned messages
create table if not exists public.message_pins (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  message_id uuid not null references public.messages(id) on delete cascade,
  pinned_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (conversation_id, message_id)
);

create index if not exists message_pins_conversation_idx
  on public.message_pins (conversation_id, created_at desc);

alter table public.message_pins enable row level security;

drop policy if exists message_pins_read on public.message_pins;
create policy message_pins_read on public.message_pins for select
  using (exists (
    select 1 from public.conversation_members m
    where m.conversation_id = message_pins.conversation_id and m.user_id = auth.uid()
  ));

drop policy if exists message_pins_insert on public.message_pins;
create policy message_pins_insert on public.message_pins for insert
  with check (
    pinned_by = auth.uid()
    and exists (
      select 1 from public.conversation_members m
      where m.conversation_id = message_pins.conversation_id and m.user_id = auth.uid()
    )
  );

drop policy if exists message_pins_delete on public.message_pins;
create policy message_pins_delete on public.message_pins for delete
  using (exists (
    select 1 from public.conversation_members m
    where m.conversation_id = message_pins.conversation_id and m.user_id = auth.uid()
  ));

-- The three-pin ceiling is enforced in the database, not only in the UI.
create or replace function public.enforce_message_pin_limit()
returns trigger
language plpgsql
as $$
begin
  if (select count(*) from public.message_pins where conversation_id = new.conversation_id) >= 3 then
    raise exception 'A conversation can have at most 3 pinned messages.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists message_pins_limit on public.message_pins;
create trigger message_pins_limit
  before insert on public.message_pins
  for each row execute function public.enforce_message_pin_limit();

-- --------------------------------------------------------------- pinned chats
create table if not exists public.conversation_pins (
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, conversation_id)
);

alter table public.conversation_pins enable row level security;

drop policy if exists conversation_pins_read on public.conversation_pins;
create policy conversation_pins_read on public.conversation_pins for select
  using (user_id = auth.uid());

drop policy if exists conversation_pins_insert on public.conversation_pins;
create policy conversation_pins_insert on public.conversation_pins for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.conversation_members m
      where m.conversation_id = conversation_pins.conversation_id and m.user_id = auth.uid()
    )
  );

drop policy if exists conversation_pins_delete on public.conversation_pins;
create policy conversation_pins_delete on public.conversation_pins for delete
  using (user_id = auth.uid());

create or replace function public.enforce_conversation_pin_limit()
returns trigger
language plpgsql
as $$
begin
  if (select count(*) from public.conversation_pins where user_id = new.user_id) >= 3 then
    raise exception 'You can pin at most 3 chats.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists conversation_pins_limit on public.conversation_pins;
create trigger conversation_pins_limit
  before insert on public.conversation_pins
  for each row execute function public.enforce_conversation_pin_limit();
