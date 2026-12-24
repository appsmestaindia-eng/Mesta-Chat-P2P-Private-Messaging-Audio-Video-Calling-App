import type { Database } from './database.types';

type PublicSchema = Database['public'];

export type Tables<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Row'];
export type TablesInsert<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Insert'];
export type TablesUpdate<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Update'];
export type Views<T extends keyof PublicSchema['Views']> = PublicSchema['Views'][T]['Row'];

export type Profile = Tables<'profiles'>;
export type PublicProfile = Views<'public_profiles'>;
export type AdminProfile = Views<'admin_profiles'>;
export type Conversation = Tables<'conversations'>;
export type ConversationMember = Tables<'conversation_members'>;
export type Message = Tables<'messages'>;
export type MessageReceipt = Tables<'message_receipts'>;
export type MessageReaction = Tables<'message_reactions'>;
export type Device = Tables<'devices'>;
export type DevicePublicKey = Views<'device_public_keys'>;
export type ConversationKey = Tables<'conversation_keys'>;
export type Story = Tables<'stories'>;
export type StoryView = Tables<'story_views'>;
export type Call = Tables<'calls'>;
export type CallParticipant = Tables<'call_participants'>;
export type Report = Tables<'reports'>;
export type SecurityLog = Tables<'security_logs'>;
export type AdminAuditLog = Tables<'admin_audit_logs'>;
export type PlatformSetting = Tables<'platform_settings'>;

export type UserRole = Database['public']['Enums']['user_role'];
export type AccountStatus = Database['public']['Enums']['account_status'];
export type ConversationType = Database['public']['Enums']['conversation_type'];
export type MessageType = Database['public']['Enums']['message_type'];
export type CallType = Database['public']['Enums']['call_type'];
export type CallStatus = Database['public']['Enums']['call_status'];
export type ReportStatus = Database['public']['Enums']['report_status'];

export interface ConversationSummary {
  id: string;
  type: ConversationType;
  title: string | null;
  avatar_url: string | null;
  last_message_at: string;
  disappearing_seconds: number;
  unread_count: number;
  member_count: number;
  peer_id: string | null;
  peer_username: string | null;
  peer_display_name: string | null;
  peer_avatar_url: string | null;
  last_ciphertext: string | null;
  last_iv: string | null;
  last_type: MessageType | null;
  last_sender: string | null;
  last_created_at: string | null;
}

export interface AdminUserRow {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  role: UserRole;
  status: AccountStatus;
  email_verified: boolean;
  email_masked: string | null;
  created_at: string;
  last_seen_at: string;
  message_count: number;
}

export interface AdminStats {
  total_users: number;
  verified_users: number;
  unverified_users: number;
  suspended_users: number;
  admins: number;
  new_users_7d: number;
  conversations: number;
  group_conversations: number;
  messages: number;
  messages_24h: number;
  stories_active: number;
  calls_total: number;
  open_reports: number;
  security_events_24h: number;
}

export interface DatabaseHealth {
  db_size_bytes: number;
  public_tables: number;
  rls_enabled_tables: number;
  active_connections: number;
  storage_objects: number;
  expired_messages: number;
  oldest_message_at: string | null;
  latest_migration: string | null;
}

export interface MediaMeta {
  name?: string;
  /** Non-destructive editor overlay, rendered by the viewer. */
  overlay?: import('@/components/movements/editor/core').OverlayDoc;
  size?: number;
  mime?: string;
  iv?: string;
  duration?: number;
  width?: number;
  height?: number;
  drive?: boolean;
  /** True when the file was delivered over a direct P2P transfer, not Storage. */
  p2p?: boolean;
  /** The file_transfers row this message represents. */
  transferId?: string;
  /** View Once: the deadline after which an unread message self-destructs. */
  peekExpiresAt?: string;
  /** SHA-256 of the received bytes, verified before the transfer is reported done. */
  sha256?: string;
  /**
   * View Once marker. The message row carries only a decoy label and this flag;
   * the real ciphertext lives in peek_payloads and is released once, server-side.
   */
  peek?: boolean;
}

export interface DecryptedMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  text: string;
  msg_type: MessageType;
  media_path: string | null;
  media_meta: MediaMeta | null;
  reply_to_id: string | null;
  expires_at: string | null;
  created_at: string;
  failed?: boolean;
}
