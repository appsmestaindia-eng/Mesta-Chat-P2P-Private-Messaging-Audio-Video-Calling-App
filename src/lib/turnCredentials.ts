import { supabase } from '@/db/supabase';

/**
 * Ephemeral TURN credentials issued by the `turn-credentials` Edge Function.
 *
 * The permanent TURN secret lives only in the function's environment. What the
 * browser receives is a username/credential pair that expires, so nothing
 * long-lived ever reaches the client bundle.
 */

export type TurnTransport = 'udp' | 'tcp' | 'tls';

export interface TurnCredentialResponse {
  configured: boolean;
  iceServers: RTCIceServer[];
  expiresAt: number | null;
  transports: Record<TurnTransport, string> | null;
  reason?: string;
}

export interface TurnStatus {
  configured: boolean;
  host: string | null;
  secretPresent: boolean;
  secretLongEnough: boolean;
  ttlSeconds: number;
  transports: Record<TurnTransport, string> | null;
  problems: string[];
}

/** Refresh this long before expiry, so a call does not outlive its credential. */
const REFRESH_MARGIN_SECONDS = 30 * 60;

let cached: { servers: RTCIceServer[]; expiresAt: number } | null = null;
let inflight: Promise<RTCIceServer[]> | null = null;

function stillValid(expiresAt: number): boolean {
  return Math.floor(Date.now() / 1000) < expiresAt - REFRESH_MARGIN_SECONDS;
}

async function issue(): Promise<RTCIceServer[]> {
  const { data, error } = await supabase.functions.invoke('turn-credentials', {
    body: { mode: 'issue' },
  });
  if (error) throw new Error(error.message);
  const payload = data as TurnCredentialResponse | null;
  if (!payload?.configured || !Array.isArray(payload.iceServers) || !payload.expiresAt) {
    return [];
  }
  cached = { servers: payload.iceServers, expiresAt: payload.expiresAt };
  return payload.iceServers;
}

/**
 * Returns relay servers, or an empty list when the server has no TURN
 * configuration. An empty list is a normal state — the caller falls back to
 * STUN — so this never throws for a missing configuration.
 */
export async function loadEphemeralTurnServers(): Promise<RTCIceServer[]> {
  if (cached && stillValid(cached.expiresAt)) return cached.servers;
  if (inflight) return inflight;
  inflight = issue()
    .catch(() => [])
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Admin-only readiness report. Never contains the secret. */
export async function fetchTurnStatus(): Promise<TurnStatus | null> {
  const { data, error } = await supabase.functions.invoke('turn-credentials', {
    body: { mode: 'status' },
  });
  if (error) return null;
  return (data as TurnStatus | null) ?? null;
}

export function resetTurnCredentialCache(): void {
  cached = null;
  inflight = null;
}
