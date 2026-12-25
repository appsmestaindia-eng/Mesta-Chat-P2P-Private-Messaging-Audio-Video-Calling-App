import { supabase } from '@/db/supabase';
import type { ChatBackground, ChatBackgroundRow, ChatBackgroundScope } from '@/lib/chatBackground';

const BUCKET = 'chat-backgrounds';

/** Every wallpaper row the signed-in account owns. */
export async function fetchChatBackgrounds(): Promise<ChatBackgroundRow[]> {
  const { data, error } = await supabase
    .from('chat_backgrounds')
    .select('scope, conversation_id, kind, value')
    .order('updated_at', { ascending: false })
    .limit(200);

  if (error) throw new Error(error.message);

  return (Array.isArray(data) ? data : []).map((row) => ({
    scope: row.scope,
    conversationId: row.conversation_id,
    kind: row.kind,
    value: row.value,
  }));
}

/**
 * Writes one scope target.
 *
 * The unique index spans a coalesced column, so PostgREST cannot address it
 * with `onConflict`. Replacing the row instead keeps exactly one row per scope
 * target without depending on that index being expressible in a filter.
 */
export async function saveChatBackground(
  scope: ChatBackgroundScope,
  conversationId: string | null,
  background: ChatBackground,
): Promise<void> {
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user.id;
  if (!userId) throw new Error('Sign in to change your chat background.');

  let removal = supabase
    .from('chat_backgrounds')
    .delete()
    .eq('user_id', userId)
    .eq('scope', scope);
  removal = conversationId
    ? removal.eq('conversation_id', conversationId)
    : removal.is('conversation_id', null);

  const { error: removeError } = await removal;
  if (removeError) throw new Error(removeError.message);

  const { error } = await supabase.from('chat_backgrounds').insert({
    scope,
    conversation_id: conversationId,
    kind: background.kind,
    value: background.value,
  });
  if (error) throw new Error(error.message);
}

/** Storage rejects non-ASCII object keys, so the filename stem is hex-encoded. */
function toHex(value: string): string {
  return Array.from(new TextEncoder().encode(value), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

/** Uploads a wallpaper and returns its storage path, not a URL. */
export async function uploadChatBackgroundImage(file: File): Promise<string> {
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user.id;
  if (!userId) throw new Error('Sign in to upload a background.');

  const dot = file.name.lastIndexOf('.');
  const stem = dot > 0 ? file.name.slice(0, dot) : file.name;
  const ext = dot > 0 ? file.name.slice(dot) : '';
  const path = `${userId}/${Date.now()}-${toHex(stem)}${ext}`;

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });

  if (error) throw new Error(error.message);
  return data.path;
}

export function chatBackgroundUrl(path: string): string {
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
