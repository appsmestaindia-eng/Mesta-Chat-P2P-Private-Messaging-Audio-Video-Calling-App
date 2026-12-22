import {
  adminClient,
  corsHeaders,
  deliverCode,
  generateCode,
  hashCode,
  isValidEmail,
  json,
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

  const action = String(body.action ?? 'verify');
  const email = String(body.email ?? '').trim().toLowerCase();
  if (!isValidEmail(email)) return json({ error: 'Enter a valid email address.' }, 400);

  const admin = adminClient();

  const { data: profile } = await admin
    .from('profiles')
    .select('id, username, email_verified')
    .ilike('email', email)
    .maybeSingle();

  if (!profile) return json({ error: 'No account found for this email address.' }, 404);

  if (action === 'resend') {
    if (profile.email_verified) return json({ error: 'This email is already verified.' }, 400);

    const { data: latest } = await admin
      .from('email_verifications')
      .select('created_at')
      .eq('user_id', profile.id)
      .eq('purpose', 'signup')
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
      .eq('purpose', 'signup')
      .is('consumed_at', null);

    await admin.from('email_verifications').insert({
      user_id: profile.id,
      email,
      purpose: 'signup',
      code_hash: codeHash,
      expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });

    const delivery = await deliverCode(
      email,
      code,
      'Your Mesta Chat verification code',
      'Enter this code to finish setting up your Mesta Chat account.',
      'Confirm your email address',
    );

    return json({
      delivery: delivery.delivery,
      dev_code: delivery.devCode ?? null,
      warning: delivery.warning ?? null,
    });
  }

  const code = String(body.code ?? '').trim();
  if (!/^\d{6}$/.test(code)) return json({ error: 'Enter the 6-digit code from your email.' }, 400);

  const { data: record } = await admin
    .from('email_verifications')
    .select('id, code_hash, expires_at, attempts, consumed_at')
    .eq('user_id', profile.id)
    .eq('purpose', 'signup')
    .is('consumed_at', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!record) return json({ error: 'No active verification code. Request a new one.' }, 400);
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
    await admin.from('security_logs').insert({
      user_id: profile.id,
      event_type: 'verification_failed',
      severity: 'warning',
      metadata: { attempts: record.attempts + 1 },
    });
    return json({ error: 'That code is not correct.' }, 400);
  }

  await admin
    .from('email_verifications')
    .update({ consumed_at: new Date().toISOString() })
    .eq('id', record.id);

  await admin.auth.admin.updateUserById(profile.id, { email_confirm: true });
  await admin.from('profiles').update({ email_verified: true }).eq('id', profile.id);
  await admin.from('security_logs').insert({
    user_id: profile.id,
    event_type: 'email_verified',
    severity: 'info',
    metadata: { username: profile.username },
  });

  return json({ verified: true, email });
});
