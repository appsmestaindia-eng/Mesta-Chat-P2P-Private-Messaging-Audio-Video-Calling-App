import { useEffect } from 'react';
import { useCall } from '@/contexts/CallContext';
import { useGroupCall } from '@/contexts/GroupCallContext';

/**
 * Handles Accept / Reject tapped on a call notification.
 *
 * The service worker cannot start a WebRTC session — media capture, the peer
 * connection and the signalling channel all live in the page. So the worker
 * forwards the action here and this hook drives the real call context.
 *
 * Every action is idempotent per `callId`. Android can deliver the same action
 * twice (a tap plus a retry, or two devices on one account), and joining a call
 * twice would open a second peer connection against the same row.
 */

/** callIds already acted on, so a repeated delivery is a no-op. */
const handled = new Set<string>();

export function useCallNotificationAction(): void {
  const { acceptCall, declineCall } = useCall();
  const { joinActiveCall, dismissIncoming } = useGroupCall();

  useEffect(() => {
    const handle = (event: MessageEvent) => {
      const payload = event.data;
      if (!payload || payload.type !== 'mesta:call-action') return;

      const action: string = payload.action;
      const conversationId: string | null = payload.conversationId ?? null;
      const callId: string | null = payload.callId ?? null;
      const isGroup: boolean =
        payload.isGroup === true || payload.isGroup === 'true' || Boolean(payload.isGroupChat === 'true');

      // The key is the call, not the action: accepting then rejecting the same
      // call must not both run.
      const key = callId ?? conversationId ?? '';
      if (key && handled.has(key)) return;
      if (key) handled.add(key);

      if (action === 'accept') {
        // A group call is joined by conversation: the RPC resolves the live call
        // from the database and adds this user as a participant. It is started
        // immediately — no waiting on UI state and no profile/avatar fetch
        // before the join, because those would delay the media connection.
        if (isGroup || conversationId) {
          void joinActiveCall(conversationId ?? '');
        } else {
          void acceptCall();
        }
        return;
      }

      if (action === 'reject') {
        // Dismiss the ringing UI first so the screen clears even if the network
        // call below is slow, then decline on the correct table.
        dismissIncoming();
        void declineCall();
      }
    };

    navigator.serviceWorker?.addEventListener('message', handle);
    return () => navigator.serviceWorker?.removeEventListener('message', handle);
  }, [acceptCall, declineCall, joinActiveCall, dismissIncoming]);
}
