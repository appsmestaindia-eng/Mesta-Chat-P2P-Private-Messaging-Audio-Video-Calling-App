import { touchLastSeen } from '@/services/api';

/**
 * Keeps `profiles.last_seen_at` honest.
 *
 * The column is written server-side by the `touch_last_seen` RPC, so the value
 * is always the database clock rather than a client clock that may be wrong.
 * Before this existed the only writer was the message trigger, which meant a
 * user who was reading but not typing looked offline for hours.
 *
 * Presence (the realtime channel) answers "is this person connected right now".
 * This answers "when were they last actually here". They are separate on
 * purpose: presence drops the moment a socket closes, while last seen should
 * survive a background tab.
 */

const HEARTBEAT_MS = 60_000;
const MIN_GAP_MS = 20_000;

let timer: ReturnType<typeof setInterval> | null = null;
let lastSent = 0;
let bound = false;
let active = false;

function send(force = false) {
  const now = Date.now();
  if (!force && now - lastSent < MIN_GAP_MS) return;
  lastSent = now;
  void touchLastSeen().catch(() => undefined);
}

function onVisibility() {
  if (document.visibilityState === 'visible') {
    send();
    return;
  }
  // Leaving the tab is the last moment we can reliably write. `pagehide` is
  // more dependable than `unload` on mobile Safari.
  send(true);
}

function onPageHide() {
  send(true);
}

function onOnline() {
  send(true);
}

function bind() {
  if (bound || typeof window === 'undefined') return;
  bound = true;
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('online', onOnline);
}

function unbind() {
  if (!bound) return;
  bound = false;
  document.removeEventListener('visibilitychange', onVisibility);
  window.removeEventListener('pagehide', onPageHide);
  window.removeEventListener('online', onOnline);
}

/** Start the heartbeat. Safe to call repeatedly; only one timer ever runs. */
export function startLastSeen(): void {
  if (active) return;
  active = true;
  bind();
  send(true);
  timer = setInterval(() => {
    if (document.visibilityState === 'visible') send();
  }, HEARTBEAT_MS);
}

/** Stop the heartbeat on sign-out so a logged-out tab stops reporting. */
export function stopLastSeen(): void {
  active = false;
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
  unbind();
  lastSent = 0;
}
