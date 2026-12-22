import { supabase } from '@/db/supabase';
import { acknowledgeDelivery } from '@/services/api';

/**
 * Delivery acknowledgement must happen on the recipient's device even when the
 * conversation is not open. Without this, the sender's ticks stay single-grey
 * until the recipient happens to open that specific chat, which is not what
 * "delivered to an active device" means.
 *
 * Runs for the whole signed-in session: once on mount, again whenever the
 * realtime socket reconnects, and on every inbound message.
 */
export function startDeliveryAck(userId: string): () => void {
  let stopped = false;

  const ack = async (conversationId: string) => {
    if (stopped) return;
    try {
      await acknowledgeDelivery(conversationId);
    } catch {
      /* retried on the next inbound message or reconnect */
    }
  };

  const ackAll = async () => {
    if (stopped) return;
    const { data } = await supabase
      .from('conversation_members')
      .select('conversation_id')
      .eq('user_id', userId);
    for (const row of data ?? []) {
      if (stopped) return;
      await ack((row as { conversation_id: string }).conversation_id);
    }
  };

  void ackAll();

  const channel = supabase
    .channel(`delivery-ack:${userId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages' },
      (payload) => {
        const row = payload.new as { conversation_id?: string; sender_id?: string };
        if (!row.conversation_id || row.sender_id === userId) return;
        void ack(row.conversation_id);
      },
    )
    .subscribe((status) => {
      // A reconnect can drop events that arrived while the socket was down.
      if (status === 'SUBSCRIBED') void ackAll();
    });

  const onOnline = () => void ackAll();
  window.addEventListener('online', onOnline);

  return () => {
    stopped = true;
    window.removeEventListener('online', onOnline);
    void supabase.removeChannel(channel);
  };
}
