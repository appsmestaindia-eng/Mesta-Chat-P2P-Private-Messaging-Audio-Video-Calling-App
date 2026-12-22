import { createClient } from 'npm:@supabase/supabase-js@2';

// Drains due scheduled messages. Invoked by an external scheduler once a
// minute, because pg_cron cannot be installed in this project.
//
// The shared secret lives only in Edge Function Secrets. It is never written to
// platform_settings, never returned in a response, and never logged.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-scheduler-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const expected = Deno.env.get('SCHEDULED_DISPATCH_SECRET');
  if (!expected) {
    // Misconfiguration, not an auth failure. Say so without leaking anything.
    return json({ error: 'Scheduler secret is not configured' }, 500);
  }

  const provided = req.headers.get('x-scheduler-secret') ?? '';
  if (!timingSafeEqual(provided, expected)) {
    return json({ error: 'Unauthorized' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceKey) return json({ error: 'Backend not configured' }, 500);

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const workerId = `cron-${new Date().toISOString()}`;

  const { data, error } = await admin.rpc('deliver_due_scheduled_messages', {
    p_worker_id: workerId,
    p_batch: 50,
  });

  if (error) {
    console.error('scheduled dispatch failed', error.message);
    return json({ error: 'Dispatch failed' }, 500);
  }

  // The RPC returns a single row: delivered, suppressed, failed, retried.
  const row = Array.isArray(data) ? data[0] : data;
  return json({
    ok: true,
    worker: workerId,
    delivered: row?.delivered ?? 0,
    suppressed: row?.suppressed ?? 0,
    failed: row?.failed ?? 0,
    retried: row?.retried ?? 0,
  });
});
