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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false } },
  );

  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const { data: authData } = await admin.auth.getUser(token);
  const user = authData.user;
  if (!user) return json({ error: 'Unauthorized' }, 401);

  let action = '';
  try {
    action = String((await req.json()).action ?? '');
  } catch {
    return json({ error: 'Invalid body' }, 400);
  }

  if (action === 'export') {
    const [profile, prefs, privacy, exceptions, blocks, requests, sessions, audit, memberships, messages] =
      await Promise.all([
        admin.from('profiles').select('*').eq('id', user.id).maybeSingle(),
        admin.from('notification_preferences').select('*').eq('user_id', user.id).maybeSingle(),
        admin.from('privacy_settings').select('*').eq('user_id', user.id).maybeSingle(),
        admin.from('privacy_exceptions').select('*').eq('user_id', user.id),
        admin.from('blocks').select('*').eq('blocker_id', user.id),
        admin.from('friend_requests').select('*').or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`),
        admin.from('user_sessions').select('*').eq('user_id', user.id),
        admin.from('privacy_audit').select('*').eq('user_id', user.id),
        admin.from('conversation_members').select('conversation_id, joined_at').eq('user_id', user.id),
        admin.from('messages').select('id, conversation_id, msg_type, ciphertext, iv, created_at').eq('sender_id', user.id),
      ]);

    return json({
      exported_at: new Date().toISOString(),
      note: 'Message bodies are end-to-end encrypted; ciphertext is exported as stored.',
      profile: profile.data,
      notification_preferences: prefs.data,
      privacy_settings: privacy.data,
      privacy_exceptions: exceptions.data ?? [],
      blocked_users: blocks.data ?? [],
      friend_requests: requests.data ?? [],
      sessions: sessions.data ?? [],
      privacy_audit: audit.data ?? [],
      conversations: memberships.data ?? [],
      sent_messages: messages.data ?? [],
    });
  }

  if (action === 'delete') {
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) return json({ error: error.message }, 400);
    return json({ deleted: true });
  }

  return json({ error: 'Unknown action' }, 400);
});
