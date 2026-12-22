import { supabase } from '@/db/supabase';

interface UntypedQuery extends PromiseLike<{ data: unknown; error: { message: string } | null }> {
  select: (cols: string) => UntypedQuery;
  eq: (col: string, val: string) => UntypedQuery;
  lt: (col: string, val: string) => UntypedQuery;
  or: (filter: string) => UntypedQuery;
  upsert: (rows: unknown[], opts?: { onConflict: string }) => UntypedQuery;
  delete: () => UntypedQuery;
}

const db = supabase as unknown as { from: (table: string) => UntypedQuery };


/* --------------------------------------------------------------- clear chat */

/**
 * Hides every message in a conversation for one user only.
 * Rows are written to `message_deletions`, which the chat query already filters on,
 * so the other participants keep their copy.
 */
export async function clearChatForMe(conversationId: string, userId: string): Promise<number> {
  const { data, error } = await db
    .from('messages')
    .select('id')
    .eq('conversation_id', conversationId);

  if (error) throw new Error(error.message);

  const ids = ((data ?? []) as { id: string }[]).map((row) => row.id);
  if (ids.length === 0) return 0;

  const rows = ids.map((messageId) => ({ message_id: messageId, user_id: userId }));
  const { error: insertError } = await db
    .from('message_deletions')
    .upsert(rows, { onConflict: 'message_id,user_id' });

  if (insertError) throw new Error(insertError.message);
  return ids.length;
}

/* --------------------------------------------------------- clear call history */

export async function clearCallHistory(userId: string): Promise<void> {
  const { error } = await db
    .from('calls')
    .delete()
    .or(`caller_id.eq.${userId},callee_id.eq.${userId}`);

  if (error) throw new Error(error.message);
}

/* ------------------------------------------------------- auto-erase schedule */

export type RetentionDays = 0 | 1 | 7 | 30 | 90;

const RETENTION_KEY = 'mesta:retention';

export function getRetention(conversationId: string): RetentionDays {
  try {
    const raw = localStorage.getItem(`${RETENTION_KEY}:${conversationId}`);
    const parsed = Number(raw);
    return ([0, 1, 7, 30, 90] as RetentionDays[]).includes(parsed as RetentionDays)
      ? (parsed as RetentionDays)
      : 0;
  } catch {
    return 0;
  }
}

export function setRetention(conversationId: string, days: RetentionDays): void {
  try {
    localStorage.setItem(`${RETENTION_KEY}:${conversationId}`, String(days));
  } catch {
    /* storage unavailable */
  }
}

/**
 * Applies the conversation's retention window by hiding messages older than the
 * configured number of days for the current user.
 */
export async function applyRetention(
  conversationId: string,
  userId: string,
): Promise<number> {
  const days = getRetention(conversationId);
  if (days === 0) return 0;

  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await db
    .from('messages')
    .select('id')
    .eq('conversation_id', conversationId)
    .lt('created_at', cutoff);

  if (error) throw new Error(error.message);

  const ids = ((data ?? []) as { id: string }[]).map((row) => row.id);
  if (ids.length === 0) return 0;

  const rows = ids.map((messageId) => ({ message_id: messageId, user_id: userId }));
  const { error: insertError } = await db
    .from('message_deletions')
    .upsert(rows, { onConflict: 'message_id,user_id' });

  if (insertError) throw new Error(insertError.message);
  return ids.length;
}

/* ------------------------------------------------------- scheduled messages */

export interface ScheduledMessage {
  id: string;
  conversationId: string;
  body: string;
  sendAt: string;
}

const SCHEDULE_KEY = 'mesta:scheduled';

export function listScheduled(): ScheduledMessage[] {
  try {
    const raw = localStorage.getItem(SCHEDULE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ScheduledMessage[]) : [];
  } catch {
    return [];
  }
}

function writeScheduled(items: ScheduledMessage[]): void {
  try {
    localStorage.setItem(SCHEDULE_KEY, JSON.stringify(items));
  } catch {
    /* storage unavailable */
  }
}

export function scheduleMessage(
  conversationId: string,
  body: string,
  sendAt: Date,
): ScheduledMessage {
  const item: ScheduledMessage = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    conversationId,
    body,
    sendAt: sendAt.toISOString(),
  };
  writeScheduled([...listScheduled(), item]);
  return item;
}

export function cancelScheduled(id: string): void {
  writeScheduled(listScheduled().filter((item) => item.id !== id));
}

export function dueScheduled(now = Date.now()): ScheduledMessage[] {
  return listScheduled().filter((item) => new Date(item.sendAt).getTime() <= now);
}
