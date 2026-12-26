import { supabase } from '@/db/supabase';
import { bridge } from '@/lib/androidApp';
import { markConversationRead, setConversationMute } from '@/services/api';

/** "Mark as read" or "Mute" tapped in an Android notification. */
export interface ChatAction {
  id: string;
  action: 'read' | 'mute';
  conversationId: string;
  /** Epoch milliseconds, for a mute. */
  until?: number;
}

const DELAYS = [0, 1000, 2000, 4000, 6000];

async function apply(item: ChatAction): Promise<void> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('Not signed in.');
  if (item.action === 'read') {
    await markConversationRead(item.conversationId);
  } else if (item.until && item.until > Date.now()) {
    await setConversationMute(item.conversationId, data.session.user.id, new Date(item.until).toISOString());
  }
}

export async function runChatAction(item: ChatAction, delays = DELAYS): Promise<void> {
  for (const delay of delays) {
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    try {
      await apply(item);
      bridge()?.chatActionDone?.(item.id);
      return;
    } catch (error) {
      console.error('[notification] not saved yet', item.action, error);
    }
  }
  // The phone itself stays quiet already; the server learns of the mute when the
  // app is next opened. A late "read" could cover messages nobody has seen.
  if (item.action === 'mute') bridge()?.keepChatAction?.(JSON.stringify(item));
  bridge()?.chatActionDone?.(item.id);
}
