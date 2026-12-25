import './idb-setup';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/db/supabase', () => ({
  supabase: { from: () => ({ upsert: async () => ({ error: null }) }) },
}));

import { callResend } from '../../supabase/functions/_shared/resend';

declare global {
  // eslint-disable-next-line no-var
  var Deno: { env: { get: (key: string) => string | undefined } };
}

const env: Record<string, string> = {};
globalThis.Deno = { env: { get: (k: string) => env[k] } };

describe('Resend without MeDo', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete env.RESEND_API_KEY;
  });

  it('reports a missing key instead of calling out', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    globalThis.Deno = { env: { get: (k: string) => env[k] } };
    expect(await callResend('send-email', {})).toMatchObject({ ok: false, code: 'CONNECTION_REQUIRED' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends to Resend with the project key and returns the message id', async () => {
    env.RESEND_API_KEY = 'test-key';
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: 'm1' })));
    vi.stubGlobal('fetch', fetchMock);
    expect(await callResend('send-email', { to: ['a@b.co'] })).toEqual({ ok: true, data: { id: 'm1' } });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer test-key');
  });

  it('turns a provider refusal into a failure', async () => {
    env.RESEND_API_KEY = 'test-key';
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ name: 'x', message: 'no' }), { status: 403 }));
    expect(await callResend('send-email', {})).toMatchObject({ ok: false, status: 502 });
  });
});

describe('keys of the old backend', () => {
  it('survive registering again and come back for the old account', async () => {
    localStorage.setItem('sb-pvpgocyxkflhfmpjxkbz-auth-token', JSON.stringify({ user: { id: 'old-id' } }));
    vi.resetModules();
    const first = await (await import('@/lib/e2ee')).ensureDevice('old-id');
    vi.resetModules();
    const fresh = await (await import('@/lib/e2ee')).ensureDevice('new-id');
    expect(fresh.deviceId).not.toBe(first.deviceId);
    vi.resetModules();
    const back = await (await import('@/lib/e2ee')).ensureDevice('old-id');
    expect(back.deviceId).toBe(first.deviceId);
    expect(back.publicJwk).toEqual(first.publicJwk);
  });
});
