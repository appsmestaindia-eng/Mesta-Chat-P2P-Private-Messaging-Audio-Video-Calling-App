import { useEffect, useState } from 'react';
import { supabase } from '@/db/supabase';
import { usePresence } from '@/hooks/use-presence';

interface PresenceRow {
  is_online: boolean | null;
  last_seen_at: string | null;
}

export interface PeerPresence {
  /** True only when the peer's online_status setting lets this viewer see it. */
  canSeeOnline: boolean;
  online: boolean;
  /** Null when the peer's last_seen setting hides it from this viewer. */
  lastSeenAt: string | null;
  /** Ticks so relative labels stay accurate without a re-render trigger. */
  now: number;
}

const REFRESH_MS = 60_000;
const TICK_MS = 30_000;

/**
 * Presence for one peer, read from `public_profiles`.
 *
 * The view is the authority, not the realtime roster: `is_online` and
 * `last_seen_at` arrive already nulled when the peer's privacy settings exclude
 * this viewer, so a null here means "not permitted". The presence channel is
 * only used to decide *when* to re-read — it never supplies the displayed value,
 * because it broadcasts every connected user to every subscriber and therefore
 * cannot enforce anything.
 */
export function usePeerPresence(peerId: string | null): PeerPresence {
  const onlineIds = usePresence();
  const presenceOnline = peerId ? onlineIds.has(peerId) : false;
  const [row, setRow] = useState<PresenceRow | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!peerId) {
      setRow(null);
      return;
    }
    let cancelled = false;

    const load = async () => {
      const { data } = await supabase
        .from('public_profiles')
        .select('id, last_seen_at, is_online')
        .eq('id', peerId)
        .maybeSingle();
      if (cancelled || !data) return;
      const next = data as { last_seen_at: string | null; is_online: boolean | null };
      setRow({ last_seen_at: next.last_seen_at, is_online: next.is_online });
    };

    void load();
    // Re-read on every presence flip so a peer going offline immediately
    // refreshes their last seen, and on a slow timer for long-open chats.
    const timer = setInterval(() => void load(), REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [peerId, presenceOnline]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const canSeeOnline = row !== null && row.is_online !== null;

  return {
    canSeeOnline,
    online: canSeeOnline && (row.is_online === true || presenceOnline),
    lastSeenAt: row?.last_seen_at ?? null,
    now,
  };
}
