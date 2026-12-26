// Cloudflare Realtime TURN. Cloudflare issues the short-lived username and
// credential itself; the API token stays on the server.
//
// Optional environment, used in place of TURN_HOST and TURN_SECRET:
//   CLOUDFLARE_TURN_KEY_ID
//   CLOUDFLARE_TURN_API_TOKEN

export const CLOUDFLARE_HOST = 'turn.cloudflare.com';

export interface Relay {
  urls: { udp: string; tcp: string; tls: string };
  username: string;
  credential: string;
}

interface Entry {
  urls?: string | string[];
  username?: string;
  credential?: string;
}

const KEY_PATTERN = /^[a-z0-9_-]{8,128}$/i;

/** Which relay addresses to offer. 443 is open on networks that block the rest. */
const URLS = {
  udp: `turn:${CLOUDFLARE_HOST}:3478?transport=udp`,
  tcp: `turn:${CLOUDFLARE_HOST}:80?transport=tcp`,
  tls: `turns:${CLOUDFLARE_HOST}:443?transport=tcp`,
};

/** Throws a message without any secret in it. */
export async function cloudflareRelay(
  keyId: string,
  token: string,
  ttlSeconds: number,
  request: typeof fetch = fetch,
): Promise<Relay> {
  if (!KEY_PATTERN.test(keyId)) throw new Error('CLOUDFLARE_TURN_KEY_ID is not a valid key id.');
  let response: Response;
  try {
    response = await request(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${keyId}/credentials/generate-ice-servers`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl: ttlSeconds }),
        signal: AbortSignal.timeout(5000),
      },
    );
  } catch {
    throw new Error('Cloudflare could not be reached.');
  }
  if (!response.ok) throw new Error(`Cloudflare refused the TURN key (${response.status}).`);

  const body = (await response.json().catch(() => null)) as { iceServers?: Entry | Entry[] } | null;
  const entry = [body?.iceServers ?? []].flat().find((item) => item.username && item.credential);
  if (!entry?.username || !entry.credential) throw new Error('Cloudflare returned no credentials.');
  return { urls: URLS, username: entry.username, credential: entry.credential };
}
