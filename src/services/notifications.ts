import { db } from '@/services/db';

/** The eleven categories a user can configure independently. */
export type NotificationCategory =
  | 'messages'
  | 'media'
  | 'voice'
  | 'groups'
  | 'audio_calls'
  | 'video_calls'
  | 'movements'
  | 'story_replies'
  | 'story_likes'
  | 'group_invites'
  | 'security';

export const NOTIFICATION_CATEGORIES: {
  id: NotificationCategory;
  label: string;
  description: string;
}[] = [
  { id: 'messages', label: 'Private Messages', description: 'Direct text messages and files' },
  { id: 'media', label: 'Photos & Videos', description: 'Photos and videos sent to you' },
  { id: 'voice', label: 'Voice Messages', description: 'Voice notes sent to you' },
  { id: 'groups', label: 'Group Messages', description: 'Messages in group conversations' },
  { id: 'audio_calls', label: 'Audio Calls', description: 'Incoming and missed audio calls' },
  { id: 'video_calls', label: 'Video Calls', description: 'Incoming and missed video calls' },
  { id: 'movements', label: 'Movements', description: 'New Movements from your contacts' },
  { id: 'story_replies', label: 'Story Replies', description: 'Replies to your Movements' },
  { id: 'story_likes', label: 'Story Likes', description: 'Likes on your Movements' },
  { id: 'group_invites', label: 'Group Invitations', description: 'Invitations to join a group' },
  { id: 'security', label: 'Security Alerts', description: 'Sign-ins and account safety' },
];

export interface CategorySetting {
  user_id: string;
  category: NotificationCategory;
  enabled: boolean;
  sound_enabled: boolean;
  vibration_enabled: boolean;
  preview_enabled: boolean;
  sound_id: string;
  updated_at: string;
}

export interface NotificationEvent {
  id: string;
  user_id: string;
  category: NotificationCategory;
  actor_id: string | null;
  conversation_id: string | null;
  message_id: string | null;
  story_id: string | null;
  call_id: string | null;
  msg_type: string | null;
  title: string;
  body: string;
  deep_link: string;
  read_at: string | null;
  dismissed_at: string | null;
  expires_at: string;
  created_at: string;
}

export async function fetchCategorySettings(userId: string): Promise<CategorySetting[]> {
  const { data, error } = await db
    .from('notification_category_settings')
    .select('*')
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
  return (data ?? []) as CategorySetting[];
}

export async function saveCategorySetting(
  userId: string,
  category: NotificationCategory,
  patch: Partial<Pick<CategorySetting, 'enabled' | 'sound_enabled' | 'vibration_enabled' | 'preview_enabled' | 'sound_id'>>,
): Promise<void> {
  const { error } = await db.from('notification_category_settings').upsert(
    {
      user_id: userId,
      category,
      ...patch,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,category' },
  );
  if (error) throw new Error(error.message);
}

export async function fetchNotificationEvents(userId: string, limit = 80): Promise<NotificationEvent[]> {
  const { data, error } = await db
    .from('notification_events')
    .select('*')
    .eq('user_id', userId)
    .is('dismissed_at', null)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as NotificationEvent[];
}

export async function fetchUnreadCount(userId: string): Promise<number> {
  const { count, error } = await db
    .from('notification_events')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('read_at', null)
    .is('dismissed_at', null);
  if (error) return 0;
  return count ?? 0;
}

/** Read state is only ever set when the activity behind the event was opened. */
export async function markEventRead(id: string): Promise<void> {
  await db.rpc('mark_notification_read', { p_event_id: id });
}

export async function markEventReadByMessageId(messageId: string): Promise<void> {
  await db.rpc('mark_notification_read', { p_message_id: messageId });
}

export async function markAllEventsRead(userId: string): Promise<void> {
  await db
    .from('notification_events')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .is('read_at', null);
}

export async function dismissEvent(id: string): Promise<void> {
  await db
    .from('notification_events')
    .update({ dismissed_at: new Date().toISOString() })
    .eq('id', id);
}

export async function clearReadEvents(userId: string): Promise<void> {
  await db
    .from('notification_events')
    .update({ dismissed_at: new Date().toISOString() })
    .eq('user_id', userId)
    .not('read_at', 'is', null);
}
