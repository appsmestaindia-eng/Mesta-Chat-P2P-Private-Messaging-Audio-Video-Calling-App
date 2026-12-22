import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { fetchUnseenMovementCount } from '@/services/api';
import { db } from '@/services/db';

/**
 * Whether any live movement from another author is still unviewed.
 *
 * Reliability guarantees:
 * - Queries run in full: RPC if deployed, paginated fetch otherwise. No row cap.
 * - Failed queries PRESERVE the previous state; they never wipe the dot.
 * - Retries automatically on error (backoff up to 30s).
 * - Refreshes on network reconnect (`online` event).
 * - Refreshes on app foreground (`visibilitychange`).
 * - Realtime errors trigger an immediate refresh rather than going silent.
 * - Monotonic request counter discards responses from superseded queries.
 */
export function useUnseenMovements(): boolean {
  const { user } = useAuth();
  const [hasUnseen, setHasUnseen] = useState(false);
  const versionRef = useRef(0);
  const retryTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!user) {
      setHasUnseen(false);
      return;
    }

    let active = true;
    let failureCount = 0;

    const clearRetry = () => {
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };

    const load = () => {
      clearRetry();
      const currentVersion = ++versionRef.current;
      void fetchUnseenMovementCount(user.id)
        .then((count) => {
          if (!active || currentVersion !== versionRef.current) return;
          failureCount = 0;
          setHasUnseen(count > 0);
        })
        .catch(() => {
          if (!active || currentVersion !== versionRef.current) return;
          // Crucial: do NOT call setHasUnseen(false). A network glitch or
          // transient database error must not clear an existing unread dot.
          // Instead, schedule an exponential-backoff retry.
          failureCount = Math.min(failureCount + 1, 5);
          const delay = Math.min(1000 * 2 ** failureCount, 30000);
          retryTimerRef.current = window.setTimeout(() => {
            if (active) load();
          }, delay);
        });
    };

    load();

    // Foreground and network-restoration refreshes
    const onForeground = () => {
      if (document.visibilityState === 'visible') load();
    };
    const onOnline = () => load();
    window.addEventListener('visibilitychange', onForeground);
    window.addEventListener('online', onOnline);

    const channel = db
      .channel(`movements-unseen:${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'stories' }, load)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'story_views', filter: `viewer_id=eq.${user.id}` },
        load,
      )
      .subscribe((status) => {
        // If the realtime channel drops or errors, run a fresh load when it recovers.
        if (status === 'SUBSCRIBED') load();
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          // Re-subscribe or re-probe
          load();
        }
      });

    return () => {
      active = false;
      clearRetry();
      window.removeEventListener('visibilitychange', onForeground);
      window.removeEventListener('online', onOnline);
      void db.removeChannel(channel);
    };
  }, [user]);

  return hasUnseen;
}
