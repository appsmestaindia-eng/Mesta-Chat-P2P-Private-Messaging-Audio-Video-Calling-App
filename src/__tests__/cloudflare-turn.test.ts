import { expect, it, vi } from 'vitest';
import { cloudflareRelay } from '../../supabase/functions/turn-credentials/cloudflare';

const KEY = 'abcdef0123456789';
const answer = (body: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

it('takes the credentials from the entry that has them', async () => {
  const request = answer({
    iceServers: [
      { urls: ['stun:stun.cloudflare.com:3478'] },
      { urls: ['turn:turn.cloudflare.com:3478?transport=udp'], username: 'u', credential: 'c' },
    ],
  });
  const relay = await cloudflareRelay(KEY, 'token', 600, request);
  expect(relay).toMatchObject({ username: 'u', credential: 'c' });
  expect(relay.urls.tls).toBe('turns:turn.cloudflare.com:443?transport=tcp');
  const [url, init] = vi.mocked(request).mock.calls[0];
  expect(String(url)).toContain(`/keys/${KEY}/credentials/generate-ice-servers`);
  expect(init?.body).toBe('{"ttl":600}');
});

it('also reads a single object', async () => {
  const request = answer({ iceServers: { urls: [], username: 'u', credential: 'c' } });
  expect((await cloudflareRelay(KEY, 'token', 600, request)).username).toBe('u');
});

it('reports a refusal without showing the token', async () => {
  const failed = cloudflareRelay(KEY, 'very-secret', 600, answer({}, 401));
  await expect(failed).rejects.toThrow('401');
  await expect(failed).rejects.not.toThrow('very-secret');
});

it('refuses a key id that would change the address', async () => {
  const request = answer({});
  await expect(cloudflareRelay('../../x', 't', 600, request)).rejects.toThrow('not a valid');
  expect(request).not.toHaveBeenCalled();
});
