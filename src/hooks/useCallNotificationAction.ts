import { useEffect } from 'react';
import { useCall } from '@/contexts/CallContext';
import { useGroupCall } from '@/contexts/GroupCallContext';

/**
 * Handles Accept / Dismiss tapped on a call notification.
 *
 * The service worker cannot start a WebRTC session — media capture, the peer
 * connection and the signalling channel all live in the page. So the worker
 * forwards the action here and this hook drives the real call context.
 *
 * Group calls and one-to-one calls are separate contexts with separate tables,
 * so the action is routed by whether the notification carried a conversation
 * with a group call. `category` is the notification preference category the
 * Edge Function used, which is the only reliable discriminator available.
 */
export function useCallNotificationAction(): void {
  const { acceptCall, declineCall } = useCall();
  const { joinActiveCall, dismissIncoming } = useGroupCall();

  useEffect(() => {
    const handle = (event: MessageEvent) => {
      const payload = event.data;
      if (!payload || payload.type !== 'mesta:call-action') return;

      const action: string = payload.action;
      const conversationId: string | null = payload.conversationId ?? null;

      if (action === 'accept') {
        // A group call is joined by conversation: the RPC resolves the live call
        // and adds this user as a participant. A 1:1 call is answered from the
        // already-ringing context.
        if (conversationId) {
          void joinActiveCall(conversationId);
        } else {
          void acceptCall();
        }
        return;
      }

      if (action === 'reject') {
        dismissIncoming();
        void declineCall();
      }
    };

    navigator.serviceWorker?.addEventListener('message', handle);
    return () => navigator.serviceWorker?.removeEventListener('message', handle);
  }, [acceptCall, declineCall, joinActiveCall, dismissIncoming]);
}
