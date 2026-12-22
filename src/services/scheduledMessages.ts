import { db } from '@/services/db';

export const MAX_SCHEDULE_DAYS = 15;

export interface ScheduledMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  ciphertext: string;
  iv: string;
  msg_type: string;
  scheduled_for: string;
  status: 'pending' | 'sent' | 'cancelled' | 'failed';
  sent_message_id: string | null;
  failure_reason: string | null;
  created_at: string;
}

export function maxScheduleDate(): Date {
  const d = new Date();
  d.setDate(d.getDate() + MAX_SCHEDULE_DAYS);
  return d;
}

/** Local-time `datetime-local` value for a Date. */
export function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function validateScheduleTime(value: string): string | null {
  if (!value) return 'Choose a date and time.';
  const when = new Date(value);
  if (Number.isNaN(when.getTime())) return 'That date is not valid.';
  if (when.getTime() <= Date.now()) return 'Choose a time in the future.';
  if (when.getTime() > maxScheduleDate().getTime()) {
    return `You can schedule up to ${MAX_SCHEDULE_DAYS} days ahead.`;
  }
  return null;
}

export async function createScheduledMessage(input: {
  conversationId: string;
  senderId: string;
  ciphertext: string;
  iv: string;
  scheduledFor: Date;
  msgType?: string;
}): Promise<ScheduledMessage> {
  const { data, error } = await db
    .from('scheduled_messages')
    .insert({
      conversation_id: input.conversationId,
      sender_id: input.senderId,
      ciphertext: input.ciphertext,
      iv: input.iv,
      msg_type: input.msgType ?? 'text',
      scheduled_for: input.scheduledFor.toISOString(),
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as ScheduledMessage;
}

export async function fetchScheduledMessages(
  conversationId: string,
): Promise<ScheduledMessage[]> {
  const { data, error } = await db
    .from('scheduled_messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('scheduled_for', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as ScheduledMessage[];
}

export async function updateScheduledMessage(
  id: string,
  patch: { ciphertext?: string; iv?: string; scheduled_for?: string },
): Promise<void> {
  const { error } = await db.from('scheduled_messages').update(patch).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function cancelScheduledMessage(id: string): Promise<void> {
  const { error } = await db
    .from('scheduled_messages')
    .update({ status: 'cancelled' })
    .eq('id', id);
  if (error) throw new Error(error.message);
}
