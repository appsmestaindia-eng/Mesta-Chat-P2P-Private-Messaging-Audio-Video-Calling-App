/**
 * Unlock state for App Lock.
 *
 * The unlock flag lives in a module-level variable and nowhere else. A module
 * is re-evaluated on every document load, so the flag is gone after a reload,
 * a new tab, a direct URL entry, a restored session or a device restart. That
 * is deliberate: persisting it to sessionStorage would let a reload or a
 * browser session restore skip the lock.
 */

let unlockedUser: string | null = null;
let unlockedAt = 0;

export function isSessionUnlocked(userId: string): boolean {
  return unlockedUser === userId;
}

export function markSessionUnlocked(userId: string): void {
  unlockedUser = userId;
  unlockedAt = Date.now();
}

export function clearSessionUnlock(): void {
  unlockedUser = null;
  unlockedAt = 0;
}

export function sessionUnlockedAt(): number {
  return unlockedAt;
}

const CHANNEL_NAME = 'mesta:applock';
const PING_KEY = 'mesta:applock:ping';

type LockListener = (userId: string) => void;

let channel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!channel) channel = new BroadcastChannel(CHANNEL_NAME);
  return channel;
}

/**
 * Tells every other tab on this device to lock. Unlocking is never broadcast:
 * each tab must authenticate on its own, otherwise a new tab would inherit an
 * unlocked state it never proved.
 */
export function broadcastLock(userId: string): void {
  const bus = getChannel();
  if (bus) {
    try {
      bus.postMessage({ type: 'lock', userId });
    } catch {
      // Channel closed; the storage fallback below still fires.
    }
  }
  try {
    window.localStorage.setItem(PING_KEY, JSON.stringify({ userId, at: Date.now() }));
  } catch {
    // Storage can be unavailable; the in-tab lock still applies.
  }
}

export function subscribeToRemoteLock(listener: LockListener): () => void {
  const bus = getChannel();
  const onMessage = (event: MessageEvent) => {
    const data = event.data as { type?: string; userId?: string } | null;
    if (data?.type === 'lock' && data.userId) listener(data.userId);
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key !== PING_KEY || !event.newValue) return;
    try {
      const parsed = JSON.parse(event.newValue) as { userId?: string };
      if (parsed.userId) listener(parsed.userId);
    } catch {
      // Ignore malformed payloads.
    }
  };

  bus?.addEventListener('message', onMessage);
  window.addEventListener('storage', onStorage);

  return () => {
    bus?.removeEventListener('message', onMessage);
    window.removeEventListener('storage', onStorage);
  };
}
