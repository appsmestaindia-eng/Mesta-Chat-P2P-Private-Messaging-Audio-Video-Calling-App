/**
 * Share Target plumbing.
 *
 * Android hands a share to the service worker as a multipart POST. The worker parks
 * the files in IndexedDB and redirects here with an id, so nothing is lost while the
 * PWA boots. This module reads that payload back and validates it before any upload.
 */

export const MAX_SHARE_BYTES = 25 * 1024 * 1024;

const DB_NAME = 'mesta-share';
const STORE = 'pending';
const TTL_MS = 60 * 60 * 1000;

export interface SharedFileRecord {
  name: string;
  type: string;
  size: number;
  blob: Blob;
}

export interface SharedPayload {
  id: string;
  files: SharedFileRecord[];
  fields: { title: string; text: string; url: string };
  createdAt: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** The Android share sheet parks its files here, as the service worker does on the web. */
export async function saveSharedPayload(payload: SharedPayload): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(payload);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function readSharedPayload(id: string): Promise<SharedPayload | null> {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(id);
      req.onsuccess = () => resolve((req.result as SharedPayload | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function clearSharedPayload(id: string): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** Drop shares the user never completed so IndexedDB does not grow without bound. */
export async function pruneOldShares(): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      const req = store.openCursor();
      const cutoff = Date.now() - TTL_MS;
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) return;
        const row = cursor.value as SharedPayload;
        if (!row?.createdAt || row.createdAt < cutoff) cursor.delete();
        cursor.continue();
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

// ---------------------------------------------------------------- validation

/** Extensions we refuse outright regardless of the declared MIME type. */
const BLOCKED_EXT = new Set([
  'exe', 'msi', 'bat', 'cmd', 'com', 'scr', 'pif', 'cpl',
  'apk', 'dex', 'jar', 'sh', 'bash', 'ps1', 'vbs', 'vbe',
  'js', 'mjs', 'jse', 'html', 'htm', 'xhtml', 'svg', 'swf',
  'php', 'asp', 'aspx', 'jsp', 'cgi', 'htaccess',
]);

const ALLOWED_MIME = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'video/mp4', 'video/webm', 'video/quicktime',
  'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/webm', 'audio/aac', 'audio/x-m4a',
  'application/pdf', 'text/plain', 'text/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip',
]);

export function extensionOf(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx === -1 ? '' : name.slice(idx + 1).toLowerCase();
}

/** Strip any path component a hostile share parameter might carry. */
export function safeDisplayName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'file';
  return base.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 180) || 'file';
}

type Sniffed = 'jpeg' | 'png' | 'webp' | 'gif' | 'pdf' | 'zip' | 'mp4' | 'ogg' | 'mp3' | 'wav' | null;

/**
 * Read the leading bytes and identify the container. A declared MIME type is a claim
 * from the sharing app, not a fact, so the bytes get the final say.
 */
export async function sniffFile(file: Blob): Promise<Sniffed> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const at = (i: number) => head[i] ?? -1;

  if (at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) return 'jpeg';
  if (at(0) === 0x89 && at(1) === 0x50 && at(2) === 0x4e && at(3) === 0x47) return 'png';
  if (at(0) === 0x47 && at(1) === 0x49 && at(2) === 0x46) return 'gif';
  if (at(0) === 0x25 && at(1) === 0x50 && at(2) === 0x44 && at(3) === 0x46) return 'pdf';
  if (at(0) === 0x50 && at(1) === 0x4b && (at(2) === 0x03 || at(2) === 0x05 || at(2) === 0x07)) return 'zip';
  if (at(4) === 0x66 && at(5) === 0x74 && at(6) === 0x79 && at(7) === 0x70) return 'mp4';
  if (at(0) === 0x4f && at(1) === 0x67 && at(2) === 0x67 && at(3) === 0x53) return 'ogg';
  if (at(0) === 0x52 && at(1) === 0x49 && at(2) === 0x46 && at(3) === 0x46) return 'wav';
  if (at(0) === 0x49 && at(1) === 0x44 && at(2) === 0x33) return 'mp3';
  if (at(0) === 0xff && (at(1) === 0xfb || at(1) === 0xf3 || at(1) === 0xf2)) return 'mp3';
  // RIFF/WEBP
  if (at(0) === 0x52 && at(1) === 0x49 && at(2) === 0x46 && at(3) === 0x46 && at(8) === 0x57) return 'webp';
  return null;
}

const SNIFF_TO_MIME: Record<Exclude<Sniffed, null>, string[]> = {
  jpeg: ['image/jpeg'],
  png: ['image/png'],
  webp: ['image/webp'],
  gif: ['image/gif'],
  pdf: ['application/pdf'],
  zip: [
    'application/zip',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ],
  mp4: ['video/mp4', 'video/quicktime', 'audio/mp4', 'audio/x-m4a'],
  ogg: ['audio/ogg', 'video/ogg'],
  mp3: ['audio/mpeg'],
  wav: ['audio/wav', 'audio/x-wav'],
};

export interface ValidationResult {
  ok: boolean;
  reason?: string;
  /** MIME to use for the upload, corrected from the sniffed bytes when they disagree. */
  mime?: string;
}

export async function validateSharedFile(file: File): Promise<ValidationResult> {
  const name = safeDisplayName(file.name);
  const ext = extensionOf(name);

  if (!name) return { ok: false, reason: 'The file has no usable name.' };
  if (BLOCKED_EXT.has(ext)) {
    return { ok: false, reason: `.${ext} files cannot be shared into MestaChat.` };
  }
  if (file.size === 0) return { ok: false, reason: 'The file is empty.' };
  if (file.size > MAX_SHARE_BYTES) {
    return { ok: false, reason: 'Files must be smaller than 25 MB.' };
  }

  const declared = (file.type || '').toLowerCase();
  const sniffed = await sniffFile(file);

  if (sniffed) {
    const expected = SNIFF_TO_MIME[sniffed];
    if (declared && !expected.includes(declared)) {
      return {
        ok: false,
        reason: `The file claims to be ${declared} but its contents are ${expected[0]}.`,
      };
    }
    return { ok: true, mime: declared || expected[0] };
  }

  // No signature match: fall back to the declared type, but only if it is one we accept.
  if (declared && ALLOWED_MIME.has(declared)) return { ok: true, mime: declared };
  if (declared.startsWith('text/')) return { ok: true, mime: 'text/plain' };

  return { ok: false, reason: 'This file type is not supported.' };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
