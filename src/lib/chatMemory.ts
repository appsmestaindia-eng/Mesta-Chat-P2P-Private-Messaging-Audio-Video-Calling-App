import type {
  Conversation,
  ConversationSummary,
  Message,
  MessageReaction,
  MessageReceipt,
} from '@/types/types';
import type { MemberRow } from '@/services/api';

/**
 * What the chat list and recently opened chats last showed, kept in memory only.
 *
 * Going back to a screen used to start from nothing: a skeleton, then a request,
 * and an error page if that request failed. With this the screen is drawn at
 * once from what it showed before and then refreshed. It holds decrypted text,
 * so it is never written to disk and is wiped on sign-out.
 */

export interface RoomSnapshot {
  messages: Message[];
  texts: Record<string, string>;
  conversation: Conversation;
  members: MemberRow[];
  receipts: MessageReceipt[];
  reactions: MessageReaction[];
  hasMore: boolean;
}

export interface ListSnapshot {
  rows: ConversationSummary[];
  previews: Record<string, string>;
  pinned: string[];
}

const MAX_ROOMS = 15;
const rooms = new Map<string, RoomSnapshot>();
let list: (ListSnapshot & { accountId: string }) | null = null;

export function readRoom(accountId: string | undefined, conversationId: string): RoomSnapshot | null {
  return accountId ? (rooms.get(`${accountId}:${conversationId}`) ?? null) : null;
}

export function writeRoom(accountId: string, conversationId: string, room: RoomSnapshot): void {
  const key = `${accountId}:${conversationId}`;
  rooms.delete(key);
  rooms.set(key, room);
  if (rooms.size > MAX_ROOMS) rooms.delete(rooms.keys().next().value as string);
}

export function readList(accountId: string | undefined): ListSnapshot | null {
  return list && list.accountId === accountId ? list : null;
}

export function writeList(accountId: string, next: ListSnapshot): void {
  list = { ...next, accountId };
}

export function clearChatMemory(): void {
  rooms.clear();
  list = null;
}

function activity(row: ConversationSummary): number {
  return Math.max(Date.parse(row.last_message_at) || 0, Date.parse(row.last_created_at ?? '') || 0);
}

/** Pinned chats first, then the chat with the newest message. */
export function sortConversations(rows: ConversationSummary[], pinned: string[]): ConversationSummary[] {
  return [...rows].sort(
    (a, b) =>
      Number(pinned.includes(b.id)) - Number(pinned.includes(a.id)) || activity(b) - activity(a),
  );
}

/** Applies one new message to a list row, before the server is asked. */
export function applyMessage(
  rows: ConversationSummary[],
  message: Message,
  myId: string,
): ConversationSummary[] {
  return rows.map((row) => {
    if (row.id !== message.conversation_id) return row;
    // The same message can arrive more than once, or after a newer one.
    if (Date.parse(message.created_at) <= activity(row)) return row;
    return {
      ...row,
      last_message_at: message.created_at,
      last_created_at: message.created_at,
      last_ciphertext: message.ciphertext,
      last_iv: message.iv,
      last_type: message.msg_type,
      last_sender: message.sender_id,
      unread_count: message.sender_id === myId ? row.unread_count : row.unread_count + 1,
    };
  });
}

/** Called by an open chat, so the list is already right when the user goes back. */
export function noteMessage(accountId: string, message: Message, text?: string): void {
  if (!list || list.accountId !== accountId) return;
  const rows = applyMessage(list.rows, message, accountId).map((row) =>
    row.id === message.conversation_id ? { ...row, unread_count: 0 } : row,
  );
  const previews =
    text === undefined ? list.previews : { ...list.previews, [message.conversation_id]: text };
  list = { ...list, rows, previews };
}

/* ---------------------------------------------------------- message merging */

const TEMP = 'temp-';
const isTemp = (id: string) => id.startsWith(TEMP);

/** A sent message keeps the id its temporary bubble had, so React keeps the bubble. */
export function stableId(id: string): string {
  return isTemp(id) ? id.slice(TEMP.length) : id;
}

/** Adds or updates rows. A stored row takes the place of its temporary bubble. */
export function mergeMessages(prev: Message[], rows: Message[]): Message[] {
  if (!rows.length) return prev;
  const incoming = new Map(rows.map((row) => [row.id, row]));
  const next: Message[] = [];
  const placed = new Set<string>();
  for (const item of prev) {
    const id = stableId(item.id);
    if (placed.has(id)) continue;
    placed.add(id);
    next.push(incoming.get(id) ?? incoming.get(item.id) ?? item);
  }
  const fresh = rows.filter((row) => !placed.has(stableId(row.id)));
  if (!fresh.length) return next;
  return [...next, ...fresh].sort(
    (a, b) =>
      // The phone's clock can be wrong, so unsent bubbles always stay last.
      Number(isTemp(a.id)) - Number(isTemp(b.id)) ||
      Date.parse(a.created_at) - Date.parse(b.created_at) ||
      a.created_at.localeCompare(b.created_at),
  );
}

/**
 * Adds rows the screen does not have yet and leaves the others alone. The chat
 * list saves new messages on the phone in the background, so a chat shown from
 * memory can lack messages that the server is no longer asked for.
 */
export function addMissing(prev: Message[], rows: Message[]): Message[] {
  const have = new Set(prev.map((item) => stableId(item.id)));
  return mergeMessages(prev, rows.filter((row) => !have.has(stableId(row.id))));
}

/** Moves the known text of a temporary bubble to the stored row. */
export function adoptTexts(
  texts: Record<string, string>,
  rows: Message[],
): Record<string, string> {
  let next = texts;
  for (const row of rows) {
    const known = texts[TEMP + row.id];
    if (known === undefined || texts[row.id] !== undefined) continue;
    if (next === texts) next = { ...texts };
    next[row.id] = known;
  }
  return next;
}
