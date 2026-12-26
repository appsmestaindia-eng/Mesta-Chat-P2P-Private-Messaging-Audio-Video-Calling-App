import { supabase } from '@/db/supabase';
import { bridge, reportReply } from '@/lib/androidApp';
import { type ChatAction, runChatAction } from '@/lib/chatAction';
import { ensureDevice } from '@/lib/e2ee';
import { sendReply, type NotificationReply } from '@/lib/sendReply';

/**
 * Sends replies typed into a notification, and carries out its "Mark as read"
 * and "Mute" buttons, while the app is closed. It has no
 * screen: the Android service loads it, waits for the result and drops it. The
 * encryption keys live in this origin's storage, which is why it is a page.
 */
const DELAYS = [0, 1000, 2000, 4000, 6000];

async function deliver(reply: NotificationReply): Promise<void> {
  let failure: unknown;
  for (const delay of DELAYS) {
    await new Promise((resolve) => setTimeout(resolve, delay));
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw new Error('Not signed in.');
      await ensureDevice(data.session.user.id);
      await sendReply(reply);
      return;
    } catch (error) {
      failure = error;
    }
  }
  throw failure;
}

async function runActions(): Promise<void> {
  for (;;) {
    const raw = bridge()?.takeAction?.('chat');
    if (!raw) return;
    await runChatAction(JSON.parse(raw) as ChatAction);
  }
}

async function run(): Promise<void> {
  for (;;) {
    const raw = bridge()?.takeAction?.('reply');
    if (!raw) return;
    const reply = JSON.parse(raw) as NotificationReply;
    try {
      await deliver(reply);
      reportReply(reply.conversationId, reply.text, true);
    } catch (error) {
      console.error('[reply] not sent', error);
      // Kept for the app, which sends it when it is next opened.
      bridge()?.keepReply?.(raw);
      reportReply(reply.conversationId, reply.text, false);
    }
  }
}

(window as unknown as { __mestaReplies?: () => void }).__mestaReplies = () => {
  void run();
  void runActions();
};
void run();
void runActions();
