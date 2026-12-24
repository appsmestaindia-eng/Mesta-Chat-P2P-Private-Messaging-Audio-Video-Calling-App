import { useEffect } from 'react';
import { toast } from 'sonner';
import { encryptMessage } from '@/lib/e2ee';
import { sendMessage } from '@/services/api';
import { supabase } from '@/db/supabase';
import { onNativeAction, reportReply } from '@/lib/androidApp';

/**
 * Receives inline replies typed into a notification and sends them.
 *
 * The Service Worker cannot encrypt — conversation keys live in this page's
 * WebCrypto context and are never handed to the SW. So the SW posts the typed
 * text here, and this hook does the encryption and the send.
 *
 * Queued replies are stored already-encrypted, so an offline queue never puts
 * plaintext at rest.
 */

interface QueuedReply {
  id: string;
  conversationId: string;
  ciphertext: string;
  iv: string;
  createdAt: number;
}

const QUEUE_KEY = 'mesta:pending-replies';
const MAX_QUEUE = 20;

function readQueue(): QueuedReply[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueue(items: QueuedReply[]): void {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items.slice(-MAX_QUEUE)));
  } catch {
    // Storage full or blocked — the reply is dropped rather than retried forever.
  }
}

async function flushQueue(): Promise<void> {
  const queue = readQueue();
  if (queue.length === 0) return;

  const remaining: QueuedReply[] = [];

  for (const item of queue) {
    try {
      await sendMessage({
        id: item.id,
        conversation_id: item.conversationId,
        ciphertext: item.ciphertext,
        iv: item.iv,
        msg_type: 'text',
      });
    } catch {
      // Keep it for the next reconnect. The id makes a later retry idempotent,
      // so a reply that actually landed will not be duplicated.
      remaining.push(item);
    }
  }

  writeQueue(remaining);
}

/** A reply can start the app, before the keys have finished loading. */
async function encryptWhenReady(conversationId: string, text: string) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await encryptMessage(conversationId, text);
    } catch (error) {
      if (attempt >= 6) throw error;
      await new Promise((resolve) => window.setTimeout(resolve, 1500));
    }
  }
}

export function useNotificationReply(): void {
  useEffect(() => {
    const handle = async (event: MessageEvent) => {
      const payload = event.data;
      if (!payload || payload.type !== 'mesta:notification-reply') return;

      const conversationId: string | null = payload.conversationId ?? null;
      const text: string = typeof payload.text === 'string' ? payload.text.trim() : '';

      if (!conversationId || !text) return;

      // An expired session must not send. The SW has no auth context, so the
      // check happens here where the session actually lives.
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        reportReply(conversationId, text, false);
        toast.error('Session expired. Open MestaChat to sign in again.');
        return;
      }

      let ciphertext: string;
      let iv: string;
      try {
        ({ ciphertext, iv } = await encryptWhenReady(conversationId, text));
      } catch {
        reportReply(conversationId, text, false);
        // No key for this conversation yet — the reply cannot be encrypted, so it
        // must not be sent. Opening the chat lets the key arrive first.
        toast.error('Encryption key not ready. Open the chat to reply.');
        return;
      }

      // Generated once, reused on every retry: the insert is idempotent, so a
      // reply that already landed is never duplicated.
      const id = crypto.randomUUID();

      if (!navigator.onLine) {
        writeQueue([...readQueue(), { id, conversationId, ciphertext, iv, createdAt: Date.now() }]);
        reportReply(conversationId, text, false);
        toast.success('Reply queued — it will send when you reconnect.');
        return;
      }

      try {
        await sendMessage({
          id,
          conversation_id: conversationId,
          ciphertext,
          iv,
          msg_type: 'text',
          preview_text: text,
        });
        reportReply(conversationId, text, true);
        toast.success('Reply sent.');
      } catch {
        writeQueue([...readQueue(), { id, conversationId, ciphertext, iv, createdAt: Date.now() }]);
        reportReply(conversationId, text, false);
        toast.error('Reply queued — it will send when you reconnect.');
      }
    };

    const onOnline = () => {
      void flushQueue();
    };

    navigator.serviceWorker?.addEventListener('message', handle);
    // The Android app hands over the text typed into its notification.
    const offNative = onNativeAction('reply', (payload) => {
      void handle(
        new MessageEvent('message', { data: { ...payload, type: 'mesta:notification-reply' } }),
      );
    });
    window.addEventListener('online', onOnline);

    // A queue left over from a previous session is flushed on load.
    if (navigator.onLine) void flushQueue();

    return () => {
      offNative();
      navigator.serviceWorker?.removeEventListener('message', handle);
      window.removeEventListener('online', onOnline);
    };
  }, []);
}
