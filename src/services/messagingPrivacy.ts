import { db } from '@/services/db';

export interface MessagingPrivacy {
  typing_indicators: boolean;
  recording_indicators: boolean;
  read_receipts: boolean;
}

const DEFAULTS: MessagingPrivacy = {
  typing_indicators: true,
  recording_indicators: true,
  read_receipts: true,
};

export async function fetchMessagingPrivacy(userId: string): Promise<MessagingPrivacy> {
  const { data } = await db.from('messaging_privacy').select('*').eq('user_id', userId).maybeSingle();
  if (!data) return DEFAULTS;
  return {
    typing_indicators: data.typing_indicators !== false,
    recording_indicators: data.recording_indicators !== false,
    read_receipts: data.read_receipts !== false,
  };
}

export async function saveMessagingPrivacy(
  userId: string,
  patch: Partial<MessagingPrivacy>,
): Promise<void> {
  const { error } = await db
    .from('messaging_privacy')
    .upsert({ user_id: userId, ...patch }, { onConflict: 'user_id' });
  if (error) throw new Error(error.message);
}
