/**
 * Local, device-only storage for files received over a direct P2P transfer.
 *
 * Nothing here touches Supabase Storage. The blob lives in IndexedDB on the
 * device that received it, keyed by the chat message it belongs to, so the
 * preview survives a refresh, a restart and ordinary cache cleanup.
 */

const DB_NAME = 'mesta-local-files';
const DB_VERSION = 1;
const STORE = 'files';

export interface LocalFileRecord {
  messageId: string;
  conversationId: string;
  senderId: string;
  name: string;
  mime: string;
  size: number;
  sha256: string;
  receivedAt: number;
  blob: Blob;
}

export type LocalFileMeta = Omit<LocalFileRecord, 'blob'>;

/** Thrown when the device has no room left for the file. */
export class LocalFileQuotaError extends Error {
  constructor(message = 'There is not enough space on this device to store this file.') {
    super(message);
    this.name = 'LocalFileQuotaError';
  }
}

let dbPromise: Promise<IDBDatabase> | null = null;

/**
 * A message can be on screen before its file finishes writing — the sender
 * creates the message first, the bytes arrive later. Views subscribe here so a
 * completed write turns "not stored" into a preview without a reload.
 */
type LocalFileListener = (messageId: string) => void;
const listeners = new Set<LocalFileListener>();

export function subscribeLocalFiles(fn: LocalFileListener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function emit(messageId: string): void {
  listeners.forEach((fn) => {
    try {
      fn(messageId);
    } catch {
      /* a broken subscriber must not break the write */
    }
  });
}

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'messageId' });
        store.createIndex('conversationId', 'conversationId', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Local storage is unavailable.'));
  });
  return dbPromise;
}

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = work(tx.objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('Local storage failed.'));
        tx.onabort = () => reject(tx.error ?? new Error('Local storage was aborted.'));
      }),
  );
}

/**
 * Asks the browser to keep this origin's storage out of the eviction pool.
 * Best effort: a denial is not an error, it only means the data is evictable.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function saveLocalFile(record: LocalFileRecord): Promise<void> {
  await requestPersistentStorage();
  try {
    await run('readwrite', (store) => store.put(record));
    emit(record.messageId);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      throw new LocalFileQuotaError();
    }
    throw err;
  }
}

export async function getLocalFile(messageId: string): Promise<LocalFileRecord | null> {
  const row = await run<LocalFileRecord | undefined>('readonly', (store) => store.get(messageId));
  return row ?? null;
}

export async function getLocalFileMeta(messageId: string): Promise<LocalFileMeta | null> {
  const row = await getLocalFile(messageId);
  if (!row) return null;
  const { blob: _blob, ...meta } = row;
  return meta;
}

export async function hasLocalFile(messageId: string): Promise<boolean> {
  const count = await run<number>('readonly', (store) => store.count(messageId));
  return count > 0;
}

export async function deleteLocalFile(messageId: string): Promise<void> {
  await run('readwrite', (store) => store.delete(messageId));
  emit(messageId);
}

export async function listLocalFileMeta(conversationId: string): Promise<LocalFileMeta[]> {
  const rows = await run<LocalFileRecord[]>(
    'readonly',
    (store) => store.index('conversationId').getAll(conversationId) as IDBRequest<LocalFileRecord[]>,
  );
  return rows.map(({ blob: _blob, ...meta }) => meta);
}

export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  try {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    return { usage, quota };
  } catch {
    return null;
  }
}
