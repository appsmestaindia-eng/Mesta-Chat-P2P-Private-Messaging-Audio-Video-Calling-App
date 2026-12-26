// Mints short-lived TURN credentials for the calling client.
//
// The permanent TURN secret never leaves this function. The client receives a
// username/credential pair that coturn validates against the same shared secret
// and that stops working when it expires, so a leaked credential is worthless
// after the TTL.
//
// This implements coturn's `use-auth-secret` scheme (also used by Cloudflare
// Calls and most hosted TURN providers):
//   username   = "<expiry-unix-seconds>:<user-id>"
//   credential = base64(HMAC-SHA1(secret, username))
//
// Cloudflare can be used instead: see cloudflare.ts.
//
// Required environment:
//   TURN_HOST          relay hostname, e.g. turn.example.com
//   TURN_SECRET        the shared secret configured on the TURN server
// Optional:
//   TURN_PORT          plain TURN port, default 3478
//   TURN_TLS_PORT      TURNS port, default 5349
//   TURN_TTL_SECONDS   credential lifetime, default 3600
import { createClient } from 'npm:@supabase/supabase-js@2';
import { CLOUDFLARE_HOST, cloudflareRelay, type Relay } from './cloudflare.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

/** A hostname only. Anything else would let a bad env value inject a URL. */
const HOST_PATTERN = /^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?$/i;

function envInt(name: string, fallback: number): number {
  const raw = Deno.env.get(name);
  const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN;
  return Number.isFinite(parsed) && parsed > 0 && parsed < 65536 ? parsed : fallback;
}

function base64(bytes: ArrayBuffer): string {
  let binary = '';
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function mintCredential(secret: string, username: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(username));
  return base64(signature);
}

type Transport = 'udp' | 'tcp' | 'tls';

function buildUrls(host: string, port: number, tlsPort: number): Record<Transport, string> {
  return {
    udp: `turn:${host}:${port}?transport=udp`,
    tcp: `turn:${host}:${port}?transport=tcp`,
    tls: `turns:${host}:${tlsPort}?transport=tcp`,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!jwt) return json({ error: 'Sign in before requesting relay credentials.' }, 401);

  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const anon = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!url || !anon || !service) return json({ error: 'Server is not configured.' }, 500);

  const asUser = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userError } = await asUser.auth.getUser(jwt);
  const user = userData?.user;
  if (userError || !user) return json({ error: 'Your session has expired.' }, 401);

  let body: { mode?: unknown } = {};
  try {
    body = (await req.json()) as { mode?: unknown };
  } catch {
    body = {};
  }
  const mode = body.mode === 'status' ? 'status' : 'issue';

  const host = (Deno.env.get('TURN_HOST') ?? '').trim();
  const secret = (Deno.env.get('TURN_SECRET') ?? '').trim();
  const port = envInt('TURN_PORT', 3478);
  const tlsPort = envInt('TURN_TLS_PORT', 5349);
  const ttl = envInt('TURN_TTL_SECONDS', 3600);

  const hostValid = HOST_PATTERN.test(host);
  const configured = hostValid && secret.length >= 16;

  // Cloudflare comes first when its key is set. If it fails, a configured
  // TURN_HOST still serves the call.
  const cfKey = (Deno.env.get('CLOUDFLARE_TURN_KEY_ID') ?? '').trim();
  const cfToken = (Deno.env.get('CLOUDFLARE_TURN_API_TOKEN') ?? '').trim();
  let relay: Relay | null = null;
  let cfProblem: string | null = null;
  // The app keeps these for as long as they last, and a relayed call stops when
  // they expire. Cloudflare allows at most 48 hours.
  const cfTtl = envInt('TURN_TTL_SECONDS', 86_400);
  const cfExpiresAt = Math.floor(Date.now() / 1000) + cfTtl;
  if (cfKey && cfToken) {
    try {
      relay = await cloudflareRelay(cfKey, cfToken, cfTtl);
    } catch (error) {
      cfProblem = error instanceof Error ? error.message : 'Cloudflare failed.';
      console.error('cloudflare turn', cfProblem);
    }
  } else if (cfKey || cfToken) {
    cfProblem = `${cfKey ? 'CLOUDFLARE_TURN_API_TOKEN' : 'CLOUDFLARE_TURN_KEY_ID'} is not set.`;
  }

  // Status is an admin-only readiness report. It never returns the secret, only
  // whether one exists and which transports the host will serve.
  if (mode === 'status') {
    const admin = createClient(url, service, { auth: { persistSession: false } });
    const { data: profile } = await admin
      .from('profiles')
      .select('is_super_admin')
      .eq('id', user.id)
      .maybeSingle();
    if (!profile?.is_super_admin) return json({ error: 'Not permitted.' }, 403);

    if (relay) {
      return json({
        configured: true,
        host: CLOUDFLARE_HOST,
        secretPresent: true,
        secretLongEnough: true,
        ttlSeconds: cfTtl,
        transports: relay.urls,
        problems: [],
      });
    }

    return json({
      configured,
      host: hostValid ? host : null,
      secretPresent: secret.length > 0,
      secretLongEnough: secret.length >= 16,
      ttlSeconds: ttl,
      transports: configured ? buildUrls(host, port, tlsPort) : null,
      problems: [
        ...(cfProblem ? [cfProblem] : []),
        ...(hostValid ? [] : ['TURN_HOST is missing or is not a bare hostname.']),
        ...(secret.length === 0 ? ['TURN_SECRET is not set.'] : []),
        ...(secret.length > 0 && secret.length < 16
          ? ['TURN_SECRET is shorter than 16 characters. Use the full shared secret.']
          : []),
      ],
    });
  }

  if (relay) {
    const { urls, username, credential } = relay;
    return json({
      configured: true,
      expiresAt: cfExpiresAt,
      ttlSeconds: cfTtl,
      transports: urls,
      iceServers: [urls.udp, urls.tcp, urls.tls].map((item) => ({ urls: item, username, credential })),
    });
  }

  // Not configured is a normal state, not an error: the client falls back to
  // STUN and the call still works on open networks.
  if (!configured) {
    return json({
      configured: false,
      iceServers: [],
      expiresAt: null,
      transports: null,
      reason: 'Relay credentials are not configured on the server.',
    });
  }

  const expiresAt = Math.floor(Date.now() / 1000) + ttl;
  const username = `${expiresAt}:${user.id}`;
  const credential = await mintCredential(secret, username);
  const urls = buildUrls(host, port, tlsPort);

  // One entry per transport. The browser tries them in order, so UDP comes
  // first (lowest latency), then TCP, then TLS on 443/5349 for networks that
  // block everything except HTTPS.
  return json({
    configured: true,
    expiresAt,
    ttlSeconds: ttl,
    transports: urls,
    iceServers: [
      { urls: urls.udp, username, credential },
      { urls: urls.tcp, username, credential },
      { urls: urls.tls, username, credential },
    ],
  });
});
