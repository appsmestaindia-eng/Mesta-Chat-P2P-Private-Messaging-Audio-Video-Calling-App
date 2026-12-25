import { encryptMessage } from '@/lib/e2ee';
import { sendMessage } from '@/services/api';

export interface NotificationReply {
  clientMessageId: string;
  conversationId: string;
  text: string;
}

/** Encrypts and sends one reply. The id makes a repeated attempt harmless. */
export async function sendReply(reply: NotificationReply): Promise<void> {
  const { ciphertext, iv } = await encryptMessage(reply.conversationId, reply.text);
  await sendMessage({
    id: reply.clientMessageId,
    conversation_id: reply.conversationId,
    ciphertext,
    iv,
    msg_type: 'text',
    preview_text: reply.text.slice(0, 200),
  });
}
