import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  buildFcmMessage,
  isDeadToken,
  normalizePrivateKey,
  parseServiceAccount,
} from '../_shared/fcm.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function base64url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToDer(pem: string): Uint8Array {
  const body = pem
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\s+/g, '');
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** True when the PEM actually imports as a PKCS#8 signing key. */
async function keyImports(pem: string): Promise<boolean> {
  try {
    await crypto.subtle.importKey(
      'pkcs8',
      pemToDer(pem),
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    return true;
  } catch {
    return false;
  }
}

async function accessToken(clientEmail: string, privateKey: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(new TextEncoder().encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const claim = base64url(
    new TextEncoder().encode(
      JSON.stringify({
        iss: clientEmail,
        scope: 'https://www.googleapis.com/auth/firebase.messaging',
        aud: 'https://oauth2.googleapis.com/token',
        iat: now,
        exp: now + 3600,
      }),
    ),
  );
  const unsigned = `${header}.${claim}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToDer(privateKey),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(unsigned),
  );
  const jwt = `${unsigned}.${base64url(new Uint8Array(signature))}`;

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  const payload = (await response.json()) as { access_token?: string; error_description?: string };
  if (!response.ok || !payload.access_token) {
    throw new Error(payload.error_description ?? `Token exchange failed (${response.status})`);
  }
  return payload.access_token;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  const authHeader = req.headers.get('Authorization') ?? '';
  const jwt = authHeader.replace(/^Bearer\s+/i, '');
  if (!jwt) return json({ error: 'unauthorized' }, 401);

  const { data: userData, error: userError } = await admin.auth.getUser(jwt);
  if (userError || !userData.user) return json({ error: 'unauthorized' }, 401);

  const { data: profile } = await admin
    .from('profiles')
    .select('is_super_admin')
    .eq('id', userData.user.id)
    .maybeSingle();
  if (profile?.is_super_admin !== true) return json({ error: 'forbidden' }, 403);

  const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
  const action = typeof body.action === 'string' ? body.action : 'get';

  const { data: row } = await admin
    .from('fcm_credentials')
    .select('enabled, project_id, client_email, private_key, updated_at')
    .eq('id', true)
    .maybeSingle();

  if (action === 'get') {
    const { count } = await admin
      .from('fcm_tokens')
      .select('id', { count: 'exact', head: true })
      .is('revoked_at', null);
    return json({
      enabled: row?.enabled === true,
      projectId: row?.project_id ?? '',
      clientEmail: row?.client_email ?? '',
      hasPrivateKey: Boolean(row?.private_key),
      updatedAt: row?.updated_at ?? null,
      activeTokens: count ?? 0,
    });
  }

  if (action === 'save') {
    const enabled = body.enabled === true;
    const projectId = typeof body.projectId === 'string' ? body.projectId.trim() : '';
    const clientEmail = typeof body.clientEmail === 'string' ? body.clientEmail.trim() : '';
    const pastedKey = typeof body.privateKey === 'string' ? body.privateKey.trim() : '';

    // An empty key field means "keep the stored one" — the UI never receives it
    // back, so it cannot echo it. A non-empty field that does not normalize is a
    // mistake worth reporting rather than silently ignoring.
    let nextKey = row?.private_key ?? '';
    if (pastedKey) {
      const normalized = normalizePrivateKey(pastedKey);
      if (!normalized) {
        return json(
          {
            error:
              'The private key could not be read. Paste the private_key value from the service account JSON, or the whole JSON file.',
          },
          400,
        );
      }
      nextKey = normalized;
    }

    if (enabled) {
      if (!projectId || !clientEmail) {
        return json({ error: 'Project ID and client email are required to enable FCM.' }, 400);
      }
      if (!nextKey) {
        return json(
          { error: 'A private key is required to enable FCM. Paste it and save again.' },
          400,
        );
      }
      if (!(await keyImports(nextKey))) {
        return json(
          {
            error:
              'The private key is not a valid PKCS#8 key. Copy the private_key value from the service account JSON exactly.',
          },
          400,
        );
      }
    }

    const updatedAt = new Date().toISOString();
    const { error } = await admin.from('fcm_credentials').upsert({
      id: true,
      enabled,
      project_id: projectId || null,
      client_email: clientEmail || null,
      private_key: nextKey || null,
      updated_at: updatedAt,
      updated_by: userData.user.id,
    });
    if (error) return json({ error: error.message }, 500);
    return json({ ok: true, enabled, hasPrivateKey: Boolean(nextKey), updatedAt });
  }

  if (action === 'test') {
    if (row?.enabled !== true) {
      return json({ error: 'Enable FCM and save the configuration before sending a test.' }, 400);
    }
    const account = parseServiceAccount(
      JSON.stringify({
        project_id: row?.project_id,
        client_email: row?.client_email,
        private_key: row?.private_key,
      }),
    );
    if (!account) return json({ error: 'FCM credentials are incomplete.' }, 400);

    const title = (
      typeof body.title === 'string' && body.title.trim() ? body.title.trim() : 'Mesta Chat test'
    ).slice(0, 120);
    const message = (
      typeof body.body === 'string' && body.body.trim()
        ? body.body.trim()
        : 'FCM delivery is working on this device.'
    ).slice(0, 400);
    const scope = body.scope === 'all' ? 'all' : 'mine';

    let query = admin
      .from('fcm_tokens')
      .select('id, token, device_label')
      .is('revoked_at', null)
      .limit(50);
    if (scope === 'mine') query = query.eq('user_id', userData.user.id);
    const { data: devices, error: deviceError } = await query;
    if (deviceError) return json({ error: deviceError.message }, 500);
    if (!devices?.length) {
      return json(
        {
          error:
            scope === 'mine'
              ? 'This account has no registered Android device. Sign in on the APK and open the app once.'
              : 'No Android device is registered yet.',
        },
        400,
      );
    }

    let access: string;
    try {
      access = await accessToken(account.clientEmail, account.privateKey);
    } catch (err) {
      return json(
        {
          error: `Firebase rejected the service account: ${
            err instanceof Error ? err.message : String(err)
          }`,
        },
        502,
      );
    }

    const results: Array<{ device: string; ok: boolean; error?: string }> = [];
    for (const device of devices) {
      const label = device.device_label ?? device.id.slice(0, 8);
      const payload = buildFcmMessage({
        token: device.token,
        title,
        body: message,
        data: { url: '/app', category: 'test', redacted: 'false' },
        channelId: 'mesta_messages',
        priority: 'high',
        ttlSeconds: 300,
        visibility: 'public',
      });
      try {
        const response = await fetch(
          `https://fcm.googleapis.com/v1/projects/${account.projectId}/messages:send`,
          {
            method: 'POST',
            headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          },
        );
        if (response.ok) {
          results.push({ device: label, ok: true });
          continue;
        }
        const detail = (await response.text()).slice(0, 300);
        results.push({ device: label, ok: false, error: `${response.status}: ${detail}` });
        // A token Google no longer recognises will never work again.
        if (isDeadToken(response.status, detail)) {
          await admin
            .from('fcm_tokens')
            .update({ revoked_at: new Date().toISOString() })
            .eq('id', device.id);
        }
      } catch (err) {
        results.push({
          device: label,
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const sent = results.filter((entry) => entry.ok).length;
    return json({ ok: sent > 0, sent, total: results.length, results });
  }

  return json({ error: 'unknown action' }, 400);
});
