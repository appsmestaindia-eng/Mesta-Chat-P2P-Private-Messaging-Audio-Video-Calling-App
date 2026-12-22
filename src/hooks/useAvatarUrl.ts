import { useSyncExternalStore } from 'react';
import { avatarCacheVersion, getAvatarUrl, subscribeAvatarCache } from '@/lib/avatarCache';

/**
 * Signed avatar URL for a storage path. Re-renders the caller when the cache
 * fills, so a component can call this during render and still update.
 */
export function useAvatarUrl(path: string | null, size = 160): string | null {
  useSyncExternalStore(subscribeAvatarCache, avatarCacheVersion, avatarCacheVersion);
  return getAvatarUrl(path, size);
}
