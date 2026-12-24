// Registers an Android FCM token against the signed-in user.
//
// The client never sends a user id. It is taken from the verified JWT, so a
// caller can only ever register a device for their own account. RLS on
// `fcm_tokens` enforces the same rule as a second line of defence, but the
// service role bypasses RLS — which is exactly why the identity has to come
// from the token here rather than from the request body.
import { createClient } from 'npm:@supabase/supabase-js@2';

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

/** FCM registration tokens are base64url-ish and may contain `:` and `-`. */
const TOKEN_PATTERN = /^[A-Za-z0-9_:\-]{20,4096}$/;

function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!jwt) return json({ error: 'Sign in before registering a device.' }, 401);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } },
  );

  const { data: userData, error: userError } = await admin.auth.getUser(jwt);
  if (userError || !userData?.user) {
    return json({ error: 'Your session has expired. Sign in again.' }, 401);
  }
  const userId = userData.user.id;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'Invalid request body.' }, 400);
  }

  const action = typeof body.action === 'string' ? body.action : 'register';

  if (action === 'status') {
    const { count } = await admin
      .from('fcm_tokens')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .is('revoked_at', null);
    return json({ ok: true, devices: count ?? 0 });
  }

  const token = typeof body.token === 'string' ? body.token.trim() : '';
  if (!token) return json({ error: 'The device did not provide an FCM token.' }, 400);
  if (!TOKEN_PATTERN.test(token)) {
    return json({ error: 'That FCM token is not valid. Reinstall the app to obtain a new one.' }, 400);
  }

  if (action === 'check') {
    const { data } = await admin
      .from('fcm_tokens')
      .select('id')
      .eq('token', token)
      .eq('user_id', userId)
      .is('revoked_at', null)
      .maybeSingle();
    return json({ ok: true, registered: Boolean(data) });
  }

  if (action === 'unregister') {
    const { error } = await admin
      .from('fcm_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .eq('token', token)
      .eq('user_id', userId)
      .is('revoked_at', null);
    if (error) return json({ error: error.message }, 500);
    return json({ ok: true });
  }

  if (action !== 'register') return json({ error: 'Unknown action.' }, 400);

  const platform = (text(body.platform, 20) ?? 'android').toLowerCase();
  if (platform !== 'android') {
    return json({ error: `Unsupported platform "${platform}".` }, 400);
  }

  // Android 5.11 and later receive push through OneSignal, which addresses the
  // user by `external_id` and needs no token. Registering a token from those
  // builds would put a device back on the retired direct-FCM band, so the
  // registration is accepted and ignored rather than stored.
  const appVersion = text(body.appVersion, 60) ?? '';
  const versionParts = appVersion.split('.').map((part) => Number.parseInt(part, 10));
  const major = Number.isFinite(versionParts[0]) ? versionParts[0] : 0;
  const minor = Number.isFinite(versionParts[1]) ? versionParts[1] : 0;
  if (major > 5 || (major === 5 && minor >= 11)) {
    return json({ ok: true, retired: true, reason: 'onesignal' });
  }

  const now = new Date().toISOString();
  const base = {
    token,
    user_id: userId,
    platform,
    last_seen_at: now,
    revoked_at: null,
  };
  const meta = {
    device_id: text(body.deviceId, 200),
    app_id: text(body.appId, 200),
    device_label: text(body.deviceLabel, 200),
    app_version: text(body.appVersion, 60),
  };
  // A re-registration that omits metadata must not erase what an earlier one
  // stored — the foreground refresh sends only the token.
  const provided = Object.fromEntries(
    Object.entries(meta).filter(([, value]) => value !== null),
  );

  // One row per user+device. FCM rotates a token whenever the app is
  // reinstalled or the token is invalidated, so the same install can present a
  // new token while its old row is still live. Retiring the superseded rows
  // keeps the table at one row per install instead of growing a row per token.
  const retireSiblings = async (keepToken: string) => {
    if (!provided.device_id) return;
    await admin
      .from('fcm_tokens')
      .update({ revoked_at: now })
      .eq('user_id', userId)
      .eq('device_id', provided.device_id)
      .neq('token', keepToken)
      .is('revoked_at', null);
  };

  const { data: existing } = await admin
    .from('fcm_tokens')
    .select('id, user_id')
    .eq('token', token)
    .maybeSingle();

  // A token belongs to an app install, not to an account. When a different user
  // signs in on the same install the row is handed over rather than duplicated —
  // `token` is unique, and the previous account must stop receiving this
  // device's notifications. Possession of the token is what authorises this.
  if (existing) {
    const { error } = await admin
      .from('fcm_tokens')
      .update({ ...base, ...provided })
      .eq('id', existing.id);
    if (error) return json({ error: error.message }, 500);
    await retireSiblings(token);
    return json({ ok: true, created: false, reassigned: existing.user_id !== userId });
  }

  // Same install, new token: move the existing row rather than inserting a
  // second one for a device that is already registered.
  if (provided.device_id) {
    const { data: sameDevice } = await admin
      .from('fcm_tokens')
      .select('id')
      .eq('user_id', userId)
      .eq('device_id', provided.device_id)
      .is('revoked_at', null)
      .order('last_seen_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (sameDevice) {
      const { error } = await admin
        .from('fcm_tokens')
        .update({ ...base, ...provided })
        .eq('id', sameDevice.id);
      if (error) return json({ error: error.message }, 500);
      await retireSiblings(token);
      return json({ ok: true, created: false, rotated: true });
    }
  }

  const { error } = await admin.from('fcm_tokens').insert({ ...base, ...meta });
  if (error) {
    // Two registrations racing on the same token: the loser updates instead.
    if (error.code === '23505') {
      const { error: retryError } = await admin
        .from('fcm_tokens')
        .update({ ...base, ...provided })
        .eq('token', token);
      if (retryError) return json({ error: retryError.message }, 500);
      return json({ ok: true, created: false });
    }
    return json({ error: error.message }, 500);
  }
  await retireSiblings(token);
  return json({ ok: true, created: true });
});
