-- Per-user chat wallpaper preferences.
--
-- The scope is stored rather than a single resolved value per conversation:
-- changing the "all chats" default must not rewrite every per-chat row, and a
-- per-chat override has to survive a later change to the category default.
-- Resolution order is chat > category > all, applied in the client.

create type public.chat_background_scope as enum ('chat', 'direct', 'group', 'all');
create type public.chat_background_kind as enum ('color', 'theme', 'image');

create table public.chat_backgrounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  scope public.chat_background_scope not null,
  conversation_id uuid references public.conversations(id) on delete cascade,
  kind public.chat_background_kind not null,
  value text not null,
  updated_at timestamptz not null default now(),
  -- A per-chat row must name its chat; a category or global row must not.
  constraint chat_backgrounds_target check (
    (scope = 'chat'::public.chat_background_scope) = (conversation_id is not null)
  )
);

-- One row per user per scope target. coalesce() is required because NULL never
-- compares equal in a unique index, so the category rows would duplicate.
create unique index chat_backgrounds_scope_key
  on public.chat_backgrounds (
    user_id,
    scope,
    coalesce(conversation_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );

alter table public.chat_backgrounds enable row level security;

create policy "Users can read their own chat backgrounds"
  on public.chat_backgrounds for select to authenticated
  using (user_id = auth.uid());

create policy "Users can insert their own chat backgrounds"
  on public.chat_backgrounds for insert to authenticated
  with check (user_id = auth.uid());

create policy "Users can update their own chat backgrounds"
  on public.chat_backgrounds for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "Users can delete their own chat backgrounds"
  on public.chat_backgrounds for delete to authenticated
  using (user_id = auth.uid());

-- Custom wallpaper images live in their own bucket, one folder per account.
-- Read is public so the background renders without a signed URL that would
-- expire mid-session; writes stay owner-scoped.
create policy "Users can upload their own chat backgrounds"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'chat-backgrounds'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can update their own chat background objects"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'chat-backgrounds'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can delete their own chat background objects"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'chat-backgrounds'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
