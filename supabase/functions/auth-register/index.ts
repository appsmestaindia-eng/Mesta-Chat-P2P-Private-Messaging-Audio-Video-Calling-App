import {
  adminClient,
  corsHeaders,
  isValidEmail,
  isValidUsername,
  json,
  passwordProblem,
  readSetting,
} from '../_shared/mod.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid request body' }, 400);
  }

  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');
  const username = String(body.username ?? '').trim();
  const displayName = String(body.display_name ?? '').trim() || username;

  if (!isValidEmail(email)) return json({ error: 'Enter a valid email address.' }, 400);
  if (!isValidUsername(username)) {
    return json({ error: 'Username must be 3-24 characters using letters, numbers or underscores.' }, 400);
  }
  const pwProblem = passwordProblem(password);
  if (pwProblem) return json({ error: pwProblem }, 400);

  const admin = adminClient();

  const registrationOpen = await readSetting(admin, 'registration_open');
  if (registrationOpen === false) {
    return json({ error: 'Registration is currently closed by the administrator.' }, 403);
  }

  const { data: existingUsername } = await admin
    .from('profiles')
    .select('id')
    .ilike('username', username)
    .maybeSingle();

  if (existingUsername) return json({ error: 'That username is already taken.' }, 409);

  // Demo mode: the account is activated on creation, so there is no email
  // verification step and the client can go straight into the app.
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { username, display_name: displayName },
  });

  if (createError || !created.user) {
    const message = createError?.message ?? 'Could not create the account.';
    if (/already|exists|registered/i.test(message)) {
      return json({ error: 'An account with this email already exists.' }, 409);
    }
    if (/username/i.test(message)) {
      return json({ error: 'That username is already taken.' }, 409);
    }
    return json({ error: message }, 400);
  }

  const userId = created.user.id;

  // GoTrue fills email_confirmed_at after the insert trigger runs, so mark the
  // profile verified explicitly to keep the account out of the verify gate.
  await admin.from('profiles').update({ email_verified: true }).eq('id', userId);

  const { data: signIn, error: signInError } = await admin.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError || !signIn.session) {
    console.error('post-registration sign-in failed', signInError?.message);
    return json({
      user_id: userId,
      username,
      access_token: null,
      refresh_token: null,
      error: 'Account created. Please log in with your username.',
    });
  }

  await admin.from('security_logs').insert({
    user_id: userId,
    event_type: 'registration',
    severity: 'info',
    metadata: { username, verification: 'skipped' },
  });

  return json({
    user_id: userId,
    username,
    access_token: signIn.session.access_token,
    refresh_token: signIn.session.refresh_token,
    expires_at: signIn.session.expires_at,
  });
});
