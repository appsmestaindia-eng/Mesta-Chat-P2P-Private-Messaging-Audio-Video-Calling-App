import {
  adminClient,
  corsHeaders,
  deliverCode,
  generateCode,
  hashCode,
  isValidEmail,
  json,
  passwordProblem,
} from '../_shared/mod.ts';

const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 45_000;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid request body' }, 400);
  }

  const action = String(body.action ?? 'request');
  const email = String(body.email ?? '').trim().toLowerCase();
  if (!isValidEmail(email)) return json({ error: 'Enter a valid email address.' }, 400);

  const admin = adminClient();

  const { data: profile } = await admin
    .from('profiles')
    .select('id, username, status')
    .ilike('email', email)
    .maybeSingle();

  if (action === 'request') {
    // Never reveal whether an address is registered.
    if (!profile) {
      return json({ delivery: 'email', dev_code: null, warning: null });
    }
    if (profile.status === 'suspended') {
      return json({ error: 'This account is suspended. Contact support.' }, 403);
    }

    const { data: latest } = await admin
      .from('email_verifications')
      .select('created_at')
      .eq('user_id', profile.id)
      .eq('purpose', 'recovery')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (latest && Date.now() - new Date(latest.created_at).getTime() < RESEND_COOLDOWN_MS) {
      const wait = Math.ceil(
        (RESEND_COOLDOWN_MS - (Date.now() - new Date(latest.created_at).getTime())) / 1000,
      );
      return json({ error: `Please wait ${wait}s before requesting another code.` }, 429);
    }

    const code = generateCode();
    const codeHash = await hashCode(code, profile.id);

    await admin
      .from('email_verifications')
      .update({ consumed_at: new Date().toISOString() })
      .eq('user_id', profile.id)
      .eq('purpose', 'recovery')
      .is('consumed_at', null);

    await admin.from('email_verifications').insert({
      user_id: profile.id,
      email,
      purpose: 'recovery',
      code_hash: codeHash,
      expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });

    const delivery = await deliverCode(
      email,
      code,
      'Reset your Mesta Chat password',
      'Enter this code to choose a new password for your Mesta Chat account.',
      'Reset your password',
    );

    await admin.from('security_logs').insert({
      user_id: profile.id,
      event_type: 'password_reset_requested',
      severity: 'warning',
      metadata: { delivery: delivery.delivery },
    });

    return json({
      delivery: delivery.delivery,
      dev_code: delivery.devCode ?? null,
      warning: delivery.warning ?? null,
    });
  }

  const code = String(body.code ?? '').trim();
  const password = String(body.password ?? '');
  if (!/^\d{6}$/.test(code)) return json({ error: 'Enter the 6-digit code from your email.' }, 400);
  const pwProblem = passwordProblem(password);
  if (pwProblem) return json({ error: pwProblem }, 400);
  if (!profile) return json({ error: 'No account found for this email address.' }, 404);

  const { data: record } = await admin
    .from('email_verifications')
    .select('id, code_hash, expires_at, attempts')
    .eq('user_id', profile.id)
    .eq('purpose', 'recovery')
    .is('consumed_at', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!record) return json({ error: 'No active reset code. Request a new one.' }, 400);
  if (new Date(record.expires_at).getTime() < Date.now()) {
    return json({ error: 'This code has expired. Request a new one.' }, 400);
  }
  if (record.attempts >= MAX_ATTEMPTS) {
    return json({ error: 'Too many incorrect attempts. Request a new code.' }, 429);
  }

  const expected = await hashCode(code, profile.id);
  if (expected !== record.code_hash) {
    await admin
      .from('email_verifications')
      .update({ attempts: record.attempts + 1 })
      .eq('id', record.id);
    return json({ error: 'That code is not correct.' }, 400);
  }

  await admin
    .from('email_verifications')
    .update({ consumed_at: new Date().toISOString() })
    .eq('id', record.id);

  const { error: updateError } = await admin.auth.admin.updateUserById(profile.id, { password });
  if (updateError) return json({ error: updateError.message }, 400);

  await admin.from('profiles').update({ email_verified: true }).eq('id', profile.id);
  await admin.from('security_logs').insert({
    user_id: profile.id,
    event_type: 'password_reset_completed',
    severity: 'warning',
    metadata: { username: profile.username },
  });

  return json({ reset: true, email });
});
