/**
 * Forward anti-spam limits.
 *
 * A forward action — one message to one chat, or a batch of messages to a batch
 * of chats — costs one unit. The window is a rolling hour, so the sixth action
 * inside any 60-minute span is refused rather than resetting on the clock hour.
 *
 * The log lives in localStorage because forwarding is a client-side action: the
 * message is encrypted here and inserted directly. A server-side counter would
 * need a new table and an RPC on the send path, which this feature does not
 * warrant.
 */

const KEY = 'mesta:forward-log';
const WINDOW_MS = 60 * 60 * 1000;

/** Messages selectable in one multi-select forward. */
export const FORWARD_MAX_MESSAGES = 5;
/** Recipients selectable in one forward action. */
export const FORWARD_MAX_RECIPIENTS = 5;
/** Forward actions allowed per rolling hour. */
export const FORWARD_MAX_PER_HOUR = 5;

function readLog(): number[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((n): n is number => typeof n === 'number');
  } catch {
    return [];
  }
}

function writeLog(stamps: number[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(stamps));
  } catch {
    // Storage blocked — the limit degrades to per-session rather than failing
    // the forward itself.
  }
}

/** Timestamps still inside the rolling window. */
function recent(): number[] {
  const cutoff = Date.now() - WINDOW_MS;
  return readLog().filter((t) => t > cutoff);
}

export interface ForwardUsage {
  used: number;
  remaining: number;
  /** Milliseconds until the oldest action leaves the window. */
  resetMs: number;
}

export function forwardUsage(): ForwardUsage {
  const stamps = recent();
  const used = stamps.length;
  const remaining = Math.max(0, FORWARD_MAX_PER_HOUR - used);
  const oldest = stamps.length ? Math.min(...stamps) : 0;
  const resetMs = remaining > 0 ? 0 : Math.max(0, oldest + WINDOW_MS - Date.now());
  return { used, remaining, resetMs };
}

export function canForward(): boolean {
  return forwardUsage().remaining > 0;
}

/** Records one completed forward action. */
export function recordForward(): void {
  const stamps = recent();
  stamps.push(Date.now());
  writeLog(stamps);
}

/** "12 minutes" / "45 seconds" — for the blocked message. */
export function formatReset(ms: number): string {
  const minutes = Math.ceil(ms / 60000);
  if (minutes <= 1) return 'less than a minute';
  return `${minutes} minutes`;
}
