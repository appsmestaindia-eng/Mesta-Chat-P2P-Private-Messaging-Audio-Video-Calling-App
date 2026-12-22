/**
 * Story audience, per-person overrides and mutes.
 *
 * Everything here writes to real tables: `privacy_settings.story_audience` for the
 * audience level and `privacy_exceptions` (field = 'story' / 'story_mute') for the
 * per-person lists. The `stories` RLS policy reads the same rows through
 * `can_view_story`, so the UI and the database can never disagree.
 */
import { supabase } from '@/db/supabase';
import { db } from '@/services/db';

export type StoryAudience = 'everyone' | 'contacts' | 'selected';

const STORY_FIELD = 'story';
const MUTE_FIELD = 'story_mute';

async function currentUserId(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  const id = data.user?.id;
  if (!id) throw new Error('You must be signed in.');
  return id;
}

export async function fetchStoryAudience(): Promise<StoryAudience> {
  const { data, error } = await db
    .from('privacy_settings')
    .select('story_audience')
    .maybeSingle();
  if (error) throw new Error(error.message);
  const value = (data as { story_audience?: string } | null)?.story_audience;
  return value === 'everyone' || value === 'selected' ? value : 'contacts';
}

export async function saveStoryAudience(audience: StoryAudience): Promise<void> {
  const me = await currentUserId();
  const { error } = await db
    .from('privacy_settings')
    .upsert({ user_id: me, story_audience: audience }, { onConflict: 'user_id' });
  if (error) throw new Error(error.message);
}

export interface StoryExceptions {
  hidden: string[];
  shared: string[];
}

export async function fetchStoryExceptions(): Promise<StoryExceptions> {
  const { data, error } = await db
    .from('privacy_exceptions')
    .select('target_id, allowed')
    .eq('field', STORY_FIELD);
  if (error) throw new Error(error.message);
  const hidden: string[] = [];
  const shared: string[] = [];
  for (const row of (data ?? []) as { target_id: string; allowed: boolean }[]) {
    if (row.allowed) shared.push(row.target_id);
    else hidden.push(row.target_id);
  }
  return { hidden, shared };
}

export async function setStoryException(targetId: string, allowed: boolean): Promise<void> {
  const me = await currentUserId();
  const { error } = await db
    .from('privacy_exceptions')
    .upsert(
      { user_id: me, target_id: targetId, field: STORY_FIELD, allowed },
      { onConflict: 'user_id,target_id,field' },
    );
  if (error) throw new Error(error.message);
}

export async function clearStoryException(targetId: string): Promise<void> {
  const me = await currentUserId();
  const { error } = await db
    .from('privacy_exceptions')
    .delete()
    .eq('user_id', me)
    .eq('target_id', targetId)
    .eq('field', STORY_FIELD);
  if (error) throw new Error(error.message);
}

export async function fetchMutedStoryAuthors(): Promise<string[]> {
  const { data, error } = await db
    .from('privacy_exceptions')
    .select('target_id')
    .eq('field', MUTE_FIELD)
    .eq('allowed', true);
  if (error) throw new Error(error.message);
  return ((data ?? []) as { target_id: string }[]).map((row) => row.target_id);
}

export async function setStoryMuted(targetId: string, muted: boolean): Promise<void> {
  const me = await currentUserId();
  if (!muted) {
    const { error } = await db
      .from('privacy_exceptions')
      .delete()
      .eq('user_id', me)
      .eq('target_id', targetId)
      .eq('field', MUTE_FIELD);
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await db
    .from('privacy_exceptions')
    .upsert(
      { user_id: me, target_id: targetId, field: MUTE_FIELD, allowed: true },
      { onConflict: 'user_id,target_id,field' },
    );
  if (error) throw new Error(error.message);
}
