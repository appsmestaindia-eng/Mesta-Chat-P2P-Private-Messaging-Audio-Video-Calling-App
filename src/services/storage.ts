import { AVATAR_BUCKET, MEDIA_BUCKET, PEEK_BUCKET, supabase } from '@/db/supabase';
import { clearAvatarCache, getAvatarUrl } from '@/lib/avatarCache';
import { decryptFile, encryptFile } from '@/lib/e2ee';
import type { MediaMeta } from '@/types/types';

const toHex = (value: string) =>
  Array.from(new TextEncoder().encode(value), (b) => b.toString(16).padStart(2, '0')).join('');

function safeName(name: string): string {
  const dot = name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  return `${toHex(stem)}${ext}`;
}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  if (file.size > 2 * 1024 * 1024) throw new Error('Avatar must be smaller than 2 MB.');
  const path = `${userId}/${safeName(file.name)}`;
  const { error } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: true });
  if (error) throw new Error(error.message);
  // The bucket is private: store the path, not a URL that will not resolve.
  return path;
}

/**
 * Rotate the avatar object to a fresh path so every previously issued signed URL
 * stops resolving. Signed URLs stay valid until they expire, so changing the
 * privacy setting alone cannot revoke access to an object that is still at the
 * same path. Moving the object is what actually revokes it.
 *
 * Returns the new path, or null when the user has no avatar to rotate.
 */
export async function rotateAvatar(userId: string, currentPath: string | null): Promise<string | null> {
  if (!currentPath) return null;
  const ext = currentPath.includes('.') ? currentPath.slice(currentPath.lastIndexOf('.')) : '';
  const nextPath = `${userId}/avatar-${Date.now()}${ext}`;
  const { error } = await supabase.storage.from(AVATAR_BUCKET).move(currentPath, nextPath);
  if (error) throw new Error(error.message);
  clearAvatarCache(currentPath);
  return nextPath;
}

/**
 * Signed avatar URL. The avatars bucket is private, so this returns null until
 * the signed URL has been fetched; `useAvatarUrl` re-renders when it arrives.
 */
export function avatarUrl(path: string | null, size = 160): string | null {
  return getAvatarUrl(path, size);
}

export interface UploadedMedia {
  path: string;
  meta: MediaMeta;
}

/**
 * Uploads ciphertext through XHR so the caller gets real byte progress. The
 * Supabase client uses fetch, which exposes no upload progress at all, so a
 * percentage driven by it could only ever be a guess.
 */
async function uploadCiphertext(
  bucket: string,
  path: string,
  body: Blob,
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('You are not signed in.');
  const url = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/${bucket}/${path}`;
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`The upload failed (${xhr.status}).`));
    };
    xhr.onerror = () => reject(new Error('The upload failed. Check your connection.'));
    xhr.onabort = () => reject(new DOMException('Upload cancelled.', 'AbortError'));
    if (signal) {
      if (signal.aborted) {
        reject(new DOMException('Upload cancelled.', 'AbortError'));
        return;
      }
      signal.addEventListener('abort', () => xhr.abort(), { once: true });
    }
    xhr.send(body);
  });
}

/** Encrypts the file with the conversation key, then uploads only ciphertext. */
export async function uploadEncryptedMedia(
  conversationId: string,
  userId: string,
  file: File,
  extra: MediaMeta = {},
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<UploadedMedia> {
  if (file.size > 25 * 1024 * 1024) throw new Error('Files must be smaller than 25 MB.');
  onProgress?.(0.02);
  const bytes = await file.arrayBuffer();
  onProgress?.(0.12);
  const { data, iv } = await encryptFile(conversationId, bytes);
  onProgress?.(0.3);
  const path = `${userId}/${conversationId}/${crypto.randomUUID()}-${safeName(file.name)}`;

  await uploadCiphertext(
    MEDIA_BUCKET,
    path,
    new Blob([data], { type: 'application/octet-stream' }),
    (fraction) => onProgress?.(0.3 + fraction * 0.7),
    signal,
  );
  onProgress?.(1);

  return {
    path,
    meta: {
      name: file.name,
      size: file.size,
      mime: file.type || 'application/octet-stream',
      iv,
      ...extra,
    },
  };
}

/**
 * View Once media goes to its own private bucket. The `media` bucket is public,
 * so an object URL there would hand the ciphertext to anyone holding the link —
 * which would make the one-time rule meaningless.
 */
export async function uploadPeekMedia(
  conversationId: string,
  userId: string,
  file: File,
  extra: MediaMeta = {},
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<UploadedMedia> {
  if (file.size > 25 * 1024 * 1024) throw new Error('Files must be smaller than 25 MB.');
  onProgress?.(0.02);
  const bytes = await file.arrayBuffer();
  onProgress?.(0.12);
  const { data, iv } = await encryptFile(conversationId, bytes);
  onProgress?.(0.3);
  const path = `${userId}/${conversationId}/${crypto.randomUUID()}-${safeName(file.name)}`;

  await uploadCiphertext(
    PEEK_BUCKET,
    path,
    new Blob([data], { type: 'application/octet-stream' }),
    (fraction) => onProgress?.(0.3 + fraction * 0.7),
    signal,
  );
  onProgress?.(1);

  return {
    path,
    meta: {
      name: file.name,
      size: file.size,
      mime: file.type || 'application/octet-stream',
      iv,
      ...extra,
    },
  };
}

/**
 * Peek media is fetched from the short-lived signed URL the peek-open function
 * mints after the claim, never through the storage client — the bucket has no
 * read policy at all.
 */
export async function fetchPeekMedia(
  conversationId: string,
  url: string,
  iv: string,
  mimeType?: string,
): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) throw new Error('The one-time file could not be downloaded.');
  const bytes = await response.arrayBuffer();
  const plain = await decryptFile(conversationId, bytes, iv);
  return new Blob([plain], mimeType ? { type: mimeType } : undefined);
}

/** The same file, read piece by piece so its progress can be shown. */
async function fetchWithProgress(
  path: string,
  onProgress: (percent: number) => void,
): Promise<ArrayBuffer | null> {
  const { data } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrl(path, 120);
  if (!data?.signedUrl) return null;
  const response = await fetch(data.signedUrl);
  const total = Number(response.headers.get('content-length'));
  if (!response.ok || !response.body || !total) return null;
  const all = new Uint8Array(total);
  const reader = response.body.getReader();
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (received + value.length > total) return null;
    all.set(value, received);
    received += value.length;
    onProgress(Math.floor((received / total) * 100));
  }
  return received === total ? all.buffer : null;
}

export async function downloadEncryptedMedia(
  conversationId: string,
  path: string,
  iv: string,
  mimeType?: string,
  onProgress?: (percent: number) => void,
): Promise<Blob> {
  let bytes = onProgress ? await fetchWithProgress(path, onProgress).catch(() => null) : null;
  if (!bytes) {
    const { data, error } = await supabase.storage.from(MEDIA_BUCKET).download(path);
    if (error || !data) throw new Error(error?.message ?? 'Media could not be downloaded.');
    bytes = await data.arrayBuffer();
  }
  const plain = await decryptFile(conversationId, bytes, iv);
  // The MIME type must survive decryption: a blob URL with an empty type is
  // rejected by <video> on Android Chrome and Safari, which is why clips used
  // to sit on a black frame forever.
  return new Blob([plain], mimeType ? { type: mimeType } : undefined);
}

export async function deleteMedia(path: string): Promise<void> {
  await supabase.storage.from(MEDIA_BUCKET).remove([path]);
}
