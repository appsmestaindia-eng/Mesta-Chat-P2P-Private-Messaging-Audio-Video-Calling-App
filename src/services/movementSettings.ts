import { db } from '@/services/db';

/** Audience levels accepted by `public.visibility_level`. */
export type MovementAudience = 'everyone' | 'contacts' | 'selected' | 'fav_friends' | 'nobody';

export interface MovementSettings {
  view_audience: MovementAudience;
  allow_likes: boolean;
  like_audience: MovementAudience;
  allow_replies: boolean;
  reply_audience: MovementAudience;
  video_sound_default: boolean;
  selected_contacts: string[];
  hidden_from: string[];
  fav_friends: string[];
}

export interface MovementInteractionFlags {
  can_view: boolean;
  can_like: boolean;
  can_reply: boolean;
}

const DEFAULTS: MovementSettings = {
  view_audience: 'everyone',
  allow_likes: true,
  like_audience: 'everyone',
  allow_replies: true,
  reply_audience: 'everyone',
  video_sound_default: true,
  selected_contacts: [],
  hidden_from: [],
  fav_friends: [],
};

function normalise(row: Record<string, unknown> | null): MovementSettings {
  if (!row) return { ...DEFAULTS };
  return {
    view_audience: (row.view_audience as MovementAudience) ?? DEFAULTS.view_audience,
    allow_likes: Boolean(row.allow_likes ?? DEFAULTS.allow_likes),
    like_audience: (row.like_audience as MovementAudience) ?? DEFAULTS.like_audience,
    allow_replies: Boolean(row.allow_replies ?? DEFAULTS.allow_replies),
    reply_audience: (row.reply_audience as MovementAudience) ?? DEFAULTS.reply_audience,
    video_sound_default: Boolean(row.video_sound_default ?? DEFAULTS.video_sound_default),
    selected_contacts: Array.isArray(row.selected_contacts) ? (row.selected_contacts as string[]) : [],
    hidden_from: Array.isArray(row.hidden_from) ? (row.hidden_from as string[]) : [],
    fav_friends: Array.isArray(row.fav_friends) ? (row.fav_friends as string[]) : [],
  };
}

/** Reads the signed-in user's own settings, creating the default row server-side. */
export async function fetchMovementSettings(): Promise<MovementSettings> {
  const { data, error } = await db.rpc('movement_settings_get');
  if (error) throw new Error(error.message);
  return normalise(data as Record<string, unknown> | null);
}

/**
 * Persists a partial change. Only the supplied keys are written, so two devices
 * editing different sections cannot clobber each other.
 */
export async function saveMovementSettings(
  patch: Partial<MovementSettings>,
): Promise<MovementSettings> {
  const { data, error } = await db.rpc('movement_settings_set', {
    p_view_audience: patch.view_audience ?? null,
    p_allow_likes: patch.allow_likes ?? null,
    p_like_audience: patch.like_audience ?? null,
    p_allow_replies: patch.allow_replies ?? null,
    p_reply_audience: patch.reply_audience ?? null,
    p_video_sound_default: patch.video_sound_default ?? null,
    p_selected_contacts: patch.selected_contacts ?? null,
    p_hidden_from: patch.hidden_from ?? null,
    p_fav_friends: patch.fav_friends ?? null,
  });
  if (error) throw new Error(error.message);
  return normalise(data as Record<string, unknown> | null);
}

/**
 * Server-resolved permissions for someone else's Movements. The owner's contact
 * lists never leave the database — only the resulting booleans come back.
 */
export async function fetchMovementInteractionFlags(
  ownerId: string,
): Promise<MovementInteractionFlags> {
  const { data, error } = await db.rpc('movement_interaction_flags', { p_owner: ownerId });
  if (error) throw new Error(error.message);
  const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
  return {
    can_view: Boolean(row?.can_view),
    can_like: Boolean(row?.can_like),
    can_reply: Boolean(row?.can_reply),
  };
}

/**
 * Delivers a private reply as an encrypted direct message. The database checks
 * the author's reply audience, blocking and conversation membership before the
 * row is written, so a tampered client cannot bypass the setting.
 */
export async function sendMovementReply(
  storyId: string,
  conversationId: string,
  ciphertext: string,
  iv: string,
  messageId?: string,
): Promise<string> {
  const { data, error } = await db.rpc('send_movement_reply', {
    p_story_id: storyId,
    p_conversation_id: conversationId,
    p_ciphertext: ciphertext,
    p_iv: iv,
    ...(messageId ? { p_message_id: messageId } : {}),
  });
  if (error) throw new Error(error.message);
  return String(data);
}
