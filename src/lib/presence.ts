import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/db/supabase';

/**
 * One shared presence channel for the whole app.
 *
 * This is the single source of truth for "is this person online". The chat
 * header and the direct-transfer gate both read it, so they can never
 * disagree — which is exactly what used to happen when the transfer gate
 * consulted `profiles.last_seen_at` instead.
 */

type Listener = (ids: Set<string>) => void;

const CHANNEL_NAME = 'presence:online';

let channel: RealtimeChannel | null = null;
let channelUserId: string | null = null;
let online = new Set<string>();
let synced = false;
let refCount = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryDelay = 1000;
let bound = false;

const listeners = new Set<Listener>();

function publish() {
  for (const listener of listeners) listener(new Set(online));
}

function track() {
  if (!channel) return;
  void channel.track({ at: Date.now() });
}

function scheduleReconnect(userId: string) {
  if (retryTimer) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    retryDelay = Math.min(retryDelay * 2, 15000);
    connect(userId, true);
  }, retryDelay);
}

function connect(userId: string, force = false) {
  if (!force && channel && channelUserId === userId) return;

  if (channel) {
    void supabase.removeChannel(channel);
    channel = null;
  }
  channelUserId = userId;

  const next = supabase.channel(CHANNEL_NAME, {
    config: { presence: { key: userId } },
  });

  next.on('presence', { event: 'sync' }, () => {
    online = new Set(Object.keys(next.presenceState()));
    synced = true;
    publish();
  });

  next.subscribe((status) => {
    if (status === 'SUBSCRIBED') {
      retryDelay = 1000;
      track();
      return;
    }
    // Mobile browsers drop the socket when the tab is backgrounded. Rebuild
    // the channel instead of leaving a dead one in place.
    if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
      scheduleReconnect(userId);
    }
  });

  channel = next;
}

function bindLifecycle() {
  if (bound || typeof window === 'undefined') return;
  bound = true;

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !channelUserId) return;
    if (!channel || channel.state !== 'joined') {
      connect(channelUserId, true);
    } else {
      track();
    }
  });

  window.addEventListener('online', () => {
    if (channelUserId) connect(channelUserId, true);
  });
}

/** Join the shared channel. Callers must pair this with `releasePresence`. */
export function ensurePresence(userId: string) {
  bindLifecycle();
  refCount += 1;
  connect(userId);
}

export function releasePresence() {
  refCount = Math.max(0, refCount - 1);
  if (refCount > 0) return;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  if (channel) {
    void supabase.removeChannel(channel);
    channel = null;
  }
  channelUserId = null;
  online = new Set();
  synced = false;
  publish();
}

export function getOnlineIds(): Set<string> {
  return new Set(online);
}

export function isOnline(userId: string): boolean {
  return online.has(userId);
}

/** True once the channel has delivered at least one presence snapshot. */
export function presenceSynced(): boolean {
  return synced;
}

export function subscribePresence(listener: Listener): () => void {
  listeners.add(listener);
  listener(new Set(online));
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Wait for someone to appear in presence. A peer who is reconnecting after a
 * network change shows up within a second or two, so a short wait is far
 * better than failing the transfer on the first stale read.
 */
export function waitForOnline(userId: string, timeoutMs = 6000): Promise<boolean> {
  if (online.has(userId)) return Promise.resolve(true);

  return new Promise((resolve) => {
    let done = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let unsubscribe: (() => void) | null = null;

    const finish = (value: boolean) => {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      unsubscribe?.();
      resolve(value);
    };

    unsubscribe = subscribePresence((ids) => {
      if (ids.has(userId)) finish(true);
    });
    timer = setTimeout(() => finish(false), timeoutMs);
  });
}
