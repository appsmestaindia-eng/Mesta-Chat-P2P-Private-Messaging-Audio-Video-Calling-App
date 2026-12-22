-- Supabase blocks direct DELETEs on storage.objects (protect_delete trigger), so
-- the tombstone cannot remove the file itself. It now returns the old media path
-- and the caller removes the object through the Storage API, where the existing
-- media_owner_delete policy already lets the uploader delete their own file.

drop function public.delete_message_for_everyone(uuid);

create function public.delete_message_for_everyone(p_message_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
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
    return jsonb_build_object('message', to_jsonb(v_row), 'media_path', null);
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

  return jsonb_build_object('message', to_jsonb(v_row), 'media_path', v_media);
end;
$$;

revoke all on function public.delete_message_for_everyone(uuid) from public, anon;
grant execute on function public.delete_message_for_everyone(uuid) to authenticated;

notify pgrst, 'reload schema';
