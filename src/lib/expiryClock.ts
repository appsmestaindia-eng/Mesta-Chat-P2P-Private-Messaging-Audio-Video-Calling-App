import { useSyncExternalStore } from 'react';

/**
 * One shared one-second clock for every disappearing-message badge.
 *
 * A single interval serves all subscribers and stops when the last badge
 * unmounts, so a long conversation never runs one timer per message and the
 * message list itself is not re-rendered on every tick.
 */
let current = Date.now();
let timer: number | null = null;
const listeners = new Set<() => void>();

function tick() {
  current = Date.now();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (timer === null) {
    current = Date.now();
    timer = window.setInterval(tick, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
  };
}

function snapshot() {
  return current;
}

export function useExpiryNow(): number {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/**
 * Countdown label. Rounds up so a badge never reads 0:00 while time remains.
 */
export function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
