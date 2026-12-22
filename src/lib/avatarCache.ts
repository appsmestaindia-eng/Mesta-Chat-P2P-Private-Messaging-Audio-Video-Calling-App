import { AVATAR_BUCKET, supabase } from '@/db/supabase';

/**
 * Avatars live in a private bucket, so a public URL no longer resolves. Signed
 * URLs are short-lived and must be requested asynchronously, but avatars are
 * rendered synchronously all over the app.
 *
 * This cache bridges the two: `getAvatarUrl` returns a signed URL when one is
 * already cached and otherwise schedules a fetch. Components subscribe through
 * `useAvatarUrl`, which re-renders them once the URL arrives.
 */

const TTL_MS = 5 * 60 * 1000;
const cache = new Map<string, { url: string; expiresAt: number }>();
const inflight = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;

function key(path: string, size: number): string {
  return `${path}@${size}`;
}

function emit(): void {
  version += 1;
  for (const listener of listeners) listener();
}

export function subscribeAvatarCache(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function avatarCacheVersion(): number {
  return version;
}

/** Cached signed URL, or null while one is being fetched. */
export function getAvatarUrl(path: string | null, size = 160): string | null {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  const hit = cache.get(key(path, size));
  if (hit && hit.expiresAt > Date.now()) return hit.url;
  void requestAvatarUrl(path, size);
  return null;
}

export async function requestAvatarUrl(path: string, size = 160): Promise<string | null> {
  const k = key(path, size);
  const hit = cache.get(k);
  if (hit && hit.expiresAt > Date.now()) return hit.url;
  if (inflight.has(k)) return null;
  inflight.add(k);
  try {
    const { data, error } = await supabase.storage
      .from(AVATAR_BUCKET)
      .createSignedUrl(path, 10 * 60, {
        transform: { width: size, height: size, resize: 'cover', quality: 80 },
      });
    if (error || !data?.signedUrl) return null;
    cache.set(k, { url: data.signedUrl, expiresAt: Date.now() + TTL_MS });
    emit();
    return data.signedUrl;
  } catch {
    return null;
  } finally {
    inflight.delete(k);
  }
}

/** Drops every cached URL, e.g. on sign-out or account switch. */
export function clearAvatarCache(path?: string): void {
  if (!path) {
    cache.clear();
    inflight.clear();
    emit();
    return;
  }
  for (const k of [...cache.keys()]) {
    if (k.startsWith(`${path}:`)) cache.delete(k);
  }
  for (const k of [...inflight.keys()]) {
    if (k.startsWith(`${path}:`)) inflight.delete(k);
  }
  emit();
}
