import type { AlertSoundId, CallSoundId } from '@/lib/alertSounds';

export type VisibilityLevel = 'everyone' | 'contacts' | 'selected' | 'nobody';
export type Discoverability = 'everyone' | 'contacts' | 'nobody';
export type PrivacyPreset = 'maximum' | 'balanced' | 'open';
export type FriendRequestStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled';

export interface NotificationPreferences {
  user_id: string;
  messages_enabled: boolean;
  calls_enabled: boolean;
  groups_enabled: boolean;
  activity_enabled: boolean;
  sound_enabled: boolean;
  vibration_enabled: boolean;
  preview_enabled: boolean;
  hide_content_on_lock_screen: boolean;
  quiet_hours_enabled: boolean;
  quiet_hours_start: string;
  quiet_hours_end: string;
  dnd_enabled: boolean;
  dnd_start: string;
  dnd_end: string;
  alert_sound: AlertSoundId;
  call_sound: CallSoundId;
  alert_volume: number;
  preset: PrivacyPreset;
  /** plain = sender + text, encrypted = sender + a neutral line. */
  notification_preview: 'plain' | 'encrypted';
  updated_at: string;
}

export interface PrivacySettings {
  user_id: string;
  discoverability: Discoverability;
  who_can_message: VisibilityLevel;
  /** Two-value gate: direct messages require an accepted friend request. */
  message_policy: 'everyone' | 'friend_request';
  profile_photo: VisibilityLevel;
  cover_photo: VisibilityLevel;
  bio: VisibilityLevel;
  about: VisibilityLevel;
  online_status: VisibilityLevel;
  last_seen: VisibilityLevel;
  read_receipts: VisibilityLevel;
  activity_status: VisibilityLevel;
  auto_privacy_rules: boolean;
  who_can_add_to_groups: 'everyone' | 'contacts' | 'nobody';
  ip_protection: boolean;
  updated_at: string;
}

export interface PrivacyException {
  id: string;
  user_id: string;
  target_id: string;
  field: string;
  allowed: boolean;
  created_at: string;
}

export interface FriendRequestRow {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: FriendRequestStatus;
  message: string;
  created_at: string;
  responded_at: string | null;
}

export interface BlockedRow {
  id: string;
  blocker_id: string;
  blocked_id: string;
  created_at: string;
}

export interface SessionRow {
  id: string;
  user_id: string;
  device_label: string;
  user_agent: string;
  ip_hash: string | null;
  created_at: string;
  last_active_at: string;
  revoked_at: string | null;
}

export interface AuditRow {
  id: string;
  user_id: string;
  action: string;
  detail: Record<string, unknown>;
  created_at: string;
}

export interface DeliveryRow {
  id: string;
  user_id: string;
  category: string;
  dedupe_key: string;
  status: string;
  reason: string | null;
  created_at: string;
}

export interface ContactNotificationSetting {
  id: string;
  user_id: string;
  contact_id: string;
  muted: boolean;
  mute_until: string | null;
  custom_sound: string | null;
  schedule_start: string | null;
  schedule_end: string | null;
  updated_at: string;
}

export interface VisibleProfile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  status: string;
  last_seen_at: string | null;
  created_at: string;
  /** The target's rule for who may start a direct chat. */
  message_policy?: 'everyone' | 'friend_request';
}

export interface SuggestedPerson {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  mutual_count: number;
}

export interface ExportRequestRow {
  id: string;
  user_id: string;
  status: string;
  created_at: string;
  completed_at: string | null;
}
