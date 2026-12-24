import { supabase } from '@/db/supabase';
import { decryptMessage, encryptMessage } from '@/lib/e2ee';
import { fetchPeekMedia, uploadPeekMedia } from '@/services/storage';
import type { Json } from '@/types/database.types';
import type { MediaMeta, Message, MessageType } from '@/types/types';

/**
 * The label that stands in for the content on the message row. It is encrypted
 * with the conversation key like any other body, so the thread, the conversation
 * list and push notifications can render something without ever holding the
 * View Once content itself.
 */
export const PEEK_LABEL = 'View Once';

export const PEEK_TYPES: MessageType[] = ['text', 'voice', 'image', 'video', 'document'];

/** How long an unread View Once message survives before it self-destructs. */
export interface ViewOnceExpiryOption {
  seconds: number | null;
  label: string;
}

export const VIEW_ONCE_EXPIRY_OPTIONS: ViewOnceExpiryOption[] = [
  { seconds: null, label: 'No timer' },
  { seconds: 60 * 60, label: '1 hour' },
  { seconds: 24 * 60 * 60, label: '24 hours' },
  { seconds: 7 * 24 * 60 * 60, label: '7 days' },
];

export interface PeekSendInput {
  conversationId: string;
  userId: string;
  msgType: MessageType;
  text?: string;
  file?: File | null;
  mediaMeta?: MediaMeta;
  replyToId?: string | null;
  /** Self-destruct timer for an unread message. Null means it never expires. */
  expiresInSeconds?: number | null;
}

/** Creates the thread row and the sealed payload together, server-side. */
export async function sendPeek(input: PeekSendInput): Promise<Message> {
  const {
    conversationId,
    userId,
    msgType,
    text = '',
    file = null,
    mediaMeta = {},
    replyToId = null,
    expiresInSeconds = null,
  } = input;

  const payload = await encryptMessage(conversationId, text);
  const label = await encryptMessage(conversationId, PEEK_LABEL);

  let mediaPath: string | null = null;
  let sealedMeta: MediaMeta = {};
  if (file) {
    const uploaded = await uploadPeekMedia(conversationId, userId, file, mediaMeta);
    mediaPath = uploaded.path;
    sealedMeta = uploaded.meta;
  }

  // Only what the card needs to describe the item. The file IV stays inside the
  // sealed payload, so the message row cannot be used to decrypt anything.
  const displayMeta: MediaMeta = {
    name: sealedMeta.name,
    size: sealedMeta.size,
    mime: sealedMeta.mime,
    duration: sealedMeta.duration,
    width: sealedMeta.width,
    height: sealedMeta.height,
  };

  const expiresAt =
    expiresInSeconds && expiresInSeconds > 0
      ? new Date(Date.now() + expiresInSeconds * 1000).toISOString()
      : undefined;

  const { data, error } = await supabase.rpc('peek_send', {
    p_conversation_id: conversationId,
    p_msg_type: msgType,
    p_label_ciphertext: label.ciphertext,
    p_label_iv: label.iv,
    p_ciphertext: payload.ciphertext,
    p_iv: payload.iv,
    p_media_path: mediaPath ?? undefined,
    p_media_meta: sealedMeta as unknown as Json,
    p_display_meta: displayMeta as unknown as Json,
    p_reply_to_id: replyToId ?? undefined,
    p_preview_text: PEEK_LABEL,
    p_expires_at: expiresAt,
  });

  if (error) throw new Error(error.message);
  if (!data) throw new Error('The View Once message could not be stored.');
  return data as unknown as Message;
}

export interface PeekContent {
  text: string;
  /** Object URL for the decrypted file, or null for a text-only message. */
  url: string | null;
  meta: MediaMeta | null;
  blob: Blob | null;
}

async function readFunctionError(error: unknown): Promise<string> {
  const context = (error as { context?: Response }).context;
  if (context && typeof context.json === 'function') {
    try {
      const body = (await context.clone().json()) as { error?: unknown };
      if (typeof body?.error === 'string' && body.error) return body.error;
    } catch {
      // The body was not JSON; fall back to the transport message.
    }
  }
  return error instanceof Error ? error.message : 'The View Once message could not be opened.';
}

/**
 * Claims the message and returns its content. The claim is committed by the
 * server before any bytes come back, so a second call — from this device or
 * another — is rejected no matter what the UI does.
 */
export async function openPeek(messageId: string, conversationId: string): Promise<PeekContent> {
  const { data, error } = await supabase.functions.invoke('peek-open', {
    body: { message_id: messageId },
  });
  if (error) throw new Error(await readFunctionError(error));

  const payload = data as {
    ciphertext?: string;
    iv?: string;
    media_url?: string | null;
    media_meta?: MediaMeta | null;
  } | null;
  if (!payload?.ciphertext || !payload.iv) throw new Error('The View Once message came back empty.');

  const text = await decryptMessage(conversationId, payload.ciphertext, payload.iv);
  const meta = payload.media_meta ?? null;

  let blob: Blob | null = null;
  let url: string | null = null;
  if (payload.media_url) {
    blob = await fetchPeekMedia(conversationId, payload.media_url, meta?.iv ?? '', meta?.mime);
    url = URL.createObjectURL(blob);
  }

  return { text, url, meta, blob };
}

/** Sender-only, and only while nobody has opened it. */
export async function revokePeek(messageId: string): Promise<void> {
  const { error } = await supabase.rpc('peek_revoke', { p_message_id: messageId });
  if (error) throw new Error(error.message);
}

export interface PeekStatusRow {
  user_id: string;
  viewed_at: string | null;
}

/** One row per recipient. In a group each member is tracked separately. */
export async function fetchPeekStatus(messageId: string): Promise<PeekStatusRow[]> {
  const { data, error } = await supabase.rpc('peek_status', { p_message_id: messageId });
  if (error) throw new Error(error.message);
  return (data ?? []) as PeekStatusRow[];
}

/** Whether this account has already spent its one view. */
export async function hasViewedPeek(messageId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('peek_views')
    .select('message_id')
    .eq('message_id', messageId)
    .maybeSingle();
  if (error) return false;
  return Boolean(data);
}

export function peekTypeLabel(msgType: MessageType): string {
  if (msgType === 'voice') return 'Voice message';
  if (msgType === 'image') return 'Photo';
  if (msgType === 'video') return 'Video';
  if (msgType === 'document') return 'File';
  return 'Text';
}

/** True once the self-destruct deadline has passed. */
export function isViewOnceExpired(expiresAt: string | null | undefined, now = Date.now()): boolean {
  if (!expiresAt) return false;
  const deadline = new Date(expiresAt).getTime();
  return Number.isFinite(deadline) && deadline <= now;
}

/** Remaining time before an unread message self-destructs, or null without a timer. */
export function viewOnceExpiryLabel(
  expiresAt: string | null | undefined,
  now = Date.now(),
): string | null {
  if (!expiresAt) return null;
  const deadline = new Date(expiresAt).getTime();
  if (!Number.isFinite(deadline)) return null;
  const remaining = deadline - now;
  if (remaining <= 0) return 'Expired';
  const minutes = Math.ceil(remaining / 60000);
  if (minutes < 60) return `Expires in ${minutes}m`;
  const hours = Math.ceil(minutes / 60);
  if (hours < 24) return `Expires in ${hours}h`;
  return `Expires in ${Math.ceil(hours / 24)}d`;
}

let lastPurgeAt = 0;
const PURGE_INTERVAL_MS = 5 * 60 * 1000;

/**
 * Destroys View Once messages whose timer ran out before anyone opened them.
 * Throttled per session and never awaited by the thread, so a slow sweep cannot
 * hold up the chat.
 */
export async function purgeExpiredPeeks(): Promise<void> {
  const now = Date.now();
  if (now - lastPurgeAt < PURGE_INTERVAL_MS) return;
  lastPurgeAt = now;
  try {
    await supabase.functions.invoke('peek-purge', { body: {} });
  } catch {
    // A failed sweep must never surface in the chat.
  }
}
