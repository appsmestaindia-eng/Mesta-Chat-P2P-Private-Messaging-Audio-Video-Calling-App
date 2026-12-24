import { decryptMessage, encryptMessage } from '@/lib/e2ee';

/**
 * A location message is an ordinary E2EE message whose plaintext happens to be
 * JSON. It travels through the same conversation key, the same ciphertext
 * column and the same delivery path as a text message — there is no second
 * encryption system, and no coordinate is ever written in the clear.
 */
export interface LocationPayload {
  lat: number;
  lng: number;
  /** Optional human label the sender typed or that reverse geocoding supplied. */
  name?: string;
  /** Metres of horizontal accuracy reported by the device. */
  accuracy?: number;
  /** Present on a live-location message; groups every update of one session. */
  liveId?: string;
  /** ISO timestamp when the live session stops. Absent on a static pin. */
  liveUntil?: string;
}

export const LIVE_DURATIONS = [
  { label: '15 minutes', minutes: 15 },
  { label: '1 hour', minutes: 60 },
  { label: '8 hours', minutes: 480 },
] as const;

export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

export function isLive(payload: LocationPayload): boolean {
  return Boolean(payload.liveId && payload.liveUntil);
}

export function liveRemainingMs(payload: LocationPayload): number {
  if (!payload.liveUntil) return 0;
  return Math.max(0, new Date(payload.liveUntil).getTime() - Date.now());
}

export function formatRemaining(ms: number): string {
  if (ms <= 0) return 'ended';
  const totalMinutes = Math.ceil(ms / 60_000);
  if (totalMinutes < 60) return `${totalMinutes} min left`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes ? `${hours} h ${minutes} min left` : `${hours} h left`;
}

export async function encryptLocation(
  conversationId: string,
  payload: LocationPayload,
): Promise<{ ciphertext: string; iv: string }> {
  return encryptMessage(conversationId, JSON.stringify(payload));
}

/**
 * Returns null rather than throwing: a member who was removed from a group no
 * longer holds the key, and a bubble that cannot decrypt must degrade to a
 * placeholder instead of breaking the message list.
 */
export async function decryptLocation(
  conversationId: string,
  ciphertext: string,
  iv: string,
): Promise<LocationPayload | null> {
  try {
    const plain = await decryptMessage(conversationId, ciphertext, iv);
    const parsed = JSON.parse(plain) as LocationPayload;
    if (typeof parsed?.lat !== 'number' || typeof parsed?.lng !== 'number') return null;
    if (!Number.isFinite(parsed.lat) || !Number.isFinite(parsed.lng)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Wraps the browser/WebView geolocation API in a promise with a hard timeout. */
export function getCurrentPosition(timeoutMs = 12_000): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('This device does not expose a location sensor.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: timeoutMs,
      maximumAge: 0,
    });
  });
}

export function describeGeolocationError(error: unknown): string {
  const code = (error as GeolocationPositionError | undefined)?.code;
  if (code === 1) return 'Location permission was denied. Allow it in your device settings.';
  if (code === 2) return 'Your location is unavailable right now. Try picking a point on the map.';
  if (code === 3) return 'Getting your location timed out. Try again or pick a point on the map.';
  return 'Could not read your location. Try again or pick a point on the map.';
}

/**
 * The active live session for a conversation, kept on the sender's device only.
 * It is never uploaded: the server learns nothing about which sessions are
 * running, and a reload can resume broadcasting without a round trip.
 */
export interface LiveSession {
  liveId: string;
  liveUntil: string;
  name?: string;
  /**
   * The single chat message this session owns. Every later fix rewrites this
   * row instead of inserting a new one, which is what keeps a live share to one
   * bubble for its whole lifetime.
   */
  messageId: string;
}

// Custom events for chat interface coordination
export const LIVE_LOCATION_SESSION_EVENT = 'mesta:live-location-session';
export const LIVE_LOCATION_DIALOG_EVENT = 'mesta:live-location-dialog';

const sessionKey = (conversationId: string) => `mesta:live:${conversationId}`;

export function notifyLiveSessionChanged(conversationId: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(LIVE_LOCATION_SESSION_EVENT, { detail: { conversationId } }),
    );
  }
}

export function notifyLiveLocationDialogState(isOpen: boolean) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(LIVE_LOCATION_DIALOG_EVENT, { detail: { open: isOpen } }),
    );
  }
}


export function readLiveSession(conversationId: string): LiveSession | null {
  try {
    const raw = localStorage.getItem(sessionKey(conversationId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LiveSession;
    if (!parsed?.liveId || !parsed?.liveUntil || !parsed?.messageId) return null;
    if (new Date(parsed.liveUntil).getTime() <= Date.now()) {
      localStorage.removeItem(sessionKey(conversationId));
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeLiveSession(conversationId: string, session: LiveSession): void {
  try {
    localStorage.setItem(sessionKey(conversationId), JSON.stringify(session));
    notifyLiveSessionChanged(conversationId);
  } catch {
    // Storage can be unavailable in private mode; broadcasting still works for
    // this page load, it just will not survive a reload.
  }
}

export function clearLiveSession(conversationId: string): void {
  try {
    localStorage.removeItem(sessionKey(conversationId));
    notifyLiveSessionChanged(conversationId);
  } catch {
    // ignore
  }
}
