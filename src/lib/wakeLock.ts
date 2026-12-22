/**
 * Keeps the screen awake for the duration of a call.
 *
 * This is the actual fix for "audio dies when the screen turns off" on Android.
 * Chrome suspends a hidden page's media pipeline; a WebRTC remote stream played
 * through a detached <audio> is not treated as a media-session source, so the
 * OS stops feeding it the moment the display sleeps. Holding a screen wake lock
 * prevents the display from sleeping at all, which keeps the page visible and
 * the audio graph running.
 *
 * The lock is released by the browser whenever the page is hidden, so it has to
 * be re-acquired on every return to the foreground.
 */

interface WakeLockSentinelLike {
  release: () => Promise<void>;
  addEventListener: (type: string, listener: () => void) => void;
}

let sentinel: WakeLockSentinelLike | null = null;
let wanted = false;
let listening = false;

function supported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
}

async function acquire(): Promise<void> {
  if (!wanted || sentinel || !supported()) return;
  if (typeof document === 'undefined' || document.visibilityState !== 'visible') return;
  try {
    const api = (navigator as Navigator & {
      wakeLock: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    }).wakeLock;
    const lock = await api.request('screen');
    sentinel = lock;
    lock.addEventListener('release', () => {
      sentinel = null;
    });
  } catch {
    // Denied or unsupported; the call still works, the screen just may sleep.
    sentinel = null;
  }
}

/** Requests the lock and keeps re-requesting it across background transitions. */
export async function keepScreenAwake(): Promise<void> {
  wanted = true;
  if (!listening && typeof document !== 'undefined') {
    listening = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void acquire();
    });
  }
  await acquire();
}

export function releaseScreenAwake(): void {
  wanted = false;
  const lock = sentinel;
  sentinel = null;
  void lock?.release().catch(() => undefined);
}

export function isScreenAwakeHeld(): boolean {
  return sentinel !== null;
}
