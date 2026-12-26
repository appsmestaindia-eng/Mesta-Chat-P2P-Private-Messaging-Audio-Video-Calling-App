import { type ChatAction, runChatAction } from '@/lib/chatAction';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { sendReply } from '@/lib/sendReply';
import { supabase } from '@/db/supabase';
import { bridge, onNativeAction, reportReply } from '@/lib/androidApp';

/**
 * Receives inline replies typed into a notification and sends them.
 *
 * The Service Worker cannot encrypt — conversation keys live in this page's
 * WebCrypto context and are never handed to the SW. So the SW posts the typed
 * text here, and this hook does the encryption and the send.
 *
 * Two rules shape this file:
 *
 * 1. Dedupe by `clientMessageId`. Android generates the id once per reply and
 *    reuses it on every retry, so the id becomes the message primary key. A
 *    second insert with the same key is rejected by the database, which is what
 *    makes a retried reply land exactly once.
 * 2. Queue until auth and the conversation key are both ready. The queue is
 *    held in memory only — a reply waiting for its key is never written to
 *    disk, so plaintext never sits at rest.
 */

interface PendingReply {
  clientMessageId: string;
  conversationId: string;
  text: string;
  attempts: number;
}

const pending: PendingReply[] = [];
const MAX_ATTEMPTS = 40;
let retryTimer: ReturnType<typeof setInterval> | null = null;

/** Ids already handed to the database, so a duplicate event is a no-op. */
const seen = new Set<string>();

async function trySend(item: PendingReply): Promise<boolean> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) return false;

  try {
    await sendReply(item);
    return true;
  } catch (err) {
    // Either the key has not arrived yet or the message did not reach the
    // database. Both stay queued: a false "sent" is worse than a visible wait.
    console.error('[reply] send failed:', err);
    return false;
  }
}

let draining = false;

async function drain(): Promise<void> {
  if (draining || pending.length === 0) return;
  draining = true;
  const batch = pending.splice(0);
  const still: PendingReply[] = [];
  for (const item of batch) {
    const ok = await trySend(item);
    if (ok) {
      // In the Android app the notification itself shows the sent reply.
      if (bridge()) reportReply(item.conversationId, item.text, true);
      else toast.success('Reply sent.');
      continue;
    }
    item.attempts += 1;
    if (item.attempts < MAX_ATTEMPTS) {
      still.push(item);
    } else {
      // Out of retries. Say so instead of leaving the user believing it landed.
      toast.error('Reply not delivered. Open the chat to send it.');
      reportReply(item.conversationId, item.text, false);
    }
  }
  pending.unshift(...still);
  draining = false;
}

function startRetry(): void {
  if (retryTimer) return;
  retryTimer = setInterval(() => {
    if (pending.length === 0) {
      if (draining) return;
      if (retryTimer) clearInterval(retryTimer);
      retryTimer = null;
      return;
    }
    void drain();
  }, 1500);
}

export function useNotificationReply(): void {
  useEffect(() => {
    const handle = (event: MessageEvent) => {
      const payload = event.data;
      if (!payload || payload.type !== 'mesta:notification-reply') return;

      const conversationId: string | null = payload.conversationId ?? null;
      const text: string = typeof payload.text === 'string' ? payload.text.trim() : '';
      // Android's stable idempotency key. Fall back to a generated id only if an
      // older build omitted it.
      const clientMessageId: string =
        typeof payload.clientMessageId === 'string' && payload.clientMessageId
          ? payload.clientMessageId
          : crypto.randomUUID();

      if (!conversationId || !text) return;
      if (seen.has(clientMessageId)) return;
      seen.add(clientMessageId);

      pending.push({ clientMessageId, conversationId, text, attempts: 0 });
      startRetry();
      void drain();
    };

    const onOnline = () => {
      void drain();
    };

    navigator.serviceWorker?.addEventListener('message', handle);
    // The Android app hands over the text typed into its notification.
    const offNative = onNativeAction('reply', (payload) => {
      void handle(
        new MessageEvent('message', { data: { ...payload, type: 'mesta:notification-reply' } }),
      );
    });
    const offActions = onNativeAction('chat', (payload) => void runChatAction(payload as unknown as ChatAction));
    window.addEventListener('online', onOnline);

    // A reply that arrived while the page was still booting is drained here.
    void drain();

    return () => {
      offNative();
      offActions();
      navigator.serviceWorker?.removeEventListener('message', handle);
      window.removeEventListener('online', onOnline);
      if (retryTimer) clearInterval(retryTimer);
      retryTimer = null;
    };
  }, []);
}
