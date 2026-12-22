import { supabase } from '@/db/supabase';

/**
 * Private Realtime channels are authorized with the signed-in user's JWT.
 * Realtime keeps whatever token it was last given, so refresh it before every
 * private subscription — a token that rotated mid-session otherwise makes the
 * channel fail to join.
 */
export async function ensureRealtimeAuth(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return;
  await supabase.realtime.setAuth(token);
}
