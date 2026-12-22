/**
 * Unread Movements count, shared between the Movements screen and the bottom
 * navigation dot. A tiny external store keeps the dot in sync without a refresh
 * and without threading props through the layout.
 */
import { useSyncExternalStore } from 'react';
import { supabase } from '@/db/supabase';
import { fetchMyStoryViews, fetchStories } from '@/services/api';

let unread = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function setUnreadStories(next: number) {
  const safe = Number.isFinite(next) && next > 0 ? Math.floor(next) : 0;
  if (safe === unread) return;
  unread = safe;
  emit();
}

export function useUnreadStories(): number {
  return useSyncExternalStore(
    (callback) => {
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
    () => unread,
    () => 0,
  );
}

/**
 * Recount from the backend. Own stories never count, and a story counts as read
 * only when this user has a story_views row for it — opening the tab is not enough.
 */
export async function refreshUnreadStories(): Promise<void> {
  try {
    const { data: auth } = await supabase.auth.getUser();
    const me = auth.user?.id;
    if (!me) {
      setUnreadStories(0);
      return;
    }
    const [stories, viewed] = await Promise.all([fetchStories(), fetchMyStoryViews()]);
    const seen = new Set(viewed);
    const count = stories.filter((story) => story.user_id !== me && !seen.has(story.id)).length;
    setUnreadStories(count);
  } catch {
    // A failed recount must not clear a dot the user can still see stories behind.
  }
}
