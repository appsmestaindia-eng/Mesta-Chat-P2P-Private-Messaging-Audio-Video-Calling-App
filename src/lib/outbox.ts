import type { Json } from '@/types/database.types';

/**
 * Durable outgoing-message queue.
 *
 * Messages are stored here only after they have been encrypted, so a flush never
 * needs the conversation key and can run from any tab. Each entry carries the
 * client-generated message UUID, which is also used as the primary key on insert —
 * that is what makes a retry idempotent instead of a duplicate.
 */

const DB_NAME = 'mesta-outbox';
const DB_VERSION = 1;
const STORE = 'pending';

export interface OutboxItem {
  /** Client-generated UUID. Doubles as the messages.id idempotency key. */
  id: string;
  temp_id: string;
  conversation_id: string;
  ciphertext: string;
  iv: string;
  msg_type: string;
  media_path: string | null;
  media_meta: Json | null;
  reply_to_id: string | null;
  preview_text?: string | null;
  /** Who wrote it. Missing on messages queued by an older version. */
  account_id?: string;
  created_at: string;
  attempts: number;
  next_attempt_at: number;
}

export interface OutboxSentEvent {
  tempId: string;
  row: Record<string, unknown>;
}

type SentListener = (event: OutboxSentEvent) => void;
const sentListeners = new Set<SentListener>();

export function onOutboxSent(listener: SentListener): () => void {
  sentListeners.add(listener);
  return () => sentListeners.delete(listener);
}

function emitSent(event: OutboxSentEvent): void {
  for (const listener of sentListeners) listener(event);
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Outbox unavailable.'));
  });
  return dbPromise;
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = run(tx.objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Outbox write failed.'));
  });
}

/** Exponential backoff with jitter: 0.5s, 1s, 2s, 4s … capped at 30s. */
export function backoffDelay(attempts: number): number {
  const base = Math.min(30_000, 500 * 2 ** attempts);
  return Math.round(base * (0.75 + Math.random() * 0.5));
}

export async function enqueue(item: Omit<OutboxItem, 'attempts' | 'next_attempt_at'>): Promise<void> {
  await withStore('readwrite', (store) =>
    store.put({ ...item, attempts: 0, next_attempt_at: 0 }) as IDBRequest<IDBValidKey>,
  );
}

export async function listPending(): Promise<OutboxItem[]> {
  const all = await withStore<OutboxItem[]>('readonly', (store) => store.getAll());
  return all.sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function removePending(id: string): Promise<void> {
  await withStore('readwrite', (store) => store.delete(id) as IDBRequest<undefined>);
}

async function recordFailure(item: OutboxItem): Promise<void> {
  const attempts = item.attempts + 1;
  await withStore('readwrite', (store) =>
    store.put({ ...item, attempts, next_attempt_at: Date.now() + backoffDelay(attempts) }) as IDBRequest<
      IDBValidKey
    >,
  );
}

export async function pendingCount(): Promise<number> {
  return withStore<number>('readonly', (store) => store.count());
}

type Sender = (item: OutboxItem) => Promise<Record<string, unknown>>;

let flushing = false;

/**
 * Drains the queue in send order. Stops at the first failure so messages keep
 * their original sequence instead of arriving out of order.
 */
export async function flushOutbox(send: Sender, accountId?: string): Promise<void> {
  if (flushing) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  flushing = true;
  try {
    const items = await listPending();
    const now = Date.now();
    for (const item of items) {
      if (item.next_attempt_at > now) continue;
      // Another account on this phone must not send someone else's message.
      if (accountId && item.account_id && item.account_id !== accountId) continue;
      try {
        const row = await send(item);
        await removePending(item.id);
        emitSent({ tempId: item.temp_id, row });
      } catch {
        await recordFailure(item);
        break;
      }
    }
  } finally {
    flushing = false;
  }
}
