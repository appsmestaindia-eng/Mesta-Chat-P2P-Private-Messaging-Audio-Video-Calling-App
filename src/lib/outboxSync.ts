import { flushOutbox, listPending } from '@/lib/outbox';
import { sendMessage, type SendMessageInput } from '@/services/api';
import { supabase } from '@/db/supabase';

/** How often a queue that could not be sent is tried again. */
const RETRY_MS = 5_000;

/** Sends everything written offline. Safe to call at any time and from any screen. */
export async function sendPending(accountId: string): Promise<void> {
  const waiting = await listPending().catch(() => []);
  if (!waiting.length) return;
  // Without a live session the server refuses the row.
  const { data } = await supabase.auth.getSession();
  if (data.session?.user.id !== accountId) return;

  await flushOutbox(async (item) => {
    const row = await sendMessage({
      id: item.id,
      conversation_id: item.conversation_id,
      ciphertext: item.ciphertext,
      iv: item.iv,
      msg_type: item.msg_type,
      media_path: item.media_path,
      media_meta: item.media_meta,
      reply_to_id: item.reply_to_id,
      preview_text: item.preview_text ?? null,
    } as SendMessageInput);
    return row as unknown as Record<string, unknown>;
  }, accountId);
}

/** Watches for the network to return and keeps retrying until the queue is empty. */
export function startOutboxSync(accountId: string): () => void {
  const run = () => void sendPending(accountId).catch(() => undefined);
  const onVisible = () => {
    if (document.visibilityState === 'visible') run();
  };
  run();
  const timer = window.setInterval(run, RETRY_MS);
  window.addEventListener('online', run);
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener('online', run);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
