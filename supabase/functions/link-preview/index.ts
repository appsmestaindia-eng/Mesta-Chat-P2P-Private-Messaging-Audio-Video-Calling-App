// OpenGraph metadata fetcher for link previews.
//
// Every URL reaching this function is attacker-controlled: it arrives from a chat
// message written by another user. The whole file is therefore written as if the
// URL is hostile, because it is.
//
// What this function will not do:
//   - follow a redirect without re-validating the destination
//   - connect to a private, loopback, link-local or cloud-metadata address
//   - send cookies, auth headers or any chat data to the target site
//   - execute JavaScript from the page
//   - return more than a fixed set of metadata fields

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const MAX_BYTES = 512 * 1024;
const TIMEOUT_MS = 6000;
const MAX_REDIRECTS = 3;
const RATE_LIMIT = 30;
const RATE_WINDOW_MS = 60_000;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

/** Per-instance sliding window. Warm instances share it; cold starts reset it. */
const hits = new Map<string, number[]>();

function rateLimited(userId: string): boolean {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    hits.set(userId, recent);
    return true;
  }
  recent.push(now);
  hits.set(userId, recent);
  return false;
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let out = 0;
  for (const part of parts) {
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    out = out * 256 + n;
  }
  return out;
}

const BLOCKED_V4: Array<[string, number]> = [
  ['0.0.0.0', 8], // "this" network
  ['10.0.0.0', 8], // private
  ['100.64.0.0', 10], // carrier-grade NAT
  ['127.0.0.0', 8], // loopback
  ['169.254.0.0', 16], // link-local + cloud metadata (169.254.169.254)
  ['172.16.0.0', 12], // private
  ['192.0.0.0', 24], // IETF protocol assignments
  ['192.168.0.0', 16], // private
  ['198.18.0.0', 15], // benchmarking
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4], // reserved
];

function isBlockedV4(ip: string): boolean {
  const value = ipv4ToInt(ip);
  if (value === null) return true;
  for (const [base, bits] of BLOCKED_V4) {
    const baseValue = ipv4ToInt(base);
    if (baseValue === null) continue;
    const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
    if ((value & mask) >>> 0 === (baseValue & mask) >>> 0) return true;
  }
  return false;
}

function isBlockedV6(ip: string): boolean {
  const lower = ip.toLowerCase().split('%')[0];
  if (lower === '::1' || lower === '::') return true;
  if (lower.startsWith('fe80')) return true; // link-local
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // unique local
  if (lower.startsWith('ff')) return true; // multicast
  // IPv4-mapped: ::ffff:169.254.169.254
  const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isBlockedV4(mapped[1]);
  return false;
}

function isBlockedAddress(ip: string): boolean {
  return ip.includes(':') ? isBlockedV6(ip) : isBlockedV4(ip);
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'metadata.google.internal',
  'metadata.goog',
  'instance-data',
]);

/**
 * Resolve the hostname and reject if ANY returned address is non-public.
 * Checking every record matters: a host with one public and one private A record
 * would otherwise pass and then connect to the private one.
 */
async function assertPublicHost(hostname: string): Promise<void> {
  const host = hostname.toLowerCase().replace(/\.$/, '');

  if (BLOCKED_HOSTNAMES.has(host)) throw new Error('BLOCKED_HOST');
  if (host.endsWith('.localhost') || host.endsWith('.internal') || host.endsWith('.local')) {
    throw new Error('BLOCKED_HOST');
  }

  // A literal IP in the URL never needs DNS.
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) {
    if (isBlockedAddress(host)) throw new Error('BLOCKED_ADDRESS');
    return;
  }

  let v4: string[] = [];
  let v6: string[] = [];
  try {
    v4 = await Deno.resolveDns(host, 'A');
  } catch {
    v4 = [];
  }
  try {
    v6 = await Deno.resolveDns(host, 'AAAA');
  } catch {
    v6 = [];
  }

  const all = [...v4, ...v6];
  if (all.length === 0) throw new Error('DNS_FAILED');
  if (all.some(isBlockedAddress)) throw new Error('BLOCKED_ADDRESS');
}


/**
 * YouTube serves a consent interstitial to non-browser user agents, so scraping its
 * OG tags returns nothing. The video id is enough to build the thumbnail, which
 * also means the request never reaches YouTube at all.
 */
function youtubeId(url: URL): string | null {
  const host = url.hostname.replace(/^www\./, '');
  if (host === 'youtu.be') {
    const id = url.pathname.slice(1);
    return /^[\w-]{11}$/.test(id) ? id : null;
  }
  if (host === 'youtube.com' || host === 'm.youtube.com') {
    const v = url.searchParams.get('v');
    if (v && /^[\w-]{11}$/.test(v)) return v;
    const shorts = url.pathname.match(/^\/shorts\/([\w-]{11})/);
    if (shorts) return shorts[1];
  }
  return null;
}

function validateUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('INVALID_URL');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('BAD_PROTOCOL');
  if (url.username || url.password) throw new Error('CREDENTIALS_IN_URL');
  if (!url.hostname.includes('.')) throw new Error('INVALID_HOST');
  return url;
}

/** Read at most MAX_BYTES, then stop pulling from the socket. */
async function readCapped(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return '';

  const decoder = new TextDecoder('utf-8', { fatal: false });
  let received = 0;
  let out = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    out += decoder.decode(value, { stream: true });
    if (received >= MAX_BYTES) {
      await reader.cancel();
      break;
    }
  }
  return out;
}

function decodeEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function metaContent(html: string, keys: string[]): string | null {
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // property/name may appear in either order relative to content
    const patterns = [
      new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]*content=["']([^"']*)["']`, 'i'),
      new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${escaped}["']`, 'i'),
    ];
    for (const pattern of patterns) {
      const match = html.match(pattern);
      if (match?.[1]) {
        const value = decodeEntities(match[1]).trim();
        if (value) return value;
      }
    }
  }
  return null;
}

function sanitizeImage(raw: string | null, base: URL): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw, base);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.href;
  } catch {
    return null;
  }
}

function clamp(value: string | null, max: number): string | null {
  if (!value) return null;
  const clean = value.replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Unauthorized' }, 401);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } },
  );

  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData.user) return json({ error: 'Unauthorized' }, 401);

  if (rateLimited(authData.user.id)) return json({ error: 'RATE_LIMITED' }, 429);

  let body: { url?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }

  if (!body.url || typeof body.url !== 'string' || body.url.length > 2048) {
    return json({ error: 'INVALID_URL' }, 400);
  }

  let target: URL;
  try {
    target = validateUrl(body.url);
  } catch (error) {
    return json({ error: (error as Error).message }, 400);
  }

  const videoId = youtubeId(target);
  if (videoId) {
    return json({
      url: target.href,
      domain: 'youtube.com',
      title: null,
      description: null,
      image: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
      siteName: 'YouTube',
      favicon: 'https://www.youtube.com/favicon.ico',
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    let current = target;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      await assertPublicHost(current.hostname);

      const response = await fetch(current.href, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          // Identify ourselves honestly. No cookies, no auth, no referrer.
          'User-Agent': 'MestaChatLinkPreview/1.0',
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'en',
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) return json({ error: 'BAD_REDIRECT' }, 502);
        const next = new URL(location, current);
        // Re-validate on the next loop iteration — a redirect to 169.254.169.254
        // must be caught here, not followed.
        if (next.protocol !== 'http:' && next.protocol !== 'https:') {
          return json({ error: 'BAD_REDIRECT' }, 502);
        }
        current = next;
        continue;
      }

      if (!response.ok) return json({ error: 'FETCH_FAILED', status: response.status }, 502);

      const contentType = response.headers.get('content-type') ?? '';
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
        return json({ error: 'NOT_HTML' }, 415);
      }

      const html = await readCapped(response);

      const title =
        metaContent(html, ['og:title', 'twitter:title']) ??
        clamp(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? null, 200);

      const description = clamp(
        metaContent(html, ['og:description', 'twitter:description', 'description']),
        300,
      );

      const image = sanitizeImage(
        metaContent(html, ['og:image', 'og:image:url', 'twitter:image', 'twitter:image:src']),
        current,
      );

      const siteName = clamp(metaContent(html, ['og:site_name']), 100);
      const favicon = sanitizeImage(
        html.match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]*href=["']([^"']+)["']/i)?.[1] ?? null,
        current,
      );

      return json({
        url: current.href,
        domain: current.hostname,
        title,
        description,
        image,
        siteName,
        favicon,
      });
    }

    return json({ error: 'TOO_MANY_REDIRECTS' }, 502);
  } catch (error) {
    const message = (error as Error).message;
    if (message === 'BLOCKED_ADDRESS' || message === 'BLOCKED_HOST') {
      return json({ error: 'BLOCKED_DESTINATION' }, 403);
    }
    if ((error as Error).name === 'AbortError') return json({ error: 'TIMEOUT' }, 504);
    return json({ error: 'FETCH_FAILED' }, 502);
  } finally {
    clearTimeout(timer);
  }
});
