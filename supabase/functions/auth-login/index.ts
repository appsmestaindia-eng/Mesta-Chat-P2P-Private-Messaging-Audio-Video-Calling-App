import { createClient } from 'npm:@supabase/supabase-js@2';
import { adminClient, corsHeaders, isValidUsername, json, readSetting } from '../_shared/mod.ts';

/**
 * Username + password sign-in.
 *
 * The email address is resolved server-side with the service role and is never
 * returned to the client. The response carries only the session tokens, so the
 * browser never learns which mailbox owns a username.
 */

const GENERIC = 'Invalid username or password.';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid request body' }, 400);
  }

  const username = String(body.username ?? '').trim();
  const password = String(body.password ?? '');

  if (!isValidUsername(username) || !password) return json({ error: GENERIC }, 400);

  const admin = adminClient();
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null;
  const userAgent = req.headers.get('user-agent') ?? null;

  const maxAttempts = Number((await readSetting(admin, 'login_max_attempts')) ?? 5) || 5;
  const windowMinutes = Number((await readSetting(admin, 'login_lockout_minutes')) ?? 15) || 15;

  const since = new Date(Date.now() - windowMinutes * 60_000).toISOString();
  const { count: failures } = await admin
    .from('security_logs')
    .select('id', { count: 'exact', head: true })
    .eq('event_type', 'login_failed')
    .gte('created_at', since)
    .filter('metadata->>identifier', 'ilike', username);

  if ((failures ?? 0) >= maxAttempts) {
    return json(
      {
        error: `Too many failed attempts. Try again in ${windowMinutes} minutes.`,
        code: 'locked',
      },
      429,
    );
  }

  const { data: profile } = await admin
    .from('profiles')
    .select('id, username, status, email_verified')
    .ilike('username', username)
    .maybeSingle();

  const logFailure = async (userId: string | null) => {
    await admin.from('security_logs').insert({
      user_id: userId,
      event_type: 'login_failed',
      severity: 'warning',
      ip_address: ip,
      user_agent: userAgent,
      metadata: { identifier: username, method: 'username' },
    });
  };

  if (!profile) {
    await logFailure(null);
    return json({ error: GENERIC }, 401);
  }

  if (profile.status === 'suspended') {
    await admin.from('security_logs').insert({
      user_id: profile.id,
      event_type: 'login_blocked_suspended',
      severity: 'critical',
      ip_address: ip,
      user_agent: userAgent,
      metadata: { identifier: username },
    });
    return json(
      {
        error: 'This account is suspended. Contact support if you believe this is a mistake.',
        code: 'suspended',
      },
      403,
    );
  }

  if (profile.email_verified === false) {
    return json(
      {
        error: 'Verify your email address before signing in. Check your inbox for the code.',
        code: 'unverified',
      },
      403,
    );
  }

  const { data: authUser, error: lookupError } = await admin.auth.admin.getUserById(profile.id);
  const email = authUser?.user?.email;

  if (lookupError || !email) {
    await logFailure(profile.id);
    return json({ error: GENERIC }, 401);
  }

  const anon = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { data: signed, error: signError } = await anon.auth.signInWithPassword({ email, password });

  if (signError || !signed.session) {
    await logFailure(profile.id);
    return json({ error: GENERIC }, 401);
  }

  await admin.from('security_logs').insert({
    user_id: profile.id,
    event_type: 'login_success',
    severity: 'info',
    ip_address: ip,
    user_agent: userAgent,
    metadata: { identifier: username, method: 'username' },
  });

  return json({
    access_token: signed.session.access_token,
    refresh_token: signed.session.refresh_token,
    expires_at: signed.session.expires_at,
    user_id: profile.id,
    username: profile.username,
  });
});
