import { fetchSettings } from '@/services/api';
import { loadEphemeralTurnServers } from '@/lib/turnCredentials';

/**
 * Single source of truth for WebRTC ICE configuration.
 *
 * Calls and file transfer used to each carry their own copy of the STUN
 * defaults and their own `turn_servers` read, so a change in one path never
 * reached the others. Everything now resolves through here.
 */

export const DEFAULT_ICE: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
];

/** Settings key holding the primary relay list. Kept for backward compatibility. */
export const PRIMARY_ICE_KEY = 'turn_servers';

/** Settings key holding the relay list used when the primary list is empty or fails. */
export const FALLBACK_ICE_KEY = 'ice_fallback_servers';

const TURN_URL = /^turns?:/i;

function urlsOf(entry: RTCIceServer): string[] {
  const raw = entry.urls;
  if (typeof raw === 'string') return [raw];
  if (Array.isArray(raw)) return raw.filter((url): url is string => typeof url === 'string');
  return [];
}

/**
 * Drop anything the browser would reject. A TURN entry without credentials is
 * worse than no entry at all: it makes the browser attempt a relay it can never
 * authenticate, which delays the whole gathering phase.
 */
export function sanitizeIceServers(raw: unknown): RTCIceServer[] {
  if (!Array.isArray(raw)) return [];
  const out: RTCIceServer[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as RTCIceServer;
    const urls = urlsOf(entry)
      .map((url) => url.trim())
      .filter(Boolean);
    if (!urls.length) continue;
    const needsAuth = urls.some((url) => TURN_URL.test(url));
    const username = typeof entry.username === 'string' ? entry.username.trim() : '';
    const credential = typeof entry.credential === 'string' ? entry.credential.trim() : '';
    if (needsAuth && (!username || !credential)) continue;
    const next: RTCIceServer = { urls };
    if (username) next.username = username;
    if (credential) next.credential = credential;
    out.push(next);
  }
  return out;
}

export function hasTurnServer(servers: RTCIceServer[]): boolean {
  return servers.some((server) => urlsOf(server).some((url) => TURN_URL.test(url)));
}

type NetworkInformation = { type?: string };

/**
 * Carrier networks put almost every subscriber behind CGNAT, so a direct
 * candidate pair is rarely possible there and the relay list is what actually
 * carries the call. Only `connection.type` is trusted; `effectiveType` reports
 * "4g" on Wi-Fi too and would misclassify desktop users.
 */
export function isCellularNetwork(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & {
    connection?: NetworkInformation;
    mozConnection?: NetworkInformation;
    webkitConnection?: NetworkInformation;
  };
  const connection = nav.connection ?? nav.mozConnection ?? nav.webkitConnection;
  return connection?.type === 'cellular';
}

/**
 * Merge the STUN defaults with the configured relays.
 *
 * On cellular the relays are offered before STUN, because a direct path is
 * unlikely to succeed and probing it first only delays the connection. On other
 * networks STUN goes first, since a direct path is cheaper and lower latency.
 */
export function resolveIceServers(
  settings: Record<string, unknown>,
  ephemeral: RTCIceServer[] = [],
): RTCIceServer[] {
  const primary = sanitizeIceServers(settings[PRIMARY_ICE_KEY]);
  const fallback = sanitizeIceServers(settings[FALLBACK_ICE_KEY]);
  // Credentials minted by the Edge Function are the production path; the two
  // settings keys are kept as legacy overrides.
  const issued = sanitizeIceServers(ephemeral);
  const cellular = isCellularNetwork();
  const relays = cellular
    ? [...issued, ...fallback, ...primary]
    : [...primary, ...fallback, ...issued];
  return cellular ? [...relays, ...DEFAULT_ICE] : [...DEFAULT_ICE, ...relays];
}

let settingsCache: Record<string, unknown> | null = null;

/**
 * Load and resolve the ICE configuration. Asked for again before every call:
 * relay credentials expire, and an app opened before signing in got none. Only
 * what is still valid is reused, so this is normally instant.
 */
export async function loadIceServers(): Promise<RTCIceServer[]> {
  const [settings, ephemeral] = await Promise.all([
    settingsCache ??
      fetchSettings().then(
        (rows) => (settingsCache = rows),
        () => ({}) as Record<string, unknown>,
      ),
    loadEphemeralTurnServers(),
  ]);
  return resolveIceServers(settings, ephemeral);
}

/** For the start of a call, which must not hang on a slow answer. */
export function iceServersForCall(known: RTCIceServer[], waitMs = 4000): Promise<RTCIceServer[]> {
  return Promise.race([
    loadIceServers().catch(() => known),
    new Promise<RTCIceServer[]>((resolve) => setTimeout(() => resolve(known), waitMs)),
  ]);
}

export function resetIceServerCache(): void {
  settingsCache = null;
}
