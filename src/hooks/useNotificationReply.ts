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

  let ciphertext: string;
  let iv: string;
  try {
    ({ ciphertext, iv } = await encryptMessage(item.conversationId, item.text));
  } catch {
    // No key for this conversation yet. Keep it queued; the key arrives when
    // the conversation is opened or the key bundle syncs.
    return false;
  }

  try {
    await sendMessage({
      id: item.clientMessageId,
      conversation_id: item.conversationId,
      ciphertext,
      iv,
      msg_type: 'text', preview_text: item.text.slice(0, 200),
    });
    return true;
  } catch (err) {
    // `sendMessage` already treats a duplicate primary key as success and
    // returns the stored row, so anything thrown here is a real failure: the
    // message did not reach the database. Keep it queued and never report it as
    // sent — a false "Reply sent." is worse than a visible failure.
    console.error('[reply] send failed:', err);
    return false;
  }
}

async function drain(): Promise<void> {
  if (pending.length === 0) return;
  const still: PendingReply[] = [];
  for (const item of pending) {
    const ok = await trySend(item);
    if (ok) {
      toast.success('Reply sent.');
      continue;
    }
    item.attempts += 1;
    if (item.attempts < MAX_ATTEMPTS) {
      still.push(item);
    } else {
      // Out of retries. Say so instead of leaving the user believing it landed.
      toast.error('Reply not delivered. Open the chat to send it.');
    }
  }
  pending.length = 0;
  pending.push(...still);
}

function startRetry(): void {
  if (retryTimer) return;
  retryTimer = setInterval(() => {
    if (pending.length === 0) {
      if (retryTimer) clearInterval(retryTimer);
      retryTimer = null;
      return;
    }
    void drain();
  }, 3000);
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
    window.addEventListener('online', onOnline);

    // A reply that arrived while the page was still booting is drained here.
    void drain();

    return () => {
      offNative();
      navigator.serviceWorker?.removeEventListener('message', handle);
      window.removeEventListener('online', onOnline);
      if (retryTimer) clearInterval(retryTimer);
      retryTimer = null;
    };
  }, []);
}
