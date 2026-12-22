import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildFcmMessage,
  channelForCategory,
  isDeadToken,
  normalizePrivateKey,
  parseServiceAccount,
} from '../../supabase/functions/_shared/fcm';

const hoisted = vi.hoisted(() => ({
  invoke: vi.fn(),
}));

vi.mock('@/db/supabase', () => ({
  supabase: {
    functions: { invoke: hoisted.invoke },
  },
}));

import {
  fcmSupported,
  registerFcmToken,
  startFcmTokenSync,
  unregisterFcmToken,
} from '@/lib/fcm';

const SERVICE_ACCOUNT = JSON.stringify({
  project_id: 'mesta-chat',
  client_email: 'firebase@mesta-chat.iam.gserviceaccount.com',
  private_key: '-----BEGIN PRIVATE KEY-----\nMIIE\n-----END PRIVATE KEY-----\n',
});

beforeEach(() => {
  hoisted.invoke.mockReset().mockResolvedValue({ data: { ok: true, created: true }, error: null });
});

afterEach(() => {
  delete (window as unknown as { MestaNative?: unknown }).MestaNative;
});

describe('service account parsing', () => {
  it('accepts a console download', () => {
    expect(parseServiceAccount(SERVICE_ACCOUNT)).toEqual({
      projectId: 'mesta-chat',
      clientEmail: 'firebase@mesta-chat.iam.gserviceaccount.com',
      privateKey: '-----BEGIN PRIVATE KEY-----\nMIIE\n-----END PRIVATE KEY-----\n',
    });
  });

  it('rejects malformed JSON', () => {
    expect(parseServiceAccount('{not json')).toBeNull();
  });

  it('rejects a missing private key', () => {
    expect(
      parseServiceAccount(JSON.stringify({ project_id: 'p', client_email: 'e' })),
    ).toBeNull();
  });

  it('rejects a key that is not a PEM private key', () => {
    expect(
      parseServiceAccount(
        JSON.stringify({ project_id: 'p', client_email: 'e', private_key: 'hunter2' }),
      ),
    ).toBeNull();
  });

  it('rejects empty input', () => {
    expect(parseServiceAccount(null)).toBeNull();
  });
});

describe('FCM message building', () => {
  const base = {
    token: 'device-token',
    title: 'Ada',
    body: 'Hello',
    data: { url: '/app/chats/1' },
    channelId: 'mesta_messages',
    priority: 'high' as const,
    ttlSeconds: 3600,
    visibility: 'public' as const,
  };

  it('targets the device token and carries the deep link', () => {
    const message = buildFcmMessage(base);
    expect(message.message.token).toBe('device-token');
    expect(message.message.data.url).toBe('/app/chats/1');
    expect(message.message.android.priority).toBe('high');
    expect(message.message.android.ttl).toBe('3600s');
  });

  it('sends a data-only message so the app can draw its own notification', () => {
    const message = buildFcmMessage(base) as unknown as {
      message: Record<string, unknown> & { android: Record<string, unknown> };
    };
    expect(message.message.notification).toBeUndefined();
    expect(message.message.android.notification).toBeUndefined();
    expect(message.message.android.priority).toBe('high');
  });

  it('keeps every data value a string', () => {
    const message = buildFcmMessage(base);
    for (const value of Object.values(message.message.data)) {
      expect(typeof value).toBe('string');
    }
  });

  it('routes calls to the ring channel', () => {
    expect(channelForCategory('audio_calls')).toBe('mesta_calls');
    expect(channelForCategory('video_calls')).toBe('mesta_calls');
    expect(channelForCategory('messages')).toBe('mesta_messages');
  });

  it('never emits a negative ttl', () => {
    expect(buildFcmMessage({ ...base, ttlSeconds: -5 }).message.android.ttl).toBe('0s');
  });
});

describe('dead token detection', () => {
  it('treats 404 as dead', () => {
    expect(isDeadToken(404, '')).toBe(true);
  });

  it('treats UNREGISTERED as dead', () => {
    expect(isDeadToken(400, '{"error":{"status":"INVALID_ARGUMENT","message":"UNREGISTERED"}}')).toBe(true);
  });

  it('does not retire a token on a transient failure', () => {
    expect(isDeadToken(503, 'unavailable')).toBe(false);
    expect(isDeadToken(429, 'quota')).toBe(false);
  });
});

describe('private key normalization', () => {
  const body = 'MIIEvQIBADANBgkqhkiG9w0BAQEFAASC';

  it('keeps a real PEM intact', () => {
    const pem = `-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----\n`;
    expect(normalizePrivateKey(pem)).toBe(pem);
  });

  it('converts literal backslash-n sequences', () => {
    const escaped = `-----BEGIN PRIVATE KEY-----\\n${body}\\n-----END PRIVATE KEY-----\\n`;
    expect(normalizePrivateKey(escaped)).toBe(
      `-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----\n`,
    );
  });

  it('unwraps a whole service-account JSON pasted into the key field', () => {
    const json = JSON.stringify({
      project_id: 'p',
      private_key: `-----BEGIN PRIVATE KEY-----\\n${body}\\n-----END PRIVATE KEY-----\\n`,
    });
    const normalized = normalizePrivateKey(json);
    expect(normalized.startsWith('-----BEGIN PRIVATE KEY-----')).toBe(true);
    expect(normalized).toContain(body);
  });

  it('strips wrapping quotes', () => {
    const quoted = `"-----BEGIN PRIVATE KEY-----\\n${body}\\n-----END PRIVATE KEY-----\\n"`;
    expect(normalizePrivateKey(quoted)).toContain(body);
  });

  it('rejects text that is not a key', () => {
    expect(normalizePrivateKey('hunter2')).toBe('');
    expect(normalizePrivateKey('')).toBe('');
    expect(normalizePrivateKey(null)).toBe('');
  });
});

describe('device registration', () => {
  it('reports no support without a bridge', () => {
    expect(fcmSupported()).toBe(false);
  });

  it('reports support when the bridge exposes a token getter', () => {
    (window as unknown as { MestaNative: unknown }).MestaNative = { getFcmToken: () => 'abc' };
    expect(fcmSupported()).toBe(true);
  });

  it('registers through the backend without ever naming a user', async () => {
    (window as unknown as { MestaNative: unknown }).MestaNative = {
      getFcmToken: () => 'abc',
      getDeviceId: () => 'install-1',
      getAppId: () => 'com.mesta.chat',
      getAppVersion: () => '1.0.0',
    };
    const result = await registerFcmToken();
    expect(result).toEqual({ ok: true, created: true });

    const [name, options] = hoisted.invoke.mock.calls[0];
    expect(name).toBe('fcm-register');
    expect(options.body.action).toBe('register');
    expect(options.body.token).toBe('abc');
    expect(options.body.deviceId).toBe('install-1');
    expect(options.body.appId).toBe('com.mesta.chat');
    expect(options.body).not.toHaveProperty('userId');
    expect(options.body).not.toHaveProperty('user_id');
  });

  it('asks for notification permission before reading the token', async () => {
    const request = vi.fn(() => false);
    (window as unknown as { MestaNative: unknown }).MestaNative = {
      getFcmToken: () => 'abc',
      requestNotificationPermission: request,
    };
    const result = await registerFcmToken();
    expect(request).toHaveBeenCalledOnce();
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('permission');
    expect(hoisted.invoke).not.toHaveBeenCalled();
  });

  it('fails cleanly when Firebase has not issued a token yet', async () => {
    (window as unknown as { MestaNative: unknown }).MestaNative = { getFcmToken: () => null };
    const result = await registerFcmToken();
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('no-token');
    expect(hoisted.invoke).not.toHaveBeenCalled();
  });

  it('surfaces the server message instead of a generic failure', async () => {
    (window as unknown as { MestaNative: unknown }).MestaNative = { getFcmToken: () => 'abc' };
    hoisted.invoke.mockResolvedValue({
      data: null,
      error: {
        message: 'Edge Function returned a non-2xx status code',
        context: new Response(JSON.stringify({ error: 'That FCM token is not valid.' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        }),
      },
    });
    const result = await registerFcmToken();
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('server');
    expect(result.error).toBe('That FCM token is not valid.');
  });

  it('revokes the token and deletes it on the device at sign-out', async () => {
    const remove = vi.fn(() => true);
    (window as unknown as { MestaNative: unknown }).MestaNative = {
      getFcmToken: () => 'abc',
      deleteFcmToken: remove,
    };
    await unregisterFcmToken();
    expect(hoisted.invoke).toHaveBeenCalledWith('fcm-register', {
      body: { action: 'unregister', token: 'abc' },
    });
    expect(remove).toHaveBeenCalledOnce();
  });

  it('follows a token refresh', async () => {
    const holder: { refresh: ((token: string) => void) | null } = { refresh: null };
    (window as unknown as { MestaNative: unknown }).MestaNative = {
      getFcmToken: () => 'first',
      onTokenRefresh: (callback: (token: string) => void) => {
        holder.refresh = callback;
      },
    };
    const stop = startFcmTokenSync();
    await Promise.resolve();
    expect(hoisted.invoke).toHaveBeenCalledTimes(1);

    holder.refresh?.('second');
    await Promise.resolve();
    expect(hoisted.invoke).toHaveBeenCalledTimes(2);
    expect(hoisted.invoke.mock.calls[1][1].body.token).toBe('second');
    stop();
  });

  it('does nothing in a browser', () => {
    const stop = startFcmTokenSync();
    expect(hoisted.invoke).not.toHaveBeenCalled();
    stop();
  });
});
