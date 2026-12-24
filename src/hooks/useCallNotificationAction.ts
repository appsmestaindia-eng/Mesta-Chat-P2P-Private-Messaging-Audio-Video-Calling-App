import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useCall } from '@/contexts/CallContext';
import { useGroupCall } from '@/contexts/GroupCallContext';
import { supabase } from '@/db/supabase';
import { onNativeAction, reportActionDone } from '@/lib/androidApp';

/**
 * Handles Accept / Dismiss tapped on a call notification.
 *
 * The service worker cannot start a WebRTC session — media capture, the peer
 * connection and the signalling channel all live in the page. So the worker
 * forwards the action here (a message when a page is open, URL parameters when
 * it had to open one) and this hook drives the real call context once the
 * session and the ringing call have loaded.
 */

interface PendingAction {
  action: 'accept' | 'reject';
  callId: string;
  conversationId: string;
  isGroup: boolean;
}

/** A ringing call is not worth answering after this long. */
const PENDING_TTL_MS = 45_000;

function readFromUrl(): PendingAction | null {
  const url = new URL(window.location.href);
  const action = url.searchParams.get('callAction');
  if (action !== 'accept' && action !== 'reject') return null;
  return {
    action,
    callId: url.searchParams.get('callId') ?? '',
    conversationId: url.searchParams.get('conversationId') ?? '',
    isGroup: url.searchParams.get('isGroup') === 'true',
  };
}

export function useCallNotificationAction(): void {
  const { user } = useAuth();
  const { call, phase, acceptCall, declineCall } = useCall();
  const { joinActiveCall, dismissIncoming } = useGroupCall();
  const [pending, setPending] = useState<PendingAction | null>(readFromUrl);

  useEffect(() => {
    const handle = (event: MessageEvent) => {
      const payload = event.data;
      if (!payload || payload.type !== 'mesta:call-action') return;
      if (payload.action !== 'accept' && payload.action !== 'reject') return;
      setPending({
        action: payload.action,
        callId: payload.callId ?? '',
        conversationId: payload.conversationId ?? '',
        isGroup: payload.isGroup === true,
      });
    };

    navigator.serviceWorker?.addEventListener('message', handle);
    return () => navigator.serviceWorker?.removeEventListener('message', handle);
  }, []);

  useEffect(
    () =>
      onNativeAction('call', (payload) => {
        if (payload.action !== 'accept' && payload.action !== 'reject') return;
        setPending({
          action: payload.action,
          callId: String(payload.callId ?? ''),
          conversationId: String(payload.conversationId ?? ''),
          isGroup: payload.isGroup === true,
        });
      }),
    [],
  );

  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => setPending(null), PENDING_TTL_MS);
    return () => window.clearTimeout(timer);
  }, [pending]);

  useEffect(() => {
    if (!pending || !user) return;

    // Drop the parameters so a reload does not repeat the action.
    if (readFromUrl()) {
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }

    if (pending.isGroup) {
      // A group call is joined by conversation: the RPC resolves the live call
      // and adds this user as a participant.
      if (pending.action === 'accept') void joinActiveCall(pending.conversationId);
      else dismissIncoming();
      setPending(null);
      return;
    }

    const ringing = call?.id === pending.callId && phase === 'incoming';

    if (pending.action === 'reject') {
      if (ringing) {
        void declineCall().finally(reportActionDone);
      } else {
        void supabase
          .from('calls')
          .update({ status: 'declined', ended_at: new Date().toISOString() })
          .eq('id', pending.callId)
          .eq('status', 'ringing')
          .then(reportActionDone);
      }
      setPending(null);
      return;
    }

    // Accept waits until the 1:1 call has been restored or has started ringing.
    if (ringing) {
      void acceptCall();
      setPending(null);
    }
  }, [pending, user, call, phase, acceptCall, declineCall, joinActiveCall, dismissIncoming]);
}
