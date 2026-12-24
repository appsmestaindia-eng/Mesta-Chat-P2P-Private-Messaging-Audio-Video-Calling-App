import { useEffect } from 'react';
import { updateLocationMessage } from '@/services/api';
import {
  LIVE_LOCATION_SESSION_EVENT,
  clearLiveSession,
  encryptLocation,
  getCurrentPosition,
  readLiveSession,
} from '@/lib/location';

interface LiveLocationBroadcasterProps {
  conversationId: string;
}

/** How often an active session pushes a fresh fix. */
const UPDATE_INTERVAL_MS = 30_000;

/**
 * A fix is only sent when the device moved at least this far, or when the new
 * fix is meaningfully more accurate than the last one sent. Without it a
 * stationary phone rewrote the same coordinates every 30 seconds.
 */
const MIN_MOVE_METERS = 15;

/** Great-circle distance in metres. */
function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Broadcasts an active live-location session.
 *
 * It only runs while a session exists on this device and has not expired, and
 * it stops the moment either becomes false. There is no background tracking:
 * the interval lives and dies with this component, and every tick re-checks the
 * deadline before touching the GPS.
 */
export function LiveLocationBroadcaster({ conversationId }: LiveLocationBroadcasterProps) {
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;
    // Last fix actually written to the server, used to skip stationary ticks.
    let lastSent: { lat: number; lng: number; accuracy: number } | null = null;

    const stop = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };

    const tick = async () => {
      if (cancelled) return;
      const session = readLiveSession(conversationId);
      if (!session) {
        // Expired or stopped elsewhere — the registry already cleaned itself up.
        stop();
        return;
      }
      try {
        const pos = await getCurrentPosition(10_000);
        if (cancelled) return;
        // Re-read after the async fix: the user may have stopped sharing while
        // the GPS was resolving, and a late update must not resurrect it.
        const still = readLiveSession(conversationId);
        if (!still || still.liveId !== session.liveId) return;

        const next = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        };

        // Nothing meaningful changed: same place, no better accuracy. Sending
        // it again would only churn the row and wake every recipient.
        if (
          lastSent &&
          distanceMeters(lastSent, next) < MIN_MOVE_METERS &&
          next.accuracy >= lastSent.accuracy * 0.8
        ) {
          return;
        }

        const { ciphertext, iv } = await encryptLocation(conversationId, {
          lat: next.lat,
          lng: next.lng,
          accuracy: next.accuracy,
          name: session.name,
          liveId: session.liveId,
          liveUntil: session.liveUntil,
        });
        // Rewrite the one message this session owns. Inserting here is what
        // used to produce a new bubble every tick.
        await updateLocationMessage(session.messageId, ciphertext, iv);
        lastSent = next;
      } catch {
        // A denied permission or a lost fix skips this tick. The session stays
        // alive until its deadline so a transient failure does not end sharing.
      }
    };

    const startTimer = () => {
      stop();
      const session = readLiveSession(conversationId);
      if (session) {
        void tick();
        timer = setInterval(() => void tick(), UPDATE_INTERVAL_MS);
      }
    };

    startTimer();

    // Timers are throttled or frozen while the page is hidden. Coming back to
    // the foreground must push a fresh fix at once instead of waiting out the
    // remainder of the interval.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void tick();
    };
    document.addEventListener('visibilitychange', onVisible);

    // Listen for storage writes/clears in the current window or across tabs
    const onSessionChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ conversationId?: string }>;
      if (!customEvent.detail || customEvent.detail.conversationId === conversationId) {
        startTimer();
      }
    };
    window.addEventListener(LIVE_LOCATION_SESSION_EVENT, onSessionChange);

    // Another tab or the stop button can end the session; re-check on focus.
    const onFocus = () => {
      if (!readLiveSession(conversationId)) {
        stop();
        clearLiveSession(conversationId);
      } else if (!timer) {
        startTimer();
      }
    };
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      stop();
      window.removeEventListener(LIVE_LOCATION_SESSION_EVENT, onSessionChange);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [conversationId]);

  return null;
}
