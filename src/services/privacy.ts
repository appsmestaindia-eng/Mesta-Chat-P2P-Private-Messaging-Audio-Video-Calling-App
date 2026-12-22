import { db } from '@/services/db';
import type {
  AuditRow,
  BlockedRow,
  ContactNotificationSetting,
  DeliveryRow,
  Discoverability,
  ExportRequestRow,
  FriendRequestRow,
  NotificationPreferences,
  PrivacyException,
  PrivacyPreset,
  PrivacySettings,
  SessionRow,
  SuggestedPerson,
  VisibleProfile,
  VisibilityLevel,
} from '@/types/privacy.types';
import { rotateAvatar } from '@/services/storage';

export async function fetchNotificationPreferences(userId: string): Promise<NotificationPreferences | null> {
  const { data } = await db.from('notification_preferences').select('*').eq('user_id', userId).maybeSingle();
  return (data as NotificationPreferences | null) ?? null;
}

export async function saveNotificationPreferences(
  userId: string,
  patch: Partial<NotificationPreferences>,
): Promise<void> {
  const { error } = await db
    .from('notification_preferences')
    .upsert({ user_id: userId, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
  if (error) throw new Error(error.message);
}

export async function fetchPrivacySettings(userId: string): Promise<PrivacySettings | null> {
  const { data } = await db.from('privacy_settings').select('*').eq('user_id', userId).maybeSingle();
  return (data as PrivacySettings | null) ?? null;
}

export async function savePrivacySettings(userId: string, patch: Partial<PrivacySettings>): Promise<void> {
  const { error } = await db
    .from('privacy_settings')
    .upsert({ user_id: userId, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
  if (error) throw new Error(error.message);

  // A signed URL stays valid until it expires, so tightening profile photo
  // visibility must also move the object. Otherwise a viewer who already holds
  // a URL keeps seeing the photo for the rest of its lifetime.
  if ('profile_photo' in patch) {
    const { data: profile } = await db
      .from('profiles')
      .select('avatar_url')
      .eq('id', userId)
      .maybeSingle();
    const current = (profile as { avatar_url: string | null } | null)?.avatar_url ?? null;
    if (current) {
      try {
        const next = await rotateAvatar(userId, current);
        if (next) {
          await db.from('profiles').update({ avatar_url: next }).eq('id', userId);
        }
      } catch {
        // Rotation is best effort: the privacy row is already saved and the
        // storage policy still denies new requests.
      }
    }
  }

  await logPrivacyAction(userId, 'privacy_settings_updated', patch as Record<string, unknown>);
}

export async function applyPrivacyPreset(preset: PrivacyPreset): Promise<void> {
  const { error } = await db.rpc('apply_privacy_preset', { p_preset: preset });
  if (error) throw new Error(error.message);
}

export async function fetchPrivacyExceptions(userId: string): Promise<PrivacyException[]> {
  const { data } = await db.from('privacy_exceptions').select('*').eq('user_id', userId);
  return (data as PrivacyException[] | null) ?? [];
}

export async function addPrivacyException(
  userId: string,
  targetId: string,
  field: string,
  allowed = true,
): Promise<void> {
  const { error } = await db
    .from('privacy_exceptions')
    .upsert({ user_id: userId, target_id: targetId, field, allowed }, { onConflict: 'user_id,target_id,field' });
  if (error) throw new Error(error.message);
  await logPrivacyAction(userId, 'exception_added', { target_id: targetId, field, allowed });
}

export async function removePrivacyException(id: string): Promise<void> {
  const { error } = await db.from('privacy_exceptions').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function fetchBlockedUsers(userId: string): Promise<BlockedRow[]> {
  const { data } = await db.from('blocks').select('*').eq('blocker_id', userId).order('created_at', { ascending: false });
  return (data as BlockedRow[] | null) ?? [];
}

export async function blockUser(userId: string, targetId: string): Promise<void> {
  const { error } = await db.from('blocks').insert({ blocker_id: userId, blocked_id: targetId });
  if (error && !/duplicate/i.test(error.message)) throw new Error(error.message);
  await db.from('friend_requests').delete().or(`and(sender_id.eq.${userId},receiver_id.eq.${targetId}),and(sender_id.eq.${targetId},receiver_id.eq.${userId})`);
  await logPrivacyAction(userId, 'user_blocked', { target_id: targetId });
}

export async function unblockUser(userId: string, targetId: string): Promise<void> {
  const { error } = await db.from('blocks').delete().eq('blocker_id', userId).eq('blocked_id', targetId);
  if (error) throw new Error(error.message);
  await logPrivacyAction(userId, 'user_unblocked', { target_id: targetId });
}

export async function fetchFriendRequests(userId: string): Promise<FriendRequestRow[]> {
  const { data } = await db
    .from('friend_requests')
    .select('*')
    .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
    .order('created_at', { ascending: false });
  return (data as FriendRequestRow[] | null) ?? [];
}

export async function sendFriendRequest(senderId: string, receiverId: string, message = ''): Promise<void> {
  const { error } = await db
    .from('friend_requests')
    .upsert({ sender_id: senderId, receiver_id: receiverId, status: 'pending', message }, { onConflict: 'sender_id,receiver_id' });
  if (error) throw new Error(error.message);
}

export async function respondFriendRequest(id: string, status: 'accepted' | 'rejected'): Promise<void> {
  const { error } = await db
    .from('friend_requests')
    .update({ status, responded_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function searchPeople(query: string): Promise<VisibleProfile[]> {
  const { data, error } = await db.rpc('search_people', { p_query: query });
  if (error) throw new Error(error.message);
  return (data as VisibleProfile[] | null) ?? [];
}

export async function fetchSuggestedPeople(): Promise<SuggestedPerson[]> {
  const { data } = await db.rpc('suggested_people');
  return (data as SuggestedPerson[] | null) ?? [];
}

export async function fetchMutualContacts(otherId: string): Promise<VisibleProfile[]> {
  const { data } = await db.rpc('mutual_contacts', { p_other: otherId });
  return (data as VisibleProfile[] | null) ?? [];
}

export async function fetchContactNotificationSettings(userId: string): Promise<ContactNotificationSetting[]> {
  const { data } = await db.from('contact_notification_settings').select('*').eq('user_id', userId);
  return (data as ContactNotificationSetting[] | null) ?? [];
}

export async function saveContactNotificationSetting(
  userId: string,
  contactId: string,
  patch: Partial<ContactNotificationSetting>,
): Promise<void> {
  const { error } = await db
    .from('contact_notification_settings')
    .upsert(
      { user_id: userId, contact_id: contactId, ...patch, updated_at: new Date().toISOString() },
      { onConflict: 'user_id,contact_id' },
    );
  if (error) throw new Error(error.message);
}

export async function fetchSessions(userId: string): Promise<SessionRow[]> {
  const { data } = await db
    .from('user_sessions')
    .select('*')
    .eq('user_id', userId)
    .order('last_active_at', { ascending: false });
  return (data as SessionRow[] | null) ?? [];
}

export async function registerSession(
  userId: string,
  deviceLabel: string,
  userAgent: string,
): Promise<string | null> {
  const { data } = await db
    .from('user_sessions')
    .select('id')
    .eq('user_id', userId)
    .eq('user_agent', userAgent)
    .is('revoked_at', null)
    .maybeSingle();
  if (data) {
    await db.from('user_sessions').update({ last_active_at: new Date().toISOString() }).eq('id', data.id);
    return (data.id as string | undefined) ?? null;
  }
  const { data: inserted } = await db
    .from('user_sessions')
    .insert({ user_id: userId, device_label: deviceLabel, user_agent: userAgent })
    .select('id')
    .maybeSingle();
  return (inserted?.id as string | undefined) ?? null;
}

export async function revokeSession(id: string): Promise<void> {
  const { error } = await db.from('user_sessions').update({ revoked_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function fetchPrivacyAudit(userId: string): Promise<AuditRow[]> {
  const { data } = await db
    .from('privacy_audit')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);
  return (data as AuditRow[] | null) ?? [];
}

export async function logPrivacyAction(
  userId: string,
  action: string,
  detail: Record<string, unknown> = {},
): Promise<void> {
  await db.from('privacy_audit').insert({ user_id: userId, action, detail });
}

export async function fetchExportRequests(userId: string): Promise<ExportRequestRow[]> {
  const { data } = await db
    .from('data_export_requests')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  return (data as ExportRequestRow[] | null) ?? [];
}

export async function requestDataExport(userId: string): Promise<Record<string, unknown>> {
  await db.from('data_export_requests').insert({ user_id: userId, status: 'pending' });
  const { data, error } = await db.functions.invoke('privacy-tools', { body: { action: 'export' } });
  if (error) throw new Error(error.message);
  await db
    .from('data_export_requests')
    .update({ status: 'completed', completed_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('status', 'pending');
  return (data as Record<string, unknown>) ?? {};
}

export async function deleteMyAccount(): Promise<void> {
  const { error } = await db.functions.invoke('privacy-tools', { body: { action: 'delete' } });
  if (error) throw new Error(error.message);
}

export async function fetchDeliveryLog(limit = 100): Promise<DeliveryRow[]> {
  const { data } = await db
    .from('notification_deliveries')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  return (data as DeliveryRow[] | null) ?? [];
}

export async function fetchDeliveryStats(): Promise<{ status: string; count: number }[]> {
  const { data } = await db.from('notification_deliveries').select('status');
  const rows = (data as { status: string }[] | null) ?? [];
  const tally = new Map<string, number>();
  for (const row of rows) tally.set(row.status, (tally.get(row.status) ?? 0) + 1);
  return Array.from(tally, ([status, count]) => ({ status, count }));
}

export const VISIBILITY_FIELDS: { key: keyof PrivacySettings; label: string; hint: string }[] = [
  { key: 'profile_photo', label: 'Profile photo', hint: 'Who can see your avatar' },
  { key: 'cover_photo', label: 'Cover photo', hint: 'Who can see your cover image' },
  { key: 'bio', label: 'Bio', hint: 'Who can read your bio' },
  { key: 'about', label: 'About', hint: 'Who can read your about section' },
  { key: 'online_status', label: 'Online status', hint: 'Who can see when you are online' },
  { key: 'last_seen', label: 'Last seen', hint: 'Who can see your last active time' },
  { key: 'read_receipts', label: 'Read receipts', hint: 'Who can see when you read a message' },
  { key: 'activity_status', label: 'Activity status', hint: 'Who can see your activity' },
];

export const VISIBILITY_OPTIONS: { value: VisibilityLevel; label: string }[] = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'contacts', label: 'Contacts only' },
  { value: 'selected', label: 'Selected contacts' },
  { value: 'nobody', label: 'Nobody' },
];

export const DISCOVERABILITY_OPTIONS: { value: Discoverability; label: string }[] = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'contacts', label: 'Contacts only' },
  { value: 'nobody', label: 'Nobody' },
];

export interface UsernameMatch {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

/** Exact-username lookup. Returns only public fields, never bio or last seen. */
export async function lookupUsername(username: string): Promise<UsernameMatch | null> {
  const { data, error } = await db.rpc('lookup_username', { p_username: username.trim() });
  if (error) throw new Error(error.message);
  const rows = Array.isArray(data) ? (data as UsernameMatch[]) : [];
  return rows[0] ?? null;
}
