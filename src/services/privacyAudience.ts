/**
 * Per-person allow lists for privacy settings set to "Selected contacts".
 *
 * Stored in `privacy_exceptions` (field = the privacy key, allowed = true) so the
 * same rows the backend policies read are the rows the picker writes.
 */
import { supabase } from '@/db/supabase';
import { db } from '@/services/db';

async function currentUserId(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  const id = data.user?.id;
  if (!id) throw new Error('You must be signed in.');
  return id;
}

export async function fetchAudience(field: string): Promise<string[]> {
  const { data, error } = await db
    .from('privacy_exceptions')
    .select('target_id')
    .eq('field', field)
    .eq('allowed', true);
  if (error) throw new Error(error.message);
  return ((data ?? []) as { target_id: string }[]).map((row) => row.target_id);
}

export async function saveAudience(field: string, targetIds: string[]): Promise<void> {
  const me = await currentUserId();
  const { error: clearError } = await db
    .from('privacy_exceptions')
    .delete()
    .eq('user_id', me)
    .eq('field', field);
  if (clearError) throw new Error(clearError.message);
  if (!targetIds.length) return;
  const { error } = await db
    .from('privacy_exceptions')
    .insert(targetIds.map((targetId) => ({ user_id: me, target_id: targetId, field, allowed: true })));
  if (error) throw new Error(error.message);
}
