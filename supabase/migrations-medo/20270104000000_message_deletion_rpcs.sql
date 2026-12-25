-- Server-side deletion for both scopes. The client previously issued a bare
-- UPDATE, which PostgREST reports as success even when RLS matched zero rows —
-- so a non-sender saw "deleted", the UI dropped the bubble, and the message
-- came back on the next fetch. These functions make the outcome explicit.

create or replace function public.delete_message_for_everyone(p_message_id uuid)
returns public.messages
language plpgsql
security definer
set search_path = public, storage
as $$
declare
  v_row public.messages;
  v_media text;
begin
  if auth.uid() is null then
    raise exception 'Sign in before deleting a message.' using errcode = '42501';
  end if;

  select * into v_row from public.messages where id = p_message_id for update;
  if not found then
    raise exception 'Message not found.' using errcode = 'P0002';
  end if;

  if v_row.sender_id <> auth.uid() and not public.is_admin() then
    raise exception 'You can only delete your own messages for everyone.' using errcode = '42501';
  end if;

  if v_row.deleted_for_everyone then
    return v_row;
  end if;

  v_media := v_row.media_path;

  update public.messages
     set deleted_for_everyone = true,
         ciphertext = '',
         iv = '',
         media_path = null,
         media_meta = null,
         preview_text = null,
         edited_at = null
   where id = p_message_id
  returning * into v_row;

  if v_media is not null then
    delete from storage.objects where bucket_id = 'media' and name = v_media;
  end if;

  return v_row;
end;
$$;

create or replace function public.delete_message_for_me(p_message_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_conv uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in before deleting a message.' using errcode = '42501';
  end if;

  select conversation_id into v_conv from public.messages where id = p_message_id;
  if v_conv is null then
    raise exception 'Message not found.' using errcode = 'P0002';
  end if;

  if not public.is_conversation_member(v_conv, auth.uid()) then
    raise exception 'You are not a member of this conversation.' using errcode = '42501';
  end if;

  insert into public.message_deletions (user_id, message_id)
  values (auth.uid(), p_message_id)
  on conflict (user_id, message_id) do nothing;

  return true;
end;
$$;

create or replace function public.fetch_hidden_message_ids(p_conversation_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select d.message_id
    from public.message_deletions d
    join public.messages m on m.id = d.message_id
   where d.user_id = auth.uid()
     and m.conversation_id = p_conversation_id;
$$;

-- A tombstone is terminal. Without this, an edit or a stale offline write could
-- put the ciphertext back and the message would reappear for everyone.
create or replace function public.guard_message_tombstone()
returns trigger
language plpgsql
as $$
begin
  if old.deleted_for_everyone and not new.deleted_for_everyone then
    raise exception 'A message deleted for everyone cannot be restored.' using errcode = '42501';
  end if;
  if old.deleted_for_everyone and coalesce(new.ciphertext, '') <> '' then
    raise exception 'A message deleted for everyone cannot be edited.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger messages_guard_tombstone
before update on public.messages
for each row execute function public.guard_message_tombstone();

revoke all on function public.delete_message_for_everyone(uuid) from public, anon;
revoke all on function public.delete_message_for_me(uuid) from public, anon;
revoke all on function public.fetch_hidden_message_ids(uuid) from public, anon;
grant execute on function public.delete_message_for_everyone(uuid) to authenticated;
grant execute on function public.delete_message_for_me(uuid) to authenticated;
grant execute on function public.fetch_hidden_message_ids(uuid) to authenticated;

alter publication supabase_realtime add table public.message_deletions;

notify pgrst, 'reload schema';
