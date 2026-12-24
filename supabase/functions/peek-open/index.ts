import { createClient } from 'npm:@supabase/supabase-js@2';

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

/**
 * How long the media link stays usable. The claim is already committed by the
 * time this URL exists, so the window only has to cover one download — it is
 * not a second chance to open the Peek.
 */
const SIGNED_URL_TTL_SECONDS = 120;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);

  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '').trim();
  if (!token) return json({ error: 'NOT_AUTHENTICATED' }, 401);

  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  if (!url || !serviceKey || !anonKey) return json({ error: 'SERVER_MISCONFIGURED' }, 500);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  if (userError || !userData.user) return json({ error: 'NOT_AUTHENTICATED' }, 401);

  let body: { message_id?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'BAD_REQUEST' }, 400);
  }
  const messageId = typeof body.message_id === 'string' ? body.message_id : '';
  if (!messageId) return json({ error: 'BAD_REQUEST' }, 400);

  // The claim runs as the caller, not as the service role, so auth.uid() inside
  // peek_open is the real viewer and the one-time rule cannot be bypassed here.
  const asUser = createClient(url, anonKey, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data, error } = await asUser.rpc('peek_open', { p_message_id: messageId });
  if (error) return json({ error: error.message }, 409);

  const row = (Array.isArray(data) ? data[0] : data) as
    | {
        status: string;
        ciphertext: string | null;
        iv: string | null;
        media_path: string | null;
        media_meta: unknown;
      }
    | undefined;
  if (!row) return json({ error: 'NOT_FOUND' }, 404);

  // An expired message is destroyed by the claim itself, so the refusal arrives
  // as a status rather than an exception.
  if (row.status !== 'OK') return json({ error: row.status }, 409);
  if (!row.ciphertext || !row.iv) return json({ error: 'NOT_FOUND' }, 404);

  let mediaUrl: string | null = null;
  if (row.media_path) {
    // One retry: the claim is already spent, so a transient storage hiccup must
    // not be the reason a recipient loses the Peek.
    for (let attempt = 0; attempt < 2 && !mediaUrl; attempt += 1) {
      const { data: signed } = await admin.storage
        .from('peek_media')
        .createSignedUrl(row.media_path, SIGNED_URL_TTL_SECONDS);
      if (signed?.signedUrl) mediaUrl = signed.signedUrl;
    }
    if (!mediaUrl) return json({ error: 'MEDIA_UNAVAILABLE' }, 502);
  }

  return json({
    ciphertext: row.ciphertext,
    iv: row.iv,
    media_path: row.media_path,
    media_url: mediaUrl,
    media_meta: row.media_meta,
    expires_in: SIGNED_URL_TTL_SECONDS,
  });
});
