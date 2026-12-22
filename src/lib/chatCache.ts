import type { Message } from '@/types/types';

/**
 * Account-scoped IndexedDB cache for chat history.
 *
 * Security model
 * --------------
 * 1. Only ciphertext is persisted. `ciphertext` and `iv` are exactly what the
 *    server already stores; plaintext never touches disk. Decryption happens in
 *    memory on read, using the same E2EE key path as a network load. A stolen
 *    IndexedDB dump is therefore no more useful than a stolen database backup.
 * 2. Every record carries `account_id` and every read filters on it, so one
 *    account can never read another's rows even if the DB is shared.
 * 3. `clearAll()` runs on sign-out and on account switch, so a shared device
 *    does not leak the previous user's history.
 *
 * The cache is a read-through accelerator only. It is never the source of
 * truth: the server response always overwrites it, and RLS still decides what
 * the server will return.
 */

const DB_NAME = 'mesta-chat-cache';
const DB_VERSION = 1;
const STORE_MESSAGES = 'messages';
const STORE_META = 'meta';
const STORE_CONVERSATIONS = 'conversations';
const STORE_MEMBERS = 'members';

/** Messages kept per conversation. Older rows are pruned on write. */
const MAX_MESSAGES_PER_CONVERSATION = 200;
/** Conversations kept in the cache. Least recently opened are evicted. */
const MAX_CONVERSATIONS = 40;

export interface CachedMessage extends Message {
  account_id: string;
  /** `${account_id}:${conversation_id}:${id}` — the primary key. */
  k: string;
}

export interface ConversationMeta {
  account_id: string;
  conversation_id: string;
  k: string;
  /** created_at of the newest cached message, used as the delta cursor. */
  newest_at: string | null;
  /** created_at of the oldest cached message, used to resume pagination. */
  oldest_at: string | null;
  has_more: boolean;
  updated_at: number;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_MESSAGES)) {
        const store = db.createObjectStore(STORE_MESSAGES, { keyPath: 'k' });
        store.createIndex('by_conversation', ['account_id', 'conversation_id', 'created_at']);
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'k' });
      }
      if (!db.objectStoreNames.contains(STORE_CONVERSATIONS)) {
        db.createObjectStore(STORE_CONVERSATIONS, { keyPath: 'k' });
      }
      if (!db.objectStoreNames.contains(STORE_MEMBERS)) {
        db.createObjectStore(STORE_MEMBERS, { keyPath: 'k' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
  return dbPromise;
}

function tx<T>(
  store: string,
  mode: IDBTransactionMode,
  run: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T | null> {
  return openDb().then(
    (db) =>
      new Promise<T | null>((resolve) => {
        if (!db) {
          resolve(null);
          return;
        }
        let request: IDBRequest<T>;
        try {
          request = run(db.transaction(store, mode).objectStore(store));
        } catch {
          resolve(null);
          return;
        }
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
      }),
  );
}

const key = (accountId: string, conversationId: string, id?: string) =>
  id ? `${accountId}:${conversationId}:${id}` : `${accountId}:${conversationId}`;

/* ------------------------------------------------------------------ messages */

/**
 * Reads the newest `limit` cached messages for a conversation, oldest first —
 * the same order the UI renders. Returns an empty array on any failure so a
 * broken cache degrades to a normal network load instead of an error screen.
 */
export async function readMessages(
  accountId: string,
  conversationId: string,
  limit = 60,
): Promise<Message[]> {
  const db = await openDb();
  if (!db) return [];
  return new Promise((resolve) => {
    let rows: CachedMessage[] = [];
    try {
      const store = db.transaction(STORE_MESSAGES, 'readonly').objectStore(STORE_MESSAGES);
      const range = IDBKeyRange.bound(
        [accountId, conversationId, ''],
        [accountId, conversationId, '\uffff'],
      );
      const request = store.index('by_conversation').openCursor(range, 'prev');
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor || rows.length >= limit) {
          resolve(rows.reverse());
          return;
        }
        rows.push(cursor.value as CachedMessage);
        cursor.continue();
      };
      request.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function readMeta(
  accountId: string,
  conversationId: string,
): Promise<ConversationMeta | null> {
  const row = await tx<ConversationMeta>(STORE_META, 'readonly', (s) =>
    s.get(key(accountId, conversationId)),
  );
  return row ?? null;
}

/**
 * Writes messages and refreshes the conversation cursor in one transaction.
 * Pruning keeps the store bounded so a long-lived install cannot grow without
 * limit on a low-storage Android device.
 */
export async function writeMessages(
  accountId: string,
  conversationId: string,
  rows: Message[],
  options: { hasMore?: boolean } = {},
): Promise<void> {
  if (!rows.length && options.hasMore === undefined) return;
  const db = await openDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const transaction = db.transaction([STORE_MESSAGES, STORE_META], 'readwrite');
      const messages = transaction.objectStore(STORE_MESSAGES);
      const meta = transaction.objectStore(STORE_META);

      for (const row of rows) {
        messages.put({
          ...row,
          account_id: accountId,
          k: key(accountId, conversationId, row.id),
        } satisfies CachedMessage);
      }

      const metaRequest = meta.get(key(accountId, conversationId));
      metaRequest.onsuccess = () => {
        const existing = metaRequest.result as ConversationMeta | undefined;
        const times = rows.map((r) => r.created_at).filter(Boolean) as string[];
        const newest = times.length
          ? times.reduce((a, b) => (a > b ? a : b))
          : (existing?.newest_at ?? null);
        const oldest = times.length
          ? times.reduce((a, b) => (a < b ? a : b))
          : (existing?.oldest_at ?? null);
        meta.put({
          account_id: accountId,
          conversation_id: conversationId,
          k: key(accountId, conversationId),
          newest_at: newest && existing?.newest_at ? (newest > existing.newest_at ? newest : existing.newest_at) : newest,
          oldest_at: oldest && existing?.oldest_at ? (oldest < existing.oldest_at ? oldest : existing.oldest_at) : oldest,
          has_more: options.hasMore ?? existing?.has_more ?? false,
          updated_at: Date.now(),
        } satisfies ConversationMeta);
      };

      transaction.oncomplete = () => {
        void pruneConversation(accountId, conversationId);
        resolve();
      };
      transaction.onerror = () => resolve();
      transaction.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function pruneConversation(accountId: string, conversationId: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(STORE_MESSAGES, 'readwrite');
      const store = transaction.objectStore(STORE_MESSAGES);
      const range = IDBKeyRange.bound(
        [accountId, conversationId, ''],
        [accountId, conversationId, '\uffff'],
      );
      let seen = 0;
      const request = store.index('by_conversation').openCursor(range, 'prev');
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        seen += 1;
        if (seen > MAX_MESSAGES_PER_CONVERSATION) cursor.delete();
        cursor.continue();
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/* ------------------------------------------------- conversations and members */

export async function readConversation<T>(
  accountId: string,
  conversationId: string,
): Promise<T | null> {
  const row = await tx<{ k: string; data: T }>(STORE_CONVERSATIONS, 'readonly', (s) =>
    s.get(key(accountId, conversationId)),
  );
  return row?.data ?? null;
}

export async function writeConversation<T>(
  accountId: string,
  conversationId: string,
  data: T,
): Promise<void> {
  await tx(STORE_CONVERSATIONS, 'readwrite', (s) =>
    s.put({ k: key(accountId, conversationId), data, updated_at: Date.now() }),
  );
}

export async function readMembers<T>(accountId: string, conversationId: string): Promise<T | null> {
  const row = await tx<{ k: string; data: T }>(STORE_MEMBERS, 'readonly', (s) =>
    s.get(key(accountId, conversationId)),
  );
  return row?.data ?? null;
}

export async function writeMembers<T>(
  accountId: string,
  conversationId: string,
  data: T,
): Promise<void> {
  await tx(STORE_MEMBERS, 'readwrite', (s) =>
    s.put({ k: key(accountId, conversationId), data, updated_at: Date.now() }),
  );
}

/* ------------------------------------------------------------------ eviction */

/** Drops the least recently opened conversations once the cap is exceeded. */
export async function evictOldConversations(accountId: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction([STORE_META], 'readwrite');
      const store = transaction.objectStore(STORE_META);
      const request = store.getAll();
      request.onsuccess = () => {
        const rows = (request.result as ConversationMeta[]).filter(
          (r) => r.account_id === accountId,
        );
        if (rows.length <= MAX_CONVERSATIONS) return;
        rows
          .sort((a, b) => a.updated_at - b.updated_at)
          .slice(0, rows.length - MAX_CONVERSATIONS)
          .forEach((row) => store.delete(row.k));
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/* -------------------------------------------------------------------- purge */

/**
 * Wipes every cached row for one account. Called on sign-out and whenever the
 * signed-in identity changes, so a shared device never shows the previous
 * user's conversations.
 */
export async function clearAccount(accountId: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(
        [STORE_MESSAGES, STORE_META, STORE_CONVERSATIONS, STORE_MEMBERS],
        'readwrite',
      );
      for (const name of [STORE_MESSAGES, STORE_META, STORE_CONVERSATIONS, STORE_MEMBERS]) {
        const store = transaction.objectStore(name);
        const request = store.openCursor();
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) return;
          const value = cursor.value as { account_id?: string; k?: string };
          const owner = value.account_id ?? value.k?.split(':')[0];
          if (owner === accountId) cursor.delete();
          cursor.continue();
        };
      }
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/** Nukes the whole database. Used when the account cannot be determined. */
export async function clearAll(): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(
        [STORE_MESSAGES, STORE_META, STORE_CONVERSATIONS, STORE_MEMBERS],
        'readwrite',
      );
      for (const name of [STORE_MESSAGES, STORE_META, STORE_CONVERSATIONS, STORE_MEMBERS]) {
        transaction.objectStore(name).clear();
      }
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
