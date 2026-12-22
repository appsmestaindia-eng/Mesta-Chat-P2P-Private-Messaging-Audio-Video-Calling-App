// Sends one notification through WebToApp's push API.
//
// Contract verified from the official reference HAR published at
// webtoapp.design/static/text/json/har_send_push_notifications.json:
//
//   POST https://webtoapp.design/api/push_notifications?key=<API_KEY>
//   Accept: application/json, Content-Type: application/json
//   { token, title, message?, url_to_open?, image_url?, notification_badge_count? }
//
// The API key is a server secret. It is read from the function environment and
// never returned to the client.
//
// This function is NOT wired into message delivery. It exists so the contract
// can be exercised deliberately, one device at a time, once a real token has
// been registered.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const ENDPOINT = 'https://webtoapp.design/api/push_notifications';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!jwt) return json({ error: 'Sign in first.' }, 401);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } },
  );

  const { data: userData, error: userError } = await admin.auth.getUser(jwt);
  if (userError || !userData?.user) return json({ error: 'Your session has expired.' }, 401);

  const { data: profile } = await admin
    .from('profiles')
    .select('is_super_admin')
    .eq('id', userData.user.id)
    .maybeSingle();
  if (profile?.is_super_admin !== true) return json({ error: 'Administrator access required.' }, 403);

  const apiKey = Deno.env.get('WEBTOAPP_API_KEY');
  if (!apiKey) {
    return json(
      {
        error:
          'WEBTOAPP_API_KEY is not configured. Add it to the function secrets before sending.',
        configured: false,
      },
      503,
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'Invalid request body.' }, 400);
  }

  const token = text(body.token, 4096);
  const title = text(body.title, 200);
  if (!token) return json({ error: 'A target token is required.' }, 400);
  if (!title) return json({ error: 'A title is required.' }, 400);

  const payload: Record<string, unknown> = { token, title };
  const message = text(body.message, 2000);
  const urlToOpen = text(body.urlToOpen, 2000);
  const imageUrl = text(body.imageUrl, 2000);
  if (message) payload.message = message;
  if (urlToOpen) payload.url_to_open = urlToOpen;
  if (imageUrl) payload.image_url = imageUrl;
  if (typeof body.badgeCount === 'number') payload.notification_badge_count = body.badgeCount;

  let upstream: Response;
  try {
    upstream = await fetch(`${ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : 'The WebToApp API could not be reached.' },
      502,
    );
  }

  const raw = await upstream.text();
  let parsed: unknown = raw;
  try {
    parsed = JSON.parse(raw);
  } catch {
    /* upstream did not return JSON; keep the raw text */
  }

  return json({ ok: upstream.ok, status: upstream.status, response: parsed }, upstream.ok ? 200 : 502);
});
