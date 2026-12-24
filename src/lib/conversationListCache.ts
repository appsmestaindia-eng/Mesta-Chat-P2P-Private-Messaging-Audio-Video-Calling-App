import type { ConversationSummary } from '@/types/types';

/**
 * Account-scoped IndexedDB cache for the conversation list.
 *
 * Security model
 * --------------
 * Only what the server already stores is persisted: `last_ciphertext` and
 * `last_iv` are ciphertext, never plaintext. Decryption still happens in memory
 * through the normal E2EE path, so a stolen IndexedDB dump is no more useful
 * than a stolen database backup. Every record is keyed by account id, and
 * `clearAccount` runs on sign-out.
 *
 * The cache exists so the list can render with no network. The server response
 * always overwrites it; it is never the source of truth.
 */

const DB_NAME = 'mesta-conversation-list';
const DB_VERSION = 1;
const STORE = 'lists';

interface CachedList {
  account_id: string;
  rows: ConversationSummary[];
  saved_at: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'account_id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function writeConversationList(
  accountId: string,
  rows: ConversationSummary[],
): Promise<void> {
  if (!accountId) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put({ account_id: accountId, rows, saved_at: Date.now() } satisfies CachedList);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // A cache write must never break the screen it is accelerating.
  }
}

export async function readConversationList(accountId: string): Promise<ConversationSummary[] | null> {
  if (!accountId) return null;
  try {
    const db = await openDb();
    const record = await new Promise<CachedList | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const request = tx.objectStore(STORE).get(accountId);
      request.onsuccess = () => resolve(request.result as CachedList | undefined);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return record?.rows?.length ? record.rows : null;
  } catch {
    return null;
  }
}

export async function clearConversationList(accountId: string): Promise<void> {
  if (!accountId) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(accountId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Nothing to do — the next sign-in overwrites the record anyway.
  }
}
