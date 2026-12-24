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
 * Destroys View Once messages whose timer ran out before anyone opened them.
 *
 * The database sweep drops the sealed payload, which is what makes the content
 * unrecoverable. The storage objects are removed here because only the service
 * role can reach files uploaded by other accounts.
 */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);

  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '').trim();
  if (!token) return json({ error: 'NOT_AUTHENTICATED' }, 401);

  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!url || !serviceKey) return json({ error: 'SERVER_MISCONFIGURED' }, 500);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  // Any signed-in account may trigger a sweep; the sweep itself is not scoped to
  // the caller, so it can never be used to learn what other people sent.
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  if (userError || !userData.user) return json({ error: 'NOT_AUTHENTICATED' }, 401);

  const { data, error } = await admin.rpc('peek_purge_expired');
  if (error) return json({ error: error.message }, 500);

  const paths = (Array.isArray(data) ? data : [])
    .map((row) => (row as { media_path?: string | null }).media_path)
    .filter((path): path is string => typeof path === 'string' && path.length > 0);

  if (paths.length > 0) {
    await admin.storage.from('peek_media').remove(paths);
  }

  return json({ purged: paths.length });
});
