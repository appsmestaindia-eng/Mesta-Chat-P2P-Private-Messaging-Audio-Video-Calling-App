import { withRetry } from '@/lib/withRetry';
import { supabase } from '@/db/supabase';
import { setNativeMute } from '@/lib/androidApp';
import { getCachedProfiles, putProfiles } from '@/lib/profileCache';
import { notifyNewMessage } from '@/lib/push';
import { playOutgoingMessage } from '@/lib/sounds';
import { db } from '@/services/db';
import type { Json } from '@/types/database.types';
import type {
  AccountStatus,
  AdminAuditLog,
  AdminStats,
  AdminUserRow,
  Call,
  CallType,
  Conversation,
  ConversationSummary,
  DatabaseHealth,
  MediaMeta,
  Message,
  MessageReaction,
  MessageReceipt,
  MessageType,
  PlatformSetting,
  Profile,
  PublicProfile,
  Report,
  ReportStatus,
  SecurityLog,
  Story,
  StoryView,
  UserRole,
} from '@/types/types';

const PAGE = 40;

/* ------------------------------------------------------------------ profiles */

export async function fetchMyProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateMyProfile(
  userId: string,
  patch: { display_name?: string; bio?: string; avatar_url?: string | null },
): Promise<void> {
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
  if (error) throw new Error(error.message);
}

export async function isUsernameAvailable(username: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_username_available', { p_username: username });
  if (error) throw new Error(error.message);
  return Boolean(data);
}

export async function searchUsers(query: string): Promise<PublicProfile[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const { data, error } = await supabase.rpc('search_users', { p_query: trimmed });
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? (data as unknown as PublicProfile[]) : [];
}

export async function fetchPublicProfiles(ids: string[]): Promise<PublicProfile[]> {
  if (!ids.length) return [];

  // Profiles change rarely, so a session cache removes the repeated fetch that
  // every chat open used to trigger for the same handful of members.
  const { found, missing } = getCachedProfiles(ids);

  let fetched: PublicProfile[] = [];
  if (missing.length) {
    const { data, error } = await supabase
      .from('public_profiles')
      .select('id, display_name, username, avatar_url, bio, last_seen_at, is_online')
      .in('id', missing)
      .limit(missing.length);
    if (error) throw new Error(error.message);
    fetched = Array.isArray(data) ? (data as PublicProfile[]) : [];
    putProfiles(fetched);
  }

  // Presence fields are never served from the session cache: a cached
  // `last_seen_at` is exactly the stale timestamp the chat header used to show.
  const { data: presence, error: presenceError } = await supabase
    .from('public_profiles')
    .select('id, last_seen_at, is_online')
    .in('id', ids)
    .limit(ids.length);
  if (presenceError) throw new Error(presenceError.message);

  const fresh = new Map(
    (Array.isArray(presence) ? presence : []).map((row) => {
      const r = row as { id: string; last_seen_at: string | null; is_online: boolean | null };
      return [r.id, r] as const;
    }),
  );

  return [...found, ...fetched].map((profile) => {
    const live = profile.id ? fresh.get(profile.id) : undefined;
    return live
      ? { ...profile, last_seen_at: live.last_seen_at, is_online: live.is_online }
      : profile;
  });
}

/**
 * Full profile card for the info popup. Every restricted field is already
 * nulled by the public_profiles view, so a null here means "not permitted",
 * not "not set".
 */
export async function fetchProfileCard(userId: string): Promise<PublicProfile | null> {
  const { data, error } = await supabase
    .from('public_profiles')
    .select('id, display_name, username, avatar_url, bio, about_me, last_seen_at, is_online')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as PublicProfile | null) ?? null;
}

export async function touchLastSeen(): Promise<void> {
  await supabase.rpc('touch_last_seen');
}

/* ------------------------------------------------------------- conversations */

export async function fetchConversationSummaries(): Promise<ConversationSummary[]> {
  return withRetry(async () => {
    const { data, error } = await supabase.rpc('conversation_summaries');
    if (error) throw new Error(error.message);
    return Array.isArray(data) ? (data as ConversationSummary[]) : [];
  });
}

export async function createConversation(
  type: 'direct' | 'group',
  title: string | null,
  memberIds: string[],
): Promise<string> {
  const { data, error } = await supabase.rpc('create_conversation', {
    p_type: type,
    p_title: title ?? '',
    p_member_ids: memberIds,
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error('The conversation could not be created.');
  return data;
}

export interface ContactEntry {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  last_seen_at: string | null;
}

/**
 * People the signed-in user already talks to — derived from their direct
 * conversations. This is the real contact list; there is no separate table.
 */
export async function fetchContacts(): Promise<ContactEntry[]> {
  const { data: auth } = await supabase.auth.getUser();
  const me = auth.user?.id;
  if (!me) return [];

  const { data: mine, error } = await supabase
    .from('conversation_members')
    .select('conversation_id, conversations!inner(type)')
    .eq('user_id', me);
  if (error) throw new Error(error.message);

  const directIds = (Array.isArray(mine) ? mine : [])
    .filter((row) => {
      const conv = (row as { conversations?: { type?: string } }).conversations;
      return conv?.type === 'direct';
    })
    .map((row) => (row as { conversation_id: string }).conversation_id);

  if (!directIds.length) return [];

  const { data: others, error: othersError } = await supabase
    .from('conversation_members')
    .select('user_id')
    .in('conversation_id', directIds)
    .neq('user_id', me);
  if (othersError) throw new Error(othersError.message);

  const ids = Array.from(
    new Set((Array.isArray(others) ? others : []).map((row) => (row as { user_id: string }).user_id)),
  );
  if (!ids.length) return [];

  const profiles = await fetchPublicProfiles(ids);
  return profiles
    .filter((profile) => Boolean(profile.id))
    .map((profile) => ({
      id: profile.id as string,
      username: profile.username ?? '',
      display_name: profile.display_name,
      avatar_url: profile.avatar_url,
      last_seen_at: profile.last_seen_at,
    }));
}

export async function fetchConversation(id: string): Promise<Conversation | null> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('conversations')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  });
}

export interface MemberRow {
  user_id: string;
  role: 'member' | 'owner' | 'admin';
  last_read_at: string;
  joined_at: string;
  profile: PublicProfile | null;
}

export async function fetchMembers(conversationId: string): Promise<MemberRow[]> {
  const { data, error } = await supabase
    .from('conversation_members')
    .select('user_id, role, last_read_at, joined_at')
    .eq('conversation_id', conversationId)
    .order('joined_at', { ascending: true })
    .limit(300);
  if (error) throw new Error(error.message);

  const rows = Array.isArray(data) ? data : [];
  const profiles = await fetchPublicProfiles(rows.map((r) => r.user_id));
  const byId = new Map(profiles.map((p) => [p.id, p]));

  return rows.map((row) => ({
    ...row,
    profile: byId.get(row.user_id) ?? null,
  }));
}

/**
 * Returns how many members the database actually inserted.
 *
 * `add_group_members` dedupes its input and skips ids that are already members,
 * then returns the real inserted count. That single response is the only thing
 * the caller needs — no before/after member reads.
 */
export async function addGroupMembers(conversationId: string, userIds: string[]): Promise<number> {
  const { data, error } = await supabase.rpc('add_group_members', {
    p_conversation_id: conversationId,
    p_user_ids: userIds,
  });
  if (error) throw new Error(error.message);
  return typeof data === 'number' ? data : 0;
}

export async function leaveConversation(conversationId: string): Promise<void> {
  const { error } = await supabase.rpc('leave_conversation', { p_conversation_id: conversationId });
  if (error) throw new Error(error.message);
}

export async function updateConversation(
  id: string,
  patch: { title?: string; avatar_url?: string | null; disappearing_seconds?: number },
): Promise<{ id: string; disappearing_seconds: number }> {
  const { data, error } = await supabase
    .from('conversations')
    .update(patch)
    .eq('id', id)
    .select('id, disappearing_seconds')
    .maybeSingle();
  if (error) throw new Error(error.message);
  // PostgREST reports success for an UPDATE that matched no row (RLS, or a
  // conversation that no longer exists). Without this check the UI would claim
  // a save that never reached the database.
  if (!data) throw new Error('The conversation setting was not saved. Please try again.');
  return data;
}

/* ------------------------------------------------------------------ messages */

/**
 * Only the columns the chat actually renders. `select('*')` pulled
 * `preview_text` (a plaintext push preview) and other unused fields on every
 * open — roughly a third of the payload for nothing.
 */
const MESSAGE_COLUMNS =
  'id, conversation_id, sender_id, ciphertext, iv, msg_type, media_path, media_meta, reply_to_id, movement_id, created_at, edited_at, deleted_for_everyone, deleted_by, expires_at';

export interface FetchMessagesOptions {
  /** Page size. Defaults to PAGE. */
  limit?: number;
  /** Return rows older than this created_at (pagination upwards). */
  before?: string;
  /** Return only rows newer than this created_at (delta sync). */
  since?: string;
}

export interface MovementPreview {
  id: string;
  ownerId: string;
  kind: 'image' | 'video' | 'text' | 'voice';
  mediaPath: string | null;
  iv: string | null;
  mime: string | null;
  /** Conversation whose key encrypted the media. Never assume the reply's own. */
  conversationId: string | null;
  duration: number | null;
  captionCiphertext: string | null;
  captionIv: string | null;
  createdAt: string;
  expiresAt: string | null;
  available: boolean;
}

/**
 * Reads the Movement a chat reply points at. Row-level security already limits this
 * to the owner and to conversation members the owner still allows, so a null result
 * means "not found, expired, or not permitted" and the caller must not guess.
 */
export async function fetchMovementPreview(storyId: string): Promise<MovementPreview | null> {
  const { data, error } = await supabase
    .from('stories')
    .select('id, user_id, media_path, media_meta, ciphertext, iv, expires_at, created_at')
    .eq('id', storyId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const meta = (data.media_meta ?? {}) as {
    kind?: string;
    iv?: string;
    mime?: string;
    conversation_id?: string;
    duration?: number;
    overlay?: { audio?: { path?: string } | null } | null;
  };

  const hasAudio = Boolean(meta.overlay?.audio?.path);
  const kind: MovementPreview['kind'] =
    meta.kind === 'video'
      ? 'video'
      : data.media_path
        ? 'image'
        : hasAudio
          ? 'voice'
          : 'text';

  const expiresAt = data.expires_at ?? null;
  return {
    id: data.id,
    ownerId: data.user_id,
    kind,
    mediaPath: data.media_path,
    iv: typeof meta.iv === 'string' ? meta.iv : null,
    mime: typeof meta.mime === 'string' ? meta.mime : null,
    conversationId: typeof meta.conversation_id === 'string' ? meta.conversation_id : null,
    duration: typeof meta.duration === 'number' ? meta.duration : null,
    captionCiphertext: data.ciphertext ?? null,
    captionIv: data.iv ?? null,
    createdAt: data.created_at,
    expiresAt,
    available: expiresAt ? new Date(expiresAt).getTime() > Date.now() : false,
  };
}

export async function fetchMessages(
  conversationId: string,
  beforeOrOptions?: string | FetchMessagesOptions,
): Promise<Message[]> {
  const options: FetchMessagesOptions =
    typeof beforeOrOptions === 'string' ? { before: beforeOrOptions } : (beforeOrOptions ?? {});

  return withRetry(async () => {
    let query = supabase
      .from('messages')
      .select(MESSAGE_COLUMNS)
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(options.limit ?? PAGE);

    if (options.before) query = query.lt('created_at', options.before);
    if (options.since) query = query.gt('created_at', options.since);

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return Array.isArray(data) ? (data as unknown as Message[]) : [];
  });
}

/**
 * Single-row lookup by id. Returns null when the row is gone, or when RLS hides
 * it from this account — the caller cannot tell those apart, and should not.
 */
export async function fetchMessageById(
  conversationId: string,
  messageId: string,
): Promise<Message | null> {
  const { data, error } = await supabase
    .from('messages')
    .select(MESSAGE_COLUMNS)
    .eq('conversation_id', conversationId)
    .eq('id', messageId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as unknown as Message) ?? null;
}

/**
 * Loads a page centred on `messageId` so a reply target older than the loaded
 * window can be reached in one round trip instead of paging back screen by
 * screen. Returns rows in ascending chronological order.
 */
export async function fetchMessagesAround(
  conversationId: string,
  messageId: string,
  limit = PAGE,
): Promise<Message[]> {
  const anchor = await fetchMessageById(conversationId, messageId);
  if (!anchor) return [];

  const half = Math.max(1, Math.floor(limit / 2));
  const [older, newer] = await Promise.all([
    supabase
      .from('messages')
      .select(MESSAGE_COLUMNS)
      .eq('conversation_id', conversationId)
      .lte('created_at', anchor.created_at)
      .order('created_at', { ascending: false })
      .limit(half),
    supabase
      .from('messages')
      .select(MESSAGE_COLUMNS)
      .eq('conversation_id', conversationId)
      .gt('created_at', anchor.created_at)
      .order('created_at', { ascending: true })
      .limit(half),
  ]);
  if (older.error) throw new Error(older.error.message);
  if (newer.error) throw new Error(newer.error.message);

  return [
    ...((older.data ?? []) as unknown as Message[]).reverse(),
    ...((newer.data ?? []) as unknown as Message[]),
  ];
}

export interface SendMessageInput {
  /** Client-generated UUID. Supplying it makes the insert idempotent on retry. */
  id?: string;
  conversation_id: string;
  ciphertext: string;
  iv: string;
  msg_type: MessageType;
  media_path?: string | null;
  media_meta?: MediaMeta | null;
  reply_to_id?: string | null;
  /** Transient plaintext preview for Plain Text push notifications. */
  preview_text?: string | null;
}

export async function sendMessage(input: SendMessageInput): Promise<Message> {
  const { data, error } = await supabase
    .from('messages')
    .insert({
      ...(input.id ? { id: input.id } : {}),
      conversation_id: input.conversation_id,
      ciphertext: input.ciphertext,
      iv: input.iv,
      msg_type: input.msg_type,
      media_path: input.media_path ?? null,
      media_meta: (input.media_meta ?? null) as Json | null,
      reply_to_id: input.reply_to_id ?? null,
      preview_text: input.preview_text ?? null,
    })
    .select('*')
    .maybeSingle();

  if (error) {
    // 23505 = unique violation. A retry of a message that already landed is a
    // success, not a failure — return the stored row so the UI settles on it.
    if (error.code === '23505' && input.id) {
      const { data: existing } = await supabase
        .from('messages')
        .select('*')
        .eq('id', input.id)
        .maybeSingle();
      if (existing) return existing;
    }
    throw new Error(error.message);
  }
  if (!data) throw new Error('Message could not be stored.');
  void notifyNewMessage(data.id);
  playOutgoingMessage();
  return data;
}

/**
 * Rewrites the ciphertext of an existing live-location message.
 *
 * Deliberately does not touch `edited_at`: a live share refreshes every 30
 * seconds, and stamping each fix would label the bubble "edited" forever. The
 * `messages_update_sender` policy already restricts this to the sender.
 */
export async function updateLocationMessage(
  messageId: string,
  ciphertext: string,
  iv: string,
): Promise<void> {
  const { error } = await supabase
    .from('messages')
    .update({ ciphertext, iv })
    .eq('id', messageId);
  if (error) throw new Error(error.message);
}

/** How long a sender may rewrite a message. Mirrored by the `edit_message` RPC. */
export const EDIT_WINDOW_MS = 60_000;

/**
 * Rewrites a message body in place, keeping its id and created_at so ordering
 * never shifts. The 60 second window is enforced by the `edit_message` RPC, so
 * a tampered client clock cannot widen it.
 */
export async function editMessage(
  messageId: string,
  ciphertext: string,
  iv: string,
): Promise<Message> {
  const { data, error } = await supabase.rpc('edit_message', {
    p_message_id: messageId,
    p_ciphertext: ciphertext,
    p_iv: iv,
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Message could not be updated.');
  return data as Message;
}

/**
 * Hides a message for one account only; other members keep their copy.
 *
 * Goes through an RPC rather than a direct upsert so the server can confirm the
 * caller is a member of the conversation. A bare insert under RLS reports
 * success even when the policy rejects it, which is how a "deleted" message
 * used to come back on the next load.
 */
export async function deleteMessageForMe(messageId: string): Promise<void> {
  const { data, error } = await supabase.rpc('delete_message_for_me', {
    p_message_id: messageId,
  });
  if (error) throw new Error(error.message);
  if (data !== true) throw new Error('The message could not be hidden.');
}

/**
 * Tombstones a message for every member: the ciphertext, media pointer and
 * preview are wiped server-side and the stored file is removed from the bucket.
 * Returns the tombstoned row so the caller can render it without a refetch.
 */
export async function deleteMessageForEveryone(messageId: string): Promise<Message> {
  const { data, error } = await supabase.rpc('delete_message_for_everyone', {
    p_message_id: messageId,
  });
  if (error) throw new Error(error.message);
  const payload = data as { message?: Message; media_path?: string | null } | null;
  if (!payload?.message) throw new Error('The message could not be deleted.');

  // The tombstone clears media_path, so the file has to be removed here while
  // the path is still known. The media_owner_delete policy lets the uploader
  // delete their own object; a failure is logged but does not undo the
  // tombstone, which has already made the message unreadable for everyone.
  if (payload.media_path) {
    const { error: storageError } = await supabase.storage
      .from('media')
      .remove([payload.media_path]);
    if (storageError) {
      console.warn('Message tombstoned but media removal failed:', storageError.message);
    }
  }

  return payload.message;
}

export interface PendingDeletion {
  requestId: string | null;
  executeAfter: string | null;
  alreadyDeleted: boolean;
}

/**
 * Start the Delete-for-Everyone countdown.
 *
 * Nothing is destroyed here: the server records a deadline and the content stays
 * readable until it passes. That is what makes Undo real rather than cosmetic.
 */
export async function requestMessageDeletion(
  messageId: string,
  delaySeconds = 5,
): Promise<PendingDeletion> {
  const { data, error } = await supabase.rpc('request_message_deletion', {
    p_message_id: messageId,
    p_delay_seconds: delaySeconds,
  });
  if (error) throw new Error(error.message);
  const payload = data as {
    request_id?: string | null;
    execute_after?: string | null;
    already_deleted?: boolean;
  } | null;
  return {
    requestId: payload?.request_id ?? null,
    executeAfter: payload?.execute_after ?? null,
    alreadyDeleted: Boolean(payload?.already_deleted),
  };
}

/** Undo a pending deletion. Returns false when the deadline already passed. */
export async function cancelMessageDeletion(requestId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('cancel_message_deletion', {
    p_request_id: requestId,
  });
  if (error) throw new Error(error.message);
  return Boolean(data);
}

/** Settle every overdue deletion now instead of waiting for the scheduler. */
export async function executeDueMessageDeletions(): Promise<number> {
  const { data, error } = await supabase.rpc('execute_due_message_deletions');
  if (error) return 0;
  const payload = data as { count?: number; media_paths?: string[] } | number | null;
  const count = typeof payload === 'number' ? payload : Number(payload?.count ?? 0);
  const mediaPaths = typeof payload === 'object' && payload !== null && Array.isArray(payload.media_paths) ? payload.media_paths : [];

  if (mediaPaths.length) {
    const { error: storageError } = await supabase.storage
      .from('media')
      .remove(mediaPaths);
    if (storageError) {
      console.warn('Overdue messages tombstoned but media removal failed:', storageError.message);
    }
  }

  return count;
}

/** Message ids this account has hidden in a conversation. */
const hiddenKey = (conversationId: string) => `mesta:hidden:${conversationId}`;

/** Messages deleted for me, as last seen. Read before the server answers. */
export function readHiddenMessageIds(conversationId: string): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(hiddenKey(conversationId)) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

export function writeHiddenMessageIds(conversationId: string, ids: Set<string>): void {
  try {
    if (ids.size) localStorage.setItem(hiddenKey(conversationId), JSON.stringify([...ids]));
    else localStorage.removeItem(hiddenKey(conversationId));
  } catch {
    // Storage full or blocked: the server list is still applied each time.
  }
}

export async function fetchHiddenMessageIds(conversationId: string): Promise<Set<string>> {
  const { data, error } = await supabase.rpc('fetch_hidden_message_ids', {
    p_conversation_id: conversationId,
  });
  if (error) return readHiddenMessageIds(conversationId);
  const ids = new Set(((data ?? []) as string[]).map(String));
  writeHiddenMessageIds(conversationId, ids);
  return ids;
}

/**
 * Fetches tombstoned messages for a given set of message IDs in a conversation.
 * Used during warm cache revalidation to reconcile any messages that were deleted
 * for everyone while the user was offline, backgrounded, or in another chat.
 */
export async function fetchTombstonedMessages(
  conversationId: string,
  messageIds: string[],
): Promise<Message[]> {
  if (!messageIds.length) return [];
  const { data, error } = await supabase
    .from('messages')
    .select(MESSAGE_COLUMNS)
    .eq('conversation_id', conversationId)
    .in('id', messageIds)
    .eq('deleted_for_everyone', true);
  if (error) return [];
  return (data as unknown as Message[]) ?? [];
}

/**
 * Resolves the message ids to scope a receipt/reaction query to.
 *
 * `fetchReceipts` and `fetchReactions` each used to run this identical query
 * themselves, so opening a chat paid for it twice — and each was a two-hop
 * waterfall. Callers that already hold the message list pass the ids in and
 * skip the hop entirely.
 */
async function resolveMessageIds(conversationId: string, known?: string[]): Promise<string[]> {
  if (known?.length) return known.slice(0, 120);
  const { data, error } = await db
    .from('messages')
    .select('id')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .limit(120);
  if (error) throw new Error(error.message);
  return (data ?? []).map((m) => m.id);
}

export async function fetchReceipts(
  conversationId: string,
  messageIds?: string[],
): Promise<MessageReceipt[]> {
  const ids = await resolveMessageIds(conversationId, messageIds);
  if (!ids.length) return [];

  const { data, error } = await db
    .from('message_receipts')
    .select('*')
    .in('message_id', ids)
    .limit(600);
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function fetchReactions(
  conversationId: string,
  messageIds?: string[],
): Promise<MessageReaction[]> {
  const ids = await resolveMessageIds(conversationId, messageIds);
  if (!ids.length) return [];

  const { data, error } = await db
    .from('message_reactions')
    .select('*')
    .in('message_id', ids)
    .limit(600);
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function addReaction(
  messageId: string,
  emoji: string,
  userId: string,
): Promise<void> {
  // One emoji per user per message: drop any other emoji this user already set.
  const { error: clearError } = await db
    .from('message_reactions')
    .delete()
    .eq('message_id', messageId)
    .eq('user_id', userId)
    .neq('emoji', emoji);
  if (clearError) throw new Error(clearError.message);

  const { error } = await db
    .from('message_reactions')
    .upsert(
      { message_id: messageId, user_id: userId, emoji },
      { onConflict: 'message_id,user_id,emoji' },
    );
  if (error) throw new Error(error.message);
}

export async function removeReaction(
  messageId: string,
  emoji: string,
  userId: string,
): Promise<void> {
  const { error } = await db
    .from('message_reactions')
    .delete()
    .eq('message_id', messageId)
    .eq('user_id', userId)
    .eq('emoji', emoji);
  if (error) throw new Error(error.message);
}

/**
 * The receipt RPCs return void on the deployed database, so the rows are read
 * back explicitly. Without this the caller has nothing to broadcast and the
 * sender's ticks never move until a reload.
 */
/**
 * Every receipt in a conversation, not just the caller's own. The sender needs
 * the recipient's rows to render delivered/read ticks, so filtering by
 * `user_id` here silently pinned every outgoing message at "sent".
 */
async function readBackReceipts(conversationId: string): Promise<MessageReceipt[]> {
  const { data, error } = await supabase
    .from('message_receipts')
    .select('message_id,user_id,delivered_at,read_at,messages!inner(conversation_id)')
    .eq('messages.conversation_id', conversationId)
    .limit(600);
  if (error) return [];
  return (Array.isArray(data) ? data : []).map((row) => ({
    message_id: row.message_id,
    user_id: row.user_id,
    delivered_at: row.delivered_at,
    read_at: row.read_at,
  })) as MessageReceipt[];
}

export async function markConversationRead(conversationId: string): Promise<MessageReceipt[]> {
  const { data, error } = await supabase.rpc('mark_conversation_read', { p_conversation_id: conversationId });
  if (error) throw new Error(error.message);
  const rows = data as unknown as MessageReceipt[] | null;
  if (Array.isArray(rows) && rows.length > 0) return rows;
  return readBackReceipts(conversationId);
}

export async function acknowledgeDelivery(conversationId: string): Promise<MessageReceipt[]> {
  const { data, error } = await supabase.rpc('acknowledge_delivery', { p_conversation_id: conversationId });
  if (error) throw new Error(error.message);
  const rows = data as unknown as MessageReceipt[] | null;
  if (Array.isArray(rows) && rows.length > 0) return rows;
  return readBackReceipts(conversationId);
}

/* ------------------------------------------------------------------- stories */

export async function fetchStories(): Promise<Story[]> {
  const { data, error } = await db
    .from('stories')
    .select('*')
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(60);
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function createStory(input: {
  ciphertext: string;
  iv: string;
  media_path?: string | null;
  media_meta?: MediaMeta | null;
  background?: string;
  audience?: 'everyone' | 'contacts' | 'selected' | 'fav_friends' | 'nobody' | null;
}): Promise<string> {
  const { data, error } = await db
    .from('stories')
    .insert({
      ciphertext: input.ciphertext,
      iv: input.iv,
      media_path: input.media_path ?? null,
      media_meta: (input.media_meta ?? null) as Json | null,
      background: input.background ?? 'ink',
      audience: input.audience ?? null,
    })
    .select('id')
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Story could not be published.');
  return data.id;
}

export async function deleteStory(id: string): Promise<void> {
  const { error } = await db.from('stories').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

/**
 * Count of live movements authored by other people that this user has not
 * opened yet. Derived from `story_views`, so it is identical on every linked
 * device and cannot be faked by simply visiting the tab.
 *
 * Prefers the server-side `count_unseen_movements` function. If that function
 * is not deployed yet, falls back to paginated client-side counting so there is
 * no row cap. Errors are thrown, never swallowed into a false "no unread".
 */
export async function fetchUnseenMovementCount(userId: string): Promise<number> {
  const { data, error } = await db.rpc('count_unseen_movements');
  if (!error) return typeof data === 'number' ? data : 0;
  // PGRST202: function not found in the schema cache.
  if (error.code !== 'PGRST202') throw new Error(error.message);

  const PAGE = 1000;
  const storyIds: string[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data: page, error: pageError } = await db
      .from('stories')
      .select('id')
      .gt('expires_at', new Date().toISOString())
      .neq('user_id', userId)
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1);
    if (pageError) throw new Error(pageError.message);
    const rows = page ?? [];
    storyIds.push(...rows.map((row) => row.id));
    if (rows.length < PAGE) break;
  }
  if (storyIds.length === 0) return 0;

  const seen = new Set<string>();
  for (let from = 0; ; from += PAGE) {
    const { data: page, error: pageError } = await db
      .from('story_views')
      .select('story_id')
      .eq('viewer_id', userId)
      .order('story_id', { ascending: true })
      .range(from, from + PAGE - 1);
    if (pageError) throw new Error(pageError.message);
    const rows = page ?? [];
    for (const row of rows) seen.add(row.story_id);
    if (rows.length < PAGE) break;
  }

  return storyIds.filter((id) => !seen.has(id)).length;
}

export async function recordStoryView(storyId: string): Promise<void> {
  const { error } = await db.rpc('record_story_view', { p_story_id: storyId });
  if (error) throw new Error(error.message);
}

export async function fetchStoryViews(storyId: string): Promise<StoryView[]> {
  const { data, error } = await db
    .from('story_views')
    .select('*')
    .eq('story_id', storyId)
    .order('viewed_at', { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export interface StoryViewer {
  viewer_id: string;
  viewed_at: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
}

export interface StoryLike {
  user_id: string;
  emoji: string;
  created_at: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
}

export async function fetchStoryViewers(storyId: string): Promise<StoryViewer[]> {
  const { data, error } = await db.rpc('story_viewers', { p_story_id: storyId });
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? (data as StoryViewer[]) : [];
}

export async function fetchStoryLikes(storyId: string): Promise<StoryLike[]> {
  const { data, error } = await db.rpc('story_likes_list', { p_story_id: storyId });
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? (data as StoryLike[]) : [];
}

/**
 * Aggregate like total for a movement. Returns a number only — the identities
 * behind it stay behind the owner-only `story_likes_list` RPC.
 */
export async function fetchStoryLikeCount(storyId: string): Promise<number> {
  const { data, error } = await db.rpc('story_like_count', { p_story_id: storyId });
  if (error) throw new Error(error.message);
  return typeof data === 'number' ? data : 0;
}

export async function toggleStoryLike(  storyId: string,
  emoji = '❤️',
): Promise<{ liked: boolean; emoji: string | null }> {
  const { data, error } = await db.rpc('toggle_story_like', { p_story_id: storyId, p_emoji: emoji });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  return { liked: Boolean(row?.liked), emoji: row?.emoji ?? null };
}

export async function fetchMyStoryViews(): Promise<string[]> {
  const { data, error } = await db.rpc('my_story_views');
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? (data as string[]) : [];
}

export async function fetchMyStoryLikes(): Promise<string[]> {  const { data, error } = await db.rpc('my_story_likes');
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? (data as string[]) : [];
}

export async function fetchStoryViewCount(storyId: string): Promise<number> {
  const { data, error } = await db.rpc('story_view_count', { p_story_id: storyId });
  if (error) throw new Error(error.message);
  return typeof data === 'number' ? data : 0;
}

/* --------------------------------------------------------------------- calls */

// Call creation goes through a server-side RPC so the recipient is resolved
// from conversation membership and can never be chosen by the client.

export async function updateCall(
  id: string,
  patch: { status?: 'ringing' | 'active' | 'ended' | 'missed' | 'declined'; ended_at?: string },
): Promise<void> {
  const { error } = await db.from('calls').update(patch).eq('id', id);
  if (error) throw new Error(error.message);
}

/** Marks a call as missed, only while it is still ringing. */
export async function missCall(id: string): Promise<boolean> {
  const { data, error } = await db
    .from('calls')
    .update({ status: 'missed' })
    .eq('id', id)
    .eq('status', 'ringing')
    .select('id');
  if (error) throw new Error(error.message);
  return Array.isArray(data) && data.length > 0;
}

export async function fetchCallStatus(id: string): Promise<string | null> {
  const { data, error } = await db.from('calls').select('status').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as { status?: string } | null)?.status ?? null;
}

export async function joinCall(callId: string): Promise<void> {
  const { data } = await supabase.auth.getUser();
  const userId = data.user?.id;
  if (!userId) throw new Error('You need to be signed in to join a call.');
  await db
    .from('call_participants')
    .upsert(
      { call_id: callId, user_id: userId, joined_at: new Date().toISOString() },
      { onConflict: 'call_id,user_id' },
    );
}

export async function fetchCallHistory(): Promise<Call[]> {
  const { data, error } = await db
    .from('calls')
    .select('*')
    .order('started_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

/* ------------------------------------------------------------------- reports */

export async function submitReport(input: {
  reported_user_id: string | null;
  category: string;
  details: string;
}): Promise<void> {
  const { error } = await db.from('reports').insert(input);
  if (error) throw new Error(error.message);
}

export async function fetchMyReports(): Promise<Report[]> {
  const { data, error } = await db
    .from('reports')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

/* ------------------------------------------------------------------ settings */

export async function fetchSettings(): Promise<Record<string, unknown>> {
  const { data, error } = await db
    .from('platform_settings')
    .select('key, value')
    .order('key', { ascending: true })
    .limit(100);
  if (error) throw new Error(error.message);
  const map: Record<string, unknown> = {};
  for (const row of data ?? []) map[row.key] = row.value;
  return map;
}

export async function logSecurityEvent(
  eventType: string,
  severity: 'info' | 'warning' | 'critical' = 'info',
  metadata: Record<string, unknown> = {},
): Promise<void> {
  await supabase.rpc('log_security_event', {
    p_event_type: eventType,
    p_severity: severity,
    p_metadata: metadata as Json,
  });
}

export async function checkLoginThrottle(
  identifier: string,
): Promise<{ locked: boolean; attempts: number; max: number; window_minutes: number }> {
  const { data, error } = await supabase.rpc('check_login_throttle', { p_identifier: identifier });
  if (error) return { locked: false, attempts: 0, max: 5, window_minutes: 15 };
  return data as { locked: boolean; attempts: number; max: number; window_minutes: number };
}

/* --------------------------------------------------------------------- admin */

export async function adminStats(): Promise<AdminStats> {
  const { data, error } = await supabase.rpc('admin_dashboard_stats');
  if (error) throw new Error(error.message);
  return data as unknown as AdminStats;
}

export async function adminHealth(): Promise<DatabaseHealth> {
  const { data, error } = await supabase.rpc('admin_database_health');
  if (error) throw new Error(error.message);
  return data as unknown as DatabaseHealth;
}

export async function adminListUsers(
  search: string,
  limit = 50,
  offset = 0,
): Promise<AdminUserRow[]> {
  const { data, error } = await supabase.rpc('admin_list_users', {
    p_search: search,
    p_limit: limit,
    p_offset: offset,
  });
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? (data as AdminUserRow[]) : [];
}

export async function adminSetStatus(userId: string, status: AccountStatus): Promise<void> {
  const { error } = await supabase.rpc('admin_set_user_status', {
    p_user_id: userId,
    p_status: status,
  });
  if (error) throw new Error(error.message);
}

export async function adminSetRole(userId: string, role: UserRole): Promise<void> {
  const { error } = await supabase.rpc('admin_set_user_role', { p_user_id: userId, p_role: role });
  if (error) throw new Error(error.message);
}

export async function adminRevealEmail(userId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('admin_reveal_email', { p_user_id: userId });
  if (error) throw new Error(error.message);
  return data;
}

export async function adminListReports(): Promise<Report[]> {
  const { data, error } = await db
    .from('reports')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function adminUpdateReport(
  id: string,
  patch: { status: ReportStatus; resolution_note?: string },
): Promise<void> {
  const { error } = await db
    .from('reports')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function adminListSecurityLogs(limit = 100): Promise<SecurityLog[]> {
  const { data, error } = await db
    .from('security_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function adminListAuditLogs(limit = 100): Promise<AdminAuditLog[]> {
  const { data, error } = await db
    .from('admin_audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function adminListSettings(): Promise<PlatformSetting[]> {
  const { data, error } = await db
    .from('platform_settings')
    .select('*')
    .order('key', { ascending: true })
    .limit(100);
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function adminUpdateSetting(key: string, value: unknown): Promise<void> {
  const { error } = await db
    .from('platform_settings')
    .update({ value: value as NonNullable<Json>, updated_at: new Date().toISOString() })
    .eq('key', key);
  if (error) throw new Error(error.message);
}

export async function adminPurgeExpired(): Promise<void> {
  await supabase.rpc('purge_expired_messages');
}

/* ------------------------------------------------------------ group invites */

type UntypedRpc = (
  fn: string,
  args?: Record<string, unknown>,
) => Promise<{ data: unknown; error: { message: string } | null }>;

const rpcUntyped: UntypedRpc = (fn, args) =>
  (supabase.rpc as unknown as (name: string, params?: Record<string, unknown>) => unknown)(
    fn,
    args,
  ) as ReturnType<UntypedRpc>;

/* ------------------------------------------------------- call session RPCs */

export async function startCall(conversationId: string, callType: CallType): Promise<Call> {
  const { data, error } = await rpcUntyped('start_call', {
    p_conversation_id: conversationId,
    p_call_type: callType,
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Call could not be started.');
  return data as Call;
}

export async function answerCall(callId: string): Promise<Call> {
  const { data, error } = await rpcUntyped('answer_call', { p_call_id: callId });
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Call could not be answered.');
  return data as Call;
}

export async function endCall(callId: string): Promise<Call> {
  const { data, error } = await rpcUntyped('end_call', { p_call_id: callId });
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Call could not be ended.');
  return data as Call;
}

export async function fetchMyActiveCall(): Promise<Call | null> {
  const { data, error } = await rpcUntyped('my_active_call', {});
  if (error) return null;
  const row = data as Call | null;
  // The SQL function returns a single null-composite row when nothing is live.
  if (!row || !row.id) return null;
  return row;
}

/* ------------------------------------------------------- group audio/video */

export interface GroupCall {
  id: string;
  conversation_id: string;
  created_by: string;
  call_type: CallType;
  status: 'active' | 'ended';
  started_at: string;
  ended_at: string | null;
}

export interface GroupCallParticipantRow {
  id: string;
  group_call_id: string;
  user_id: string;
  status: 'joining' | 'connected' | 'reconnecting' | 'left';
  audio_enabled: boolean;
  video_enabled: boolean;
  joined_at: string;
  left_at: string | null;
  last_seen_at: string;
}

export async function startGroupCall(
  conversationId: string,
  callType: CallType,
): Promise<GroupCall> {
  const { data, error } = await rpcUntyped('start_group_call', {
    p_conversation_id: conversationId,
    p_call_type: callType,
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error('The group call could not be started.');
  return data as GroupCall;
}

export async function joinGroupCall(groupCallId: string): Promise<GroupCallParticipantRow> {
  const { data, error } = await rpcUntyped('join_group_call', { p_group_call_id: groupCallId });
  if (error) throw new Error(error.message);
  if (!data) throw new Error('The group call could not be joined.');
  return data as GroupCallParticipantRow;
}

export async function leaveGroupCall(groupCallId: string): Promise<void> {
  const { error } = await rpcUntyped('leave_group_call', { p_group_call_id: groupCallId });
  if (error) throw new Error(error.message);
}

export async function endGroupCallForAll(groupCallId: string): Promise<void> {
  const { error } = await rpcUntyped('end_group_call_for_all', {
    p_group_call_id: groupCallId,
  });
  if (error) throw new Error(error.message);
}

export async function setGroupParticipantMedia(
  groupCallId: string,
  audio: boolean,
  video: boolean,
): Promise<void> {
  await rpcUntyped('set_group_participant_media', {
    p_group_call_id: groupCallId,
    p_audio: audio,
    p_video: video,
  });
}

export async function fetchActiveGroupCall(conversationId: string): Promise<GroupCall | null> {
  const { data, error } = await rpcUntyped('active_group_call', {
    p_conversation_id: conversationId,
  });
  if (error) return null;
  const row = data as GroupCall | null;
  if (!row || !row.id) return null;
  return row;
}

export async function fetchGroupCallParticipants(
  groupCallId: string,
): Promise<GroupCallParticipantRow[]> {
  const { data, error } = await db
    .from('group_call_participants')
    .select('*')
    .eq('group_call_id', groupCallId)
    .neq('status', 'left');
  if (error) return [];
  return (data ?? []) as GroupCallParticipantRow[];
}


/* --------------------------------------------------- story stickers (polls) */

interface StickerResult {
  data: unknown;
  error: { message: string } | null;
}

interface StickerQuery extends PromiseLike<StickerResult> {
  select: (columns?: string) => StickerQuery;
  insert: (values: Record<string, unknown>) => StickerQuery;
  upsert: (values: Record<string, unknown>, options?: Record<string, unknown>) => StickerQuery;
  eq: (column: string, value: unknown) => StickerQuery;
  order: (column: string, options?: Record<string, unknown>) => StickerQuery;
  limit: (count: number) => StickerQuery;
  maybeSingle: () => Promise<StickerResult>;
}

// The sticker tables are newer than the generated Database type.
const stickerDb = supabase as unknown as { from: (table: string) => StickerQuery };

export interface StoryPoll {
  story_id: string;
  question: string;
  options: string[];
}

export interface StoryPollVote {
  story_id: string;
  user_id: string;
  option_index: number;
}

export interface StoryQuestion {
  story_id: string;
  prompt: string;
}

export interface StoryAnswer {
  story_id: string;
  user_id: string;
  answer: string;
  created_at: string;
}

export async function createStoryPoll(
  storyId: string,
  question: string,
  options: string[],
): Promise<void> {
  const { error } = await stickerDb
    .from('story_polls')
    .insert({ story_id: storyId, question, options });
  if (error) throw new Error(error.message);
}

export async function fetchStoryPoll(storyId: string): Promise<StoryPoll | null> {
  const { data } = await stickerDb
    .from('story_polls')
    .select('story_id, question, options')
    .eq('story_id', storyId)
    .maybeSingle();
  if (!data) return null;
  const row = data as { story_id: string; question: string; options: string[] };
  return { story_id: row.story_id, question: row.question, options: row.options ?? [] };
}

export async function fetchStoryPollVotes(storyId: string): Promise<StoryPollVote[]> {
  const { data } = await stickerDb
    .from('story_poll_votes')
    .select('story_id, user_id, option_index')
    .eq('story_id', storyId);
  return (data as StoryPollVote[] | null) ?? [];
}

export async function voteStoryPoll(storyId: string, optionIndex: number): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) throw new Error('You need to be signed in to vote.');
  const { error } = await stickerDb
    .from('story_poll_votes')
    .upsert(
      { story_id: storyId, user_id: userId, option_index: optionIndex },
      { onConflict: 'story_id,user_id' },
    );
  if (error) throw new Error(error.message);
}

export async function createStoryQuestion(storyId: string, prompt: string): Promise<void> {
  const { error } = await stickerDb.from('story_questions').insert({ story_id: storyId, prompt });
  if (error) throw new Error(error.message);
}

export async function fetchStoryQuestion(storyId: string): Promise<StoryQuestion | null> {
  const { data } = await stickerDb
    .from('story_questions')
    .select('story_id, prompt')
    .eq('story_id', storyId)
    .maybeSingle();
  if (!data) return null;
  return data as StoryQuestion;
}

export async function fetchStoryAnswers(storyId: string): Promise<StoryAnswer[]> {
  const { data } = await stickerDb
    .from('story_answers')
    .select('story_id, user_id, answer, created_at')
    .eq('story_id', storyId)
    .order('created_at', { ascending: true });
  return (data as StoryAnswer[] | null) ?? [];
}

export async function answerStoryQuestion(storyId: string, answer: string): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) throw new Error('You need to be signed in to answer.');
  const { error } = await stickerDb
    .from('story_answers')
    .upsert(
      { story_id: storyId, user_id: userId, answer },
      { onConflict: 'story_id,user_id' },
    );
  if (error) throw new Error(error.message);
}

export interface GroupInvite {
  id: string;
  conversation_id: string;
  token: string;
  expires_at: string | null;
  revoked_at: string | null;
  max_uses: number | null;
  uses: number;
  created_at: string;
}

export async function createGroupInvite(
  conversationId: string,
  expiresHours: number | null,
  maxUses: number | null,
): Promise<GroupInvite> {
  const { data, error } = await rpcUntyped('create_group_invite', {
    p_conversation_id: conversationId,
    p_expires_hours: expiresHours,
    p_max_uses: maxUses,
  });
  if (error) throw new Error(error.message);
  return data as GroupInvite;
}

export async function fetchGroupInvites(conversationId: string): Promise<GroupInvite[]> {
  const { data, error } = await rpcUntyped('list_group_invites', {
    p_conversation_id: conversationId,
  });
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? (data as GroupInvite[]) : [];
}

export async function revokeGroupInvite(inviteId: string): Promise<void> {
  const { error } = await rpcUntyped('revoke_group_invite', { p_invite_id: inviteId });
  if (error) throw new Error(error.message);
}

export async function joinGroupByInvite(token: string): Promise<string> {
  const { data, error } = await rpcUntyped('join_group_by_invite', { p_token: token });
  if (error) throw new Error(error.message);
  return data as string;
}


/* ------------------------------------------------------------ linked devices */

interface UntypedResult {
  data: unknown;
  error: { message: string } | null;
}

interface UntypedBuilder extends PromiseLike<UntypedResult> {
  eq: (col: string, val: string) => UntypedBuilder;
  neq: (col: string, val: string) => UntypedBuilder;
  is: (col: string, val: null) => UntypedBuilder;
  order: (col: string, opts: { ascending: boolean }) => UntypedBuilder;
  limit: (n: number) => UntypedBuilder;
}

interface UntypedClient {
  from: (table: string) => {
    select: (cols: string) => UntypedBuilder;
    update: (values: Record<string, unknown>) => UntypedBuilder;
  };
}

const sessionsClient = supabase as unknown as UntypedClient;

export interface LinkedDevice {
  id: string;
  device_label: string | null;
  user_agent: string | null;
  created_at: string;
  last_active_at: string;
  revoked_at: string | null;
}

export async function fetchLinkedDevices(): Promise<LinkedDevice[]> {
  const { data, error } = await sessionsClient
    .from('user_sessions')
    .select('id,device_label,user_agent,created_at,last_active_at,revoked_at')
    .order('last_active_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? (data as LinkedDevice[]) : [];
}

export async function renameLinkedDevice(id: string, label: string): Promise<void> {
  const { error } = await sessionsClient
    .from('user_sessions')
    .update({ device_label: label })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function revokeLinkedDevice(id: string): Promise<void> {
  const { error } = await sessionsClient
    .from('user_sessions')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function revokeOtherDevices(currentId: string | null): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  const me = auth.user?.id;
  if (!me) throw new Error('You are not signed in.');
  let query = sessionsClient
    .from('user_sessions')
    .update({ revoked_at: new Date().toISOString() })
    .eq('user_id', me)
    .is('revoked_at', null);
  if (currentId) query = query.neq('id', currentId);
  const { error } = await query;
  if (error) throw new Error(error.message);
}


/* ------------------------------------------------------------ group settings */

export async function updateConversationTitle(id: string, title: string): Promise<void> {
  const { error } = await supabase.from('conversations').update({ title }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function setMemberRole(
  conversationId: string,
  userId: string,
  role: 'admin' | 'member',
): Promise<void> {
  const { error } = await sessionsClient
    .from('conversation_members')
    .update({ role })
    .eq('conversation_id', conversationId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export type GroupPermission = 'everyone' | 'admins';

export interface GroupPermissions {
  who_can_send: GroupPermission;
  who_can_add_members: GroupPermission;
  who_can_start_calls: GroupPermission;
  who_can_pin: GroupPermission;
}

const PERMISSION_COLUMNS =
  'who_can_send, who_can_add_members, who_can_start_calls, who_can_pin' as const;

export async function fetchGroupPermissions(conversationId: string): Promise<GroupPermissions> {
  const { data, error } = await supabase
    .from('conversations')
    .select(PERMISSION_COLUMNS)
    .eq('id', conversationId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return {
    who_can_send: data?.who_can_send ?? 'everyone',
    who_can_add_members: data?.who_can_add_members ?? 'everyone',
    who_can_start_calls: data?.who_can_start_calls ?? 'everyone',
    who_can_pin: data?.who_can_pin ?? 'everyone',
  };
}

/**
 * Writes the permission columns. The database trigger rejects this for anyone
 * who is not the owner or an admin, so a failure here is a real refusal and is
 * surfaced to the caller rather than swallowed.
 */
export async function updateGroupPermissions(
  conversationId: string,
  patch: Partial<GroupPermissions>,
): Promise<void> {
  const { data, error } = await supabase
    .from('conversations')
    .update(patch)
    .eq('id', conversationId)
    .select('id');
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) {
    throw new Error('Only the group owner or an admin can change these settings.');
  }
}

export async function removeMember(conversationId: string, userId: string): Promise<void> {
  // `.select()` makes PostgREST return the deleted rows. Without it a delete
  // blocked by RLS returns success with zero rows and the UI reports a removal
  // that never happened.
  const { data, error } = await supabase
    .from('conversation_members')
    .delete()
    .eq('conversation_id', conversationId)
    .eq('user_id', userId)
    .select('user_id');
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) {
    throw new Error('You do not have permission to remove this member.');
  }
}


export async function transferOwnership(
  conversationId: string,
  newOwnerId: string,
  currentOwnerId: string,
): Promise<void> {
  const promote = await sessionsClient
    .from('conversation_members')
    .update({ role: 'owner' })
    .eq('conversation_id', conversationId)
    .eq('user_id', newOwnerId);
  if (promote.error) throw new Error(promote.error.message);
  const demote = await sessionsClient
    .from('conversation_members')
    .update({ role: 'admin' })
    .eq('conversation_id', conversationId)
    .eq('user_id', currentOwnerId);
  if (demote.error) throw new Error(demote.error.message);
}


export async function deleteCalls(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabase.from('calls').delete().in('id', ids);
  if (error) throw new Error(error.message);
}

export async function clearAllCalls(): Promise<void> {
  const { error } = await supabase
    .from('calls')
    .delete()
    .neq('id', '00000000-0000-0000-0000-000000000000');
  if (error) throw new Error(error.message);
}


export async function updateConversationAvatar(id: string, url: string | null): Promise<void> {
  const { error } = await supabase.from('conversations').update({ avatar_url: url }).eq('id', id);
  if (error) throw new Error(error.message);
}

/* ------------------------------------------------------------------ */
/* Direct peer-to-peer file transfers (files above the 25 MB limit)    */
/* ------------------------------------------------------------------ */

export type FileTransferStatus =
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'transferring'
  | 'paused'
  | 'completed'
  | 'cancelled'
  | 'failed';

export interface FileTransfer {
  id: string;
  conversation_id: string;
  sender_id: string;
  recipient_id: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  sha256: string | null;
  status: FileTransferStatus;
  bytes_transferred: number;
  relay_used: boolean;
  error: string | null;
  message_id: string | null;
  created_at: string;
  completed_at: string | null;
}

export async function createFileTransfer(input: {
  conversationId: string;
  senderId: string;
  recipientId: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  messageId?: string | null;
}): Promise<string> {
  const { data, error } = await db
    .from('file_transfers')
    .insert({
      conversation_id: input.conversationId,
      sender_id: input.senderId,
      recipient_id: input.recipientId,
      file_name: input.fileName,
      file_size: input.fileSize,
      mime_type: input.mimeType,
      message_id: input.messageId ?? null,
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  return (data as { id: string }).id;
}

export async function fetchFileTransfer(id: string): Promise<FileTransfer | null> {
  const { data } = await db.from('file_transfers').select('*').eq('id', id).maybeSingle();
  return (data as FileTransfer | null) ?? null;
}

export async function fetchIncomingTransfers(userId: string): Promise<FileTransfer[]> {
  const { data } = await db
    .from('file_transfers')
    .select('*')
    .eq('recipient_id', userId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false });
  return (data as FileTransfer[] | null) ?? [];
}

export async function updateFileTransfer(
  id: string,
  patch: Partial<Pick<FileTransfer, 'status' | 'bytes_transferred' | 'sha256' | 'relay_used' | 'error'>>,
): Promise<void> {
  const { error } = await db.from('file_transfers').update(patch).eq('id', id);
  if (error) throw new Error(error.message);
}

/** Live status for one transfer, so the sender sees accept/decline without polling. */
export function subscribeFileTransfer(
  id: string,
  onChange: (row: FileTransfer) => void,
): () => void {
  const channel = db
    .channel(`file-transfer-row:${id}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'file_transfers', filter: `id=eq.${id}` },
      (payload) => onChange(payload.new as FileTransfer),
    )
    .subscribe();

  return () => {
    void db.removeChannel(channel);
  };
}

/**
 * Resolve the other participant of a 1:1 conversation.
 *
 * Deliberately says nothing about whether they are online. `profiles.last_seen_at`
 * is only written when a push subscription is saved, so it is not a presence
 * signal — reading it here is what made the transfer gate disagree with the
 * chat header. Callers must ask `lib/presence`, which is the same channel the
 * header reads.
 */
export async function fetchDirectPeer(
  conversationId: string,
  userId: string,
): Promise<{ peerId: string | null }> {
  const { data: members } = await db
    .from('conversation_members')
    .select('user_id')
    .eq('conversation_id', conversationId);

  const peerId = ((members as { user_id: string }[] | null) ?? [])
    .map((row) => row.user_id)
    .find((id) => id !== userId) ?? null;

  return { peerId };
}

/* ------------------------------------------------------------------ */
/* Pinned messages, pinned chats and timed mute                        */
/* ------------------------------------------------------------------ */

export const MAX_PINNED_MESSAGES = 3;
export const MAX_PINNED_CHATS = 3;

export interface PinnedMessage {
  id: string;
  message_id: string;
  pinned_by: string;
  created_at: string;
}

export async function fetchPinnedMessages(conversationId: string): Promise<PinnedMessage[]> {
  const { data } = await db
    .from('message_pins')
    .select('id, message_id, pinned_by, created_at')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false });
  return (data as PinnedMessage[] | null) ?? [];
}

export async function pinMessage(
  conversationId: string,
  messageId: string,
  userId: string,
): Promise<void> {
  const { error } = await db.from('message_pins').insert({
    conversation_id: conversationId,
    message_id: messageId,
    pinned_by: userId,
  });
  if (error) {
    if (error.code === '23505') throw new Error('That message is already pinned.');
    if (error.code === '23514') throw new Error('You can pin at most 3 messages.');
    throw new Error(error.message);
  }
}

export async function unpinMessage(conversationId: string, messageId: string): Promise<void> {
  const { error } = await db
    .from('message_pins')
    .delete()
    .eq('conversation_id', conversationId)
    .eq('message_id', messageId);
  if (error) throw new Error(error.message);
}

export async function fetchPinnedConversations(userId: string): Promise<string[]> {
  const { data } = await db
    .from('conversation_pins')
    .select('conversation_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  return ((data as { conversation_id: string }[] | null) ?? []).map((row) => row.conversation_id);
}

export async function pinConversation(userId: string, conversationId: string): Promise<void> {
  const { error } = await db
    .from('conversation_pins')
    .insert({ user_id: userId, conversation_id: conversationId });
  if (error) {
    if (error.code === '23505') throw new Error('That chat is already pinned.');
    if (error.code === '23514') throw new Error('You can pin at most 3 chats.');
    throw new Error(error.message);
  }
}

export async function unpinConversation(userId: string, conversationId: string): Promise<void> {
  const { error } = await db
    .from('conversation_pins')
    .delete()
    .eq('user_id', userId)
    .eq('conversation_id', conversationId);
  if (error) throw new Error(error.message);
}

/** `until` is an ISO timestamp, or null to unmute. */
export async function setConversationMute(
  conversationId: string,
  userId: string,
  until: string | null,
): Promise<void> {
  const { error } = await db
    .from('conversation_members')
    .update({ muted_until: until })
    .eq('conversation_id', conversationId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
  setNativeMute(conversationId, until);
}

export async function fetchConversationMute(
  conversationId: string,
  userId: string,
): Promise<string | null> {
  const { data } = await db
    .from('conversation_members')
    .select('muted_until')
    .eq('conversation_id', conversationId)
    .eq('user_id', userId)
    .maybeSingle();
  return (data as { muted_until: string | null } | null)?.muted_until ?? null;
}
