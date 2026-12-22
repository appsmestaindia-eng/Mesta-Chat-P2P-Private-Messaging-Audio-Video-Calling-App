// Registers a provider-scoped push token against the signed-in user.
//
// The client never sends a user id; it is taken from the verified JWT. A token
// belongs to an app install, so a different user signing in on the same install
// reassigns the existing row instead of creating a duplicate.
//
// WebToApp tokens are stored here, never in `fcm_tokens`: that table feeds an
// FCM HTTP v1 sender which cannot deliver to a WebToApp token.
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

const PROVIDERS = new Set(['webtoapp', 'fcm', 'webpush']);

/** WebToApp tokens are opaque long strings; FCM tokens are base64url-ish. */
const TOKEN_PATTERN = /^[A-Za-z0-9_\-:.]{16,4096}$/;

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
  const provider = typeof body.provider === 'string' ? body.provider : 'webtoapp';

  if (!PROVIDERS.has(provider)) {
    return json({ error: 'Unknown push provider.' }, 400);
  }

  if (action === 'status') {
    const { count, error } = await admin
      .from('push_devices')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('provider', provider)
      .is('revoked_at', null);
    if (error) return json({ error: error.message }, 500);
    return json({ ok: true, provider, devices: count ?? 0 });
  }

  const token = text(body.token, 4096);
  if (!token || !TOKEN_PATTERN.test(token)) {
    return json({ error: 'A valid push token is required.' }, 400);
  }

  if (action === 'check') {
    const { data } = await admin
      .from('push_devices')
      .select('id')
      .eq('provider', provider)
      .eq('token', token)
      .eq('user_id', userId)
      .is('revoked_at', null)
      .maybeSingle();
    return json({ ok: true, registered: Boolean(data) });
  }

  if (action === 'unregister') {
    const { error } = await admin
      .from('push_devices')
      .update({ revoked_at: new Date().toISOString() })
      .eq('provider', provider)
      .eq('token', token)
      .eq('user_id', userId)
      .is('revoked_at', null);
    if (error) return json({ error: error.message }, 500);
    return json({ ok: true });
  }

  if (action !== 'register') {
    return json({ error: 'Unknown action.' }, 400);
  }

  const metadata = {
    platform: text(body.platform, 32),
    device_id: text(body.deviceId, 128),
    app_id: text(body.appId, 128),
    app_version: text(body.appVersion, 64),
  };

  const { data: existing } = await admin
    .from('push_devices')
    .select('id, user_id')
    .eq('provider', provider)
    .eq('token', token)
    .maybeSingle();

  if (existing) {
    // Merge only the metadata that was actually provided, so a token-only
    // refresh cannot blank out device_id or app_id.
    const patch: Record<string, unknown> = {
      user_id: userId,
      last_seen_at: new Date().toISOString(),
      revoked_at: null,
    };
    for (const [key, value] of Object.entries(metadata)) {
      if (value !== null) patch[key] = value;
    }
    const { error } = await admin.from('push_devices').update(patch).eq('id', existing.id);
    if (error) return json({ error: error.message }, 500);
    return json({ ok: true, created: false, reassigned: existing.user_id !== userId });
  }

  const { error } = await admin.from('push_devices').insert({
    user_id: userId,
    provider,
    token,
    ...metadata,
  });
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true, created: true });
});
