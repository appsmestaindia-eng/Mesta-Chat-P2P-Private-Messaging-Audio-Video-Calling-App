export interface LockSettings {
  enabled: boolean;
  timeout: number;
  pinHash: string | null;
}

const KEY = (userId: string) => `mesta:lock:${userId}`;

export const LOCK_OPTIONS: { label: string; value: number }[] = [
  { label: 'Immediately', value: 0 },
  { label: 'After 30 seconds', value: 30000 },
  { label: 'After 1 minute', value: 60000 },
  { label: 'After 5 minutes', value: 300000 },
  { label: 'After 15 minutes', value: 900000 },
];

export function readLock(userId: string): LockSettings {
  try {
    const raw = window.localStorage.getItem(KEY(userId));
    if (!raw) return { enabled: false, timeout: 60000, pinHash: null };
    const parsed = JSON.parse(raw) as Partial<LockSettings>;
    return {
      enabled: Boolean(parsed.enabled),
      timeout: typeof parsed.timeout === 'number' ? parsed.timeout : 60000,
      pinHash: typeof parsed.pinHash === 'string' ? parsed.pinHash : null,
    };
  } catch {
    return { enabled: false, timeout: 60000, pinHash: null };
  }
}

export function writeLock(userId: string, patch: Partial<LockSettings>): LockSettings {
  const next = { ...readLock(userId), ...patch };
  window.localStorage.setItem(KEY(userId), JSON.stringify(next));
  return next;
}

export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`mesta-lock:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export async function setPin(userId: string, pin: string): Promise<void> {
  writeLock(userId, { pinHash: await hashPin(pin) });
}

export async function verifyPin(userId: string, pin: string): Promise<boolean> {
  const { pinHash } = readLock(userId);
  if (!pinHash) return false;
  return (await hashPin(pin)) === pinHash;
}

const FAIL_KEY = (userId: string) => `mesta:lockfail:${userId}`;
const LOCKED_KEY = (userId: string) => `mesta:locked:${userId}`;
export const MAX_ATTEMPTS = 3;
export const LOCKOUT_MS = 5 * 60 * 60 * 1000;

export interface LockoutState {
  failures: number;
  until: number | null;
  blocked: boolean;
  remainingMs: number;
}

export function readLockout(userId: string): LockoutState {
  try {
    const raw = window.localStorage.getItem(FAIL_KEY(userId));
    const parsed = raw ? (JSON.parse(raw) as { failures?: number; until?: number | null }) : {};
    const failures = parsed.failures ?? 0;
    const until = parsed.until ?? null;
    const remainingMs = until ? Math.max(0, until - Date.now()) : 0;
    return { failures, until, blocked: remainingMs > 0, remainingMs };
  } catch {
    return { failures: 0, until: null, blocked: false, remainingMs: 0 };
  }
}

export function recordFailure(userId: string): LockoutState {
  const current = readLockout(userId);
  const failures = current.failures + 1;
  const until = failures >= MAX_ATTEMPTS ? Date.now() + LOCKOUT_MS : null;
  window.localStorage.setItem(FAIL_KEY(userId), JSON.stringify({ failures, until }));
  return readLockout(userId);
}

export function clearFailures(userId: string): void {
  window.localStorage.removeItem(FAIL_KEY(userId));
}

/**
 * Lock state is intentionally not persisted. See lib/appLockSession.ts: the
 * unlock flag lives in memory so every document load starts locked.
 */
export function markLocked(_userId: string): void {
  // No-op kept for call sites that only need to signal intent; the gate reads
  // the in-memory session flag instead.
}

export function clearLocked(_userId: string): void {
  // No-op: see markLocked.
}

export function wasLocked(_userId: string): boolean {
  return false;
}

export { fetchServerLockout, recordServerLockout } from '@/lib/deviceAuth';
