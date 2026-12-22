import { useEffect, useState } from 'react';
import { supabase } from '@/db/supabase';

export interface OngoingGroupCall {
  id: string;
  callType: 'audio' | 'video';
  startedAt: string;
  participantCount: number;
}

/**
 * The live group call in one conversation, if there is one.
 *
 * Scoped to a single conversation id on purpose: the banner must never appear in
 * an unrelated chat, so the query is filtered by conversation rather than
 * asking for "any active call this account can see".
 */
export function useOngoingGroupCall(
  conversationId: string | undefined,
  enabled: boolean,
): OngoingGroupCall | null {
  const [call, setCall] = useState<OngoingGroupCall | null>(null);

  useEffect(() => {
    if (!conversationId || !enabled) {
      setCall(null);
      return;
    }

    let cancelled = false;

    const load = async () => {
      const { data } = await supabase.rpc('active_group_call', {
        p_conversation_id: conversationId,
      });
      if (cancelled) return;

      const row = (Array.isArray(data) ? data[0] : data) as
        | { id: string; call_type: string; started_at: string }
        | null;

      if (!row?.id) {
        setCall(null);
        return;
      }

      const { count } = await supabase
        .from('group_call_participants')
        .select('user_id', { count: 'exact', head: true })
        .eq('group_call_id', row.id)
        .is('left_at', null);
      if (cancelled) return;

      setCall({
        id: row.id,
        callType: row.call_type === 'video' ? 'video' : 'audio',
        startedAt: row.started_at,
        participantCount: count ?? 0,
      });
    };

    void load();

    const channel = supabase
      .channel(`ongoing-group-call:${conversationId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'group_calls', filter: `conversation_id=eq.${conversationId}` },
        () => void load(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'group_call_participants' },
        () => void load(),
      )
      .subscribe();

    // Realtime can miss an event while the socket reconnects; a slow poll keeps
    // the count and the ended state honest without hammering the database.
    const poll = window.setInterval(() => void load(), 15_000);

    return () => {
      cancelled = true;
      window.clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [conversationId, enabled]);

  return call;
}
