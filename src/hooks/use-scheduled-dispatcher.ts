import { useEffect } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { encryptMessage } from '@/lib/e2ee';
import { sendMessage } from '@/services/api';
import { cancelScheduled, dueScheduled } from '@/services/chatTools';

const TICK_MS = 15000;

/**
 * Sends queued scheduled messages once their time arrives.
 * Runs while the app is open; each message is encrypted at send time so a
 * rotated conversation key is always the one used.
 */
export function useScheduledDispatcher(): void {
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;
    let running = false;

    const tick = async () => {
      if (running) return;
      const due = dueScheduled();
      if (due.length === 0) return;
      running = true;
      for (const item of due) {
        try {
          const { ciphertext, iv } = await encryptMessage(item.conversationId, item.body);
          await sendMessage({
            conversation_id: item.conversationId,
            ciphertext,
            iv,
            msg_type: 'text',
          });
          cancelScheduled(item.id);
          toast.success('Scheduled message sent.');
        } catch (err) {
          cancelScheduled(item.id);
          toast.error(
            err instanceof Error ? err.message : 'A scheduled message could not be sent.',
          );
        }
      }
      running = false;
    };

    void tick();
    const timer = window.setInterval(() => void tick(), TICK_MS);
    return () => window.clearInterval(timer);
  }, [user]);
}
