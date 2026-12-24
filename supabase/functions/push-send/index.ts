import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { loadOneSignalConfig, sendOneSignal } from '../_shared/onesignal.ts';
import {
  buildFcmMessage,
  channelForCategory,
  isDeadToken,
  parseServiceAccount,
} from '../_shared/fcm.ts';
import { minutesInZone } from '../_shared/time.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function minutesOfDay(value: string): number {
  const [h, m] = value.split(':').map(Number);
  return h * 60 + (m || 0);
}

function inWindow(now: number, start: string, end: string): boolean {
  const s = minutesOfDay(start);
  const e = minutesOfDay(end);
  if (s === e) return false;
  return s < e ? now >= s && now < e : now >= s || now < e;
}

/** The eleven categories the user can configure independently. */
type PrefCategory =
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

type Category =
  | 'message'
  | 'movement'
  | 'story_reply'
  | 'story_like'
  | 'call'
  | 'call_end'
  | 'group_call'
  | 'group_call_end'
  | 'conversation_read'
  | 'invite'
  | 'ping'
  | 'test';

interface RequestBody {
  message_id?: string;
  category?: Category;
  conversation_id?: string;
  user_id?: string;
  story_id?: string;
  answer_id?: string;
  like_id?: string;
  call_id?: string;
  callId?: string;
  actor_id?: string;
  call_status?: string;
}

interface MediaMeta {
  name?: string;
  mime?: string;
  kind?: string;
  /** View Once: the body is a decoy label, so the copy must never describe it. */
  peek?: boolean;
}

interface Copy {
  pref: PrefCategory;
  title: string;
  body: string;
  tag: string;
  url: string;
  actions?: { action: string; title: string }[];
  requireInteraction?: boolean;
  /** Calls ring even when the user silenced message alerts. */
  alwaysSound?: boolean;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Turns message metadata into the phrase the recipient sees.
 *
 * Only the type is read — never the ciphertext. The server cannot decrypt a
 * message and must not try to.
 */
function describeMessage(msgType: string, meta: MediaMeta | null): { pref: PrefCategory; phrase: string } {
  if (meta?.peek === true) return { pref: 'messages', phrase: 'sent you a View Once message' };
  if (msgType === 'image') return { pref: 'media', phrase: 'sent you a photo' };
  if (msgType === 'video') return { pref: 'media', phrase: 'sent you a video' };
  if (msgType === 'voice') return { pref: 'voice', phrase: 'sent you a voice message' };
  if (msgType === 'document') {
    const mime = String(meta?.mime ?? '');
    if (mime.startsWith('audio/')) return { pref: 'messages', phrase: 'sent you an audio file' };
    return { pref: 'messages', phrase: 'sent you a document' };
  }
  if (msgType === 'location' || meta?.kind === 'location')
    return { pref: 'messages', phrase: 'shared their live location' };
  return { pref: 'messages', phrase: 'sent you a message' };
}

// The exact strings the app renders for a non-text message. Kept separate from
// describeMessage because that one is a sentence ("sent you a photo") while
// this one is a standalone label.
function mediaPreviewPhrase(msgType: string, meta: MediaMeta | null): string {
  if (meta?.peek === true) return '🔒 View Once';
  if (msgType === 'image') return '📷 Photo';
  if (msgType === 'video') return '🎥 Video';
  if (msgType === 'voice') return '🎤 Voice message';
  if (msgType === 'document') {
    const mime = String(meta?.mime ?? '');
    if (mime.startsWith('audio/')) return '🎤 Audio';
    return '📎 File';
  }
  if (msgType === 'location' || meta?.kind === 'location') return '📍 Live location';
  return 'New message';
}

function mediaTypeOf(msgType: string, meta: MediaMeta | null): string {
  if (msgType === 'image') return 'photo';
  if (msgType === 'video') return 'video';
  if (msgType === 'voice') return 'voice';
  if (msgType === 'document') {
    const mime = String(meta?.mime ?? '');
    return mime.startsWith('audio/') ? 'audio' : 'file';
  }
  if (msgType === 'location' || meta?.kind === 'location') return 'location';
  return 'text';
}

// ------------------------------------------------------------ FCM (HTTP v1)
// Web Push and OneSignal are separate transports. A phone running the APK has
// no service-worker subscription, so without the OneSignal branch it would be
// unreachable while the browser on the same account kept working.
//
// The direct-FCM path (service-account JWT, per-token fan-out, dead-token
// revocation) was removed when the Android band moved to OneSignal. OneSignal
// targets a user through `external_id`, so there is no token to rotate.

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false } },
  );


  // App Lock is configured per account (profiles.app_lock_enabled). When it is
  // on, message payloads are redacted here — before they are built — so no
  // plaintext ever reaches the push provider, the lock screen, the shade, an
  // expanded view, an action button or a wearable.
  const appLockCache = new Map<string, boolean>();
  const appLockEnabled = async (userId: string): Promise<boolean> => {
    const cached = appLockCache.get(userId);
    if (cached !== undefined) return cached;
    const { data } = await admin
      .from('profiles')
      .select('app_lock_enabled')
      .eq('id', userId)
      .maybeSingle();
    const value = data?.app_lock_enabled === true;
    appLockCache.set(userId, value);
    return value;
  };

  const MESSAGE_CATEGORIES = new Set(['messages', 'media', 'voice', 'groups']);
  const LOCKED_TITLE = 'New message received';
  const LOCKED_BODY = 'Please unlock to see';

  // Two ways in: a signed-in user (client-initiated send) or the database
  // itself (trigger-initiated send, which must work even when the sender's
  // browser has already closed). The database proves itself with a shared
  // secret held in platform_settings, never with a service-role key.
  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const dispatchSecret = req.headers.get('x-push-secret') ?? '';
  const { data: secretRow } = await admin
    .from('platform_settings')
    .select('value')
    .eq('key', 'push_dispatch_secret')
    .maybeSingle();
  const expectedSecret = typeof secretRow?.value === 'string' ? secretRow.value : '';
  const serverDispatch = expectedSecret.length > 0 && dispatchSecret === expectedSecret;

  let caller: { id: string } | null = null;
  if (!serverDispatch) {
    const { data: authData } = await admin.auth.getUser(token);
    caller = authData.user;
    if (!caller) return json({ error: 'Unauthorized' }, 401);
  }

  let body: RequestBody;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid body' }, 400);
  }

  const category: Category = body.category ?? 'message';

  // A public https avatar URL, or null. The client must never receive a
  // storage path it cannot resolve.
  const avatarOf = async (id: string | null): Promise<string | null> => {
    if (!id) return null;
    const { data } = await admin
      .from('profiles')
      .select('avatar_url')
      .eq('id', id)
      .maybeSingle();
    const url = data?.avatar_url ?? null;
    return url && /^https:\/\//i.test(url) ? url : null;
  };


  // The person the notification is *about*. A client may only ever speak for
  // itself; the database names the actor explicitly.
  let actorId: string | null = caller?.id ?? body.actor_id ?? null;

  // Read sync. When a user opens a conversation or marks it read, their other
  // devices clear the badge. This carries no message content by design.
  if (category === 'conversation_read') {
    if (!caller) return json({ error: 'Unauthorized' }, 401);
    const chatId = body.conversation_id ?? body.chatId ?? null;
    if (!chatId) return json({ error: 'conversation_id is required' }, 400);
    const { data: ownTokens } = await admin
      .from('fcm_tokens')
      .select('id, token')
      .eq('user_id', caller.id)
      .is('revoked_at', null);
    if (!ownTokens?.length) return json({ ok: true, delivered: 0 });
    const readConfig = await loadFcmConfig(admin);
    let readDelivered = 0;
    for (const row of ownTokens) {
      const message = buildFcmMessage({
        token: row.token,
        title: '',
        body: '',
        data: { type: 'conversation_read', chatId, recipientId: caller.id },
        channelId: 'mesta_messages',
        priority: 'high',
        ttlSeconds: 3600,
        tag: `read:${chatId}`,
        visibility: 'private',
        sound: 'default',
      });
      const result = await sendFcm(readConfig, message);
      if (result.ok) readDelivered += 1;
      else if (isDeadToken(result.status, result.body)) {
        await admin
          .from('fcm_tokens')
          .update({ revoked_at: new Date().toISOString() })
          .eq('id', row.id);
      }
    }
    return json({ ok: true, delivered: readDelivered });
  }

  // A finished group call only has to stop the phones that are still ringing.
  if (category === 'group_call_end') {
    const endedId = body.call_id ?? body.callId ?? null;
    if (!serverDispatch) return json({ error: 'Unauthorized' }, 401);
    if (!endedId) return json({ error: 'call_id is required' }, 400);
    const { data: gc } = await admin
      .from('group_calls')
      .select('id, conversation_id, status')
      .eq('id', endedId)
      .maybeSingle();
    if (!gc || gc.status === 'active') return json({ ok: true, skipped: 'call-active' });
    const { data: members } = await admin
      .from('conversation_members')
      .select('user_id')
      .eq('conversation_id', gc.conversation_id);
    const ids = (members ?? []).map((m) => m.user_id);
    const config = await loadFcmConfig(admin);
    if (!config || !ids.length) return json({ ok: true, delivered: 0 });
    const { data: tokens } = await admin
      .from('fcm_tokens')
      .select('id, token, user_id')
      .in('user_id', ids)
      .is('revoked_at', null);
    let stopped = 0;
    for (const row of tokens ?? []) {
      const result = await sendFcm(
        config,
        buildFcmMessage({
          token: row.token,
          title: '',
          body: '',
          data: {
            type: 'call_ended',
            callId: gc.id,
            groupCallId: gc.id,
            chatId: gc.conversation_id,
            recipientId: row.user_id,
          },
          channelId: 'mesta_calls',
          priority: 'high',
          ttlSeconds: 60,
          visibility: 'private',
        }),
      );
      if (result.ok) stopped += 1;
    }
    return json({ ok: true, delivered: stopped });
  }

  const { data: keys } = await admin
    .from('platform_settings')
    .select('key, value')
    .in('key', ['vapid_public_key', 'vapid_private_key', 'vapid_subject']);

  const setting = (k: string) => {
    const row = keys?.find((r) => r.key === k);
    return typeof row?.value === 'string' ? row.value : '';
  };

  const publicKey = setting('vapid_public_key');
  const privateKey = setting('vapid_private_key');
  if (!publicKey || !privateKey) return json({ error: 'Push is not configured' }, 503);
  webpush.setVapidDetails(
    setting('vapid_subject') || 'mailto:admin@mestachat.app',
    publicKey,
    privateKey,
  );

  const nameOf = async (id: string | null): Promise<string> => {
    if (!id) return 'Someone';
    const { data } = await admin
      .from('profiles')
      .select('display_name, username')
      .eq('id', id)
      .maybeSingle();
    return data?.display_name || data?.username || 'Someone';
  };

  let callId = body.call_id ?? body.callId ?? null;

  let missedCall = false;
  let recipients: string[] = [];
  let copy: Copy | null = null;
  let eventKey = '';
  let conversationId: string | null = body.conversation_id ?? null;
  let messageId: string | null = null;
  let storyId: string | null = body.story_id ?? null;
  let msgType: string | null = null;
  let dismissTag: string | null = null;
  // Carried into the FCM data payload so the app knows whether to render a
  // group thread and which group call to join or dismiss.
  let isGroupChat = false;
  let groupCallId: string | null = null;
  // The sender's display name, carried out of the per-category branch so the
  // FCM payload can name the sender separately from the notification title
  // (a group title is not a sender name).
  let pushSenderName = '';
  // Group identity travels separately from the sender name so the app can build
  // "Group: Sender: Message" without parsing the title.
  let pushGroupName = '';
  let pushMediaType = 'text';
  // The message text on its own (no sender prefix), and the group's name.
  let messagePreview = '';
  let chatTitle = '';
  // Set for text messages so the transient plaintext is wiped after dispatch.
  let previewMessageId: string | null = null;
  const clearPreview = async () => {
    if (!previewMessageId) return;
    await admin.from('messages').update({ preview_text: null }).eq('id', previewMessageId);
  };

  if (body.message_id) {
    const { data: msg } = await admin
      .from('messages')
      .select('id, conversation_id, sender_id, msg_type, media_meta, preview_text, deleted_for_everyone')
      .eq('id', body.message_id)
      .maybeSingle();
    if (!msg) return json({ error: 'Message not found' }, 404);
    if (msg.deleted_for_everyone) {
      return json({ sent: 0, skipped: 1, failed: 0, reason: 'Message deleted for everyone' });
    }

    // A user may only announce their own message. The database trigger is
    // trusted to announce any message, because it fires on the row itself.
    const senderId = caller?.id ?? msg.sender_id;
    if (msg.sender_id !== senderId) return json({ error: 'Not allowed' }, 403);
    if (msg.msg_type === 'system') return json({ sent: 0, skipped: 0, failed: 0 });

    const { data: conv } = await admin
      .from('conversations')
      .select('id, type, title')
      .eq('id', msg.conversation_id)
      .single();

    const { data: members } = await admin
      .from('conversation_members')
      .select('user_id')
      .eq('conversation_id', msg.conversation_id)
      .neq('user_id', msg.sender_id);

    const senderName = await nameOf(msg.sender_id);
    pushSenderName = senderName;
    const isGroup = conv?.type === 'group';
    const described = describeMessage(String(msg.msg_type), (msg.media_meta ?? null) as MediaMeta | null);

    // Plain Text mode shows the real message. The preview is read into memory
    // here and cleared immediately, so plaintext never lingers in the database.
    // Plain Text preference: the sender's client stores the message text in
    // `preview_text` so the notification can show it. This is a deliberate
    // trade-off — that column holds plaintext on the server, so the
    // notification preview is NOT end-to-end encrypted. Recipients who chose
    // Encrypted Message never see it; their body is replaced further down.
    const plainPreview =
      msg.msg_type === 'text' && typeof msg.preview_text === 'string'
        ? msg.preview_text.trim()
        : '';

    // Secret Chats: a conversation in a user's vault must never produce a push
    // for that user. Filtered here, before any notification is built, so no
    // preview, sound, badge or history entry can be created for them.
    const { data: vaultRows } = await admin
      .from('secret_chats')
      .select('user_id')
      .eq('conversation_id', msg.conversation_id);
    const vaulted = new Set((vaultRows ?? []).map((r) => r.user_id));

    // Deduplicated: a duplicated membership row must never produce a second
    // alert for the same person.
    recipients = [
      ...new Set(
        (members ?? []).map((m) => m.user_id).filter((id) => !vaulted.has(id)),
      ),
    ];

    previewMessageId = msg.preview_text != null ? msg.id : null;
    if (recipients.length === 0) {
      await clearPreview();
      return json({ ok: true, skipped: 'secret-chat' });
    }

    // The database trigger sends no actor, so blocks, contact mutes and the
    // sender's picture would otherwise be lost on that path.
    actorId = msg.sender_id;
    messagePreview = plainPreview || described.phrase;
    chatTitle = isGroup ? conv?.title || 'Group' : '';
    conversationId = conv?.id ?? null;
    isGroupChat = isGroup;
    messageId = msg.id;
    msgType = String(msg.msg_type);
    eventKey = `msg:${msg.id}`;
    pushGroupName = isGroup ? conv?.title?.trim() || 'Group' : '';
    pushMediaType = mediaTypeOf(String(msg.msg_type), (msg.media_meta ?? null) as MediaMeta | null);
    // The body is the content only. The sender name is a separate field, so a
    // group body must not repeat it — the app composes the full line itself.
    const contentPreview =
      plainPreview ||
      mediaPreviewPhrase(String(msg.msg_type), (msg.media_meta ?? null) as MediaMeta | null);
    copy = {
      pref: isGroup ? 'groups' : described.pref,
      title: isGroup ? pushGroupName : senderName,
      body: contentPreview,
      // One tag per message. A shared conversation tag is what made the
      // operating system replace each alert with the next one.
      tag: `msg:${msg.id}`,
      url: `/app/chats/${msg.conversation_id}?m=${msg.id}&reply=1`,
      // Inline reply. No shipping browser implements NotificationEvent.reply for
      // web push, so this action opens the conversation with the composer focused
      // instead of showing a text field. The service worker still handles
      // event.reply for the day a browser ships it.
      actions: [{ action: 'reply', title: 'Reply' }],
    };
  } else if (category === 'call') {
    if (!callId && !conversationId) {
      return json({ error: 'conversation_id or call_id is required' }, 400);
    }
    const { data: callRow } = await admin
      .from('calls')
      .select('id, conversation_id, initiator_id, callee_id, status, call_type')
      .eq(callId ? 'id' : 'conversation_id', callId ?? conversationId)
      .in('status', ['ringing', 'active'])
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!callRow) return json({ error: 'No active call found' }, 404);
    if (caller && callRow.initiator_id !== caller.id) {
      return json({ error: 'Only the caller can notify this call' }, 403);
    }

    if (callRow.callee_id) {
      recipients = [callRow.callee_id];
    } else {
      const { data: members } = await admin
        .from('conversation_members')
        .select('user_id')
        .eq('conversation_id', callRow.conversation_id)
        .neq('user_id', callRow.initiator_id);
      recipients = (members ?? []).map((m) => m.user_id);
    }

    const callerName = await nameOf(callRow.initiator_id);
    const isVideo = callRow.call_type === 'video';
    const isGroupCall = !callRow.callee_id;
    // A call with no callee is a group call, so the chat is a group chat.
    isGroupChat = isGroupCall;
    conversationId = callRow.conversation_id;
    eventKey = `call:${callRow.id}`;

    // A group call has to say who started it and where. Without the group name
    // the notification read "is calling you – Audio Call" with no context.
    let groupTitle = '';
    if (isGroupCall) {
      const { data: groupConv } = await admin
        .from('conversations')
        .select('title')
        .eq('id', callRow.conversation_id)
        .maybeSingle();
      groupTitle = groupConv?.title?.trim() || 'a group';
    }

    copy = {
      pref: isVideo ? 'video_calls' : 'audio_calls',
      title: isGroupCall ? groupTitle : callerName,
      body: isGroupCall
        ? `${callerName} started a ${isVideo ? 'video' : 'audio'} call in ${groupTitle}.`
        : `is calling you – ${isVideo ? 'Video' : 'Audio'} Call`,
      tag: `call:${callRow.id}`,
      url: isGroupCall ? `/app/chats/${callRow.conversation_id}` : '/app/calls',
      actions: [
        { action: 'accept', title: 'Accept' },
        { action: 'reject', title: 'Reject' },
      ],
      requireInteraction: true,
      alwaysSound: true,
    };
  } else if (category === 'group_call') {
    // Group calls live in their own table, not in `calls`. Without this branch
    // the client's notify call fell through to the 1:1 lookup, found nothing and
    // returned 404 — which is why group calls never rang anyone's phone.
    if (!callId) return json({ error: 'call_id is required' }, 400);

    const { data: gc } = await admin
      .from('group_calls')
      .select('id, conversation_id, created_by, call_type, status')
      .eq('id', callId)
      .maybeSingle();
    if (!gc) return json({ error: 'Group call not found' }, 404);
    if (gc.status !== 'active') return json({ ok: true, skipped: 'call-ended' });
    if (caller && gc.created_by !== caller.id) {
      return json({ error: 'Only the caller can notify this call' }, 403);
    }

    const { data: groupMembers } = await admin
      .from('conversation_members')
      .select('user_id')
      .eq('conversation_id', gc.conversation_id)
      .neq('user_id', gc.created_by);

    recipients = (groupMembers ?? []).map((m) => m.user_id);

    const { data: groupConv } = await admin
      .from('conversations')
      .select('title')
      .eq('id', gc.conversation_id)
      .maybeSingle();

    const groupTitle = groupConv?.title?.trim() || 'your group';
    const callerName = await nameOf(gc.created_by);
    const isVideo = gc.call_type === 'video';

    conversationId = gc.conversation_id;
    isGroupChat = true;
    groupCallId = gc.id;
    if (!callId) callId = gc.id;
    eventKey = `groupcall:${gc.id}`;
    copy = {
      pref: isVideo ? 'video_calls' : 'audio_calls',
      title: groupTitle,
      body: `${callerName} started a ${isVideo ? 'video' : 'audio'} call in ${groupTitle}.`,
      tag: `groupcall:${gc.id}`,
      url: `/app/chats/${gc.conversation_id}?call=${gc.id}`,
      actions: [
        { action: 'accept', title: 'Join' },
        { action: 'reject', title: 'Dismiss' },
      ],
      requireInteraction: true,
      alwaysSound: true,
    };
  } else if (category === 'call_end') {
    if (!callId) return json({ error: 'call_id is required' }, 400);
    const { data: callRow } = await admin
      .from('calls')
      .select('id, conversation_id, initiator_id, callee_id, call_type, status')
      .eq('id', callId)
      .maybeSingle();
    if (!callRow) return json({ error: 'Call not found' }, 404);

    // The ringing alert must never outlive the call.
    dismissTag = `call:${callRow.id}`;

    const callerName = await nameOf(callRow.initiator_id);
    const isVideo = callRow.call_type === 'video';
    conversationId = callRow.conversation_id;

    if (callRow.status === 'missed') {
      missedCall = true;
      // Whoever noticed the timeout, the call belongs to the caller. Without
      // this the callee's own cleanup hid their missed-call alert.
      actorId = callRow.initiator_id;
      // A missed call is a real notification for the person who did not answer.
      recipients = callRow.callee_id ? [callRow.callee_id] : [];
      eventKey = `call:${callRow.id}:missed`;
      copy = {
        pref: isVideo ? 'video_calls' : 'audio_calls',
        title: callerName,
        body: `Missed ${isVideo ? 'Video' : 'Audio'} Call from ${callerName}`,
        tag: `call:${callRow.id}:missed`,
        url: '/app/calls',
      };
    } else {
      // ended / declined / cancelled / answered on another device. Every device
      // that was ringing gets a stop signal, except the one that just acted —
      // that device already knows, and buzzing it again is the bug this fixes.
      recipients = [callRow.initiator_id, callRow.callee_id].filter(
        (id): id is string => Boolean(id) && id !== actorId,
      );
      eventKey = `call:${callRow.id}:ended`;
      copy = {
        pref: isVideo ? 'video_calls' : 'audio_calls',
        title: callerName,
        body: 'Call ended',
        tag: `call:${callRow.id}`,
        url: '/app/calls',
      };
    }
  } else if (category === 'movement' || category === 'story_reply' || category === 'story_like') {
    if (!storyId) return json({ error: 'story_id is required' }, 400);
    const { data: story } = await admin
      .from('stories')
      .select('id, user_id')
      .eq('id', storyId)
      .maybeSingle();
    if (!story) return json({ error: 'Movement not found' }, 404);

    const actorName = await nameOf(actorId);

    if (category === 'movement') {
      // A new Movement goes to the author's contacts, never back to the author.
      const { data: mine } = await admin
        .from('conversation_members')
        .select('conversation_id')
        .eq('user_id', story.user_id);
      const convIds = (mine ?? []).map((m) => m.conversation_id);
      if (!convIds.length) return json({ sent: 0, skipped: 0, failed: 0 });
      const { data: peers } = await admin
        .from('conversation_members')
        .select('user_id')
        .in('conversation_id', convIds)
        .neq('user_id', story.user_id);
      recipients = Array.from(new Set((peers ?? []).map((p) => p.user_id)));      actorId = story.user_id;      pushSenderName = actorName;
      eventKey = `story:${story.id}:new`;
      copy = {
        pref: 'movements',
        title: actorName,
        body: 'shared a new Movement. Check it out!',
        tag: `story:${story.id}:new`,
        url: `/app/movements?story=${story.id}`,
      };
    } else {
      // Replies and likes belong to the author of the Movement.
      recipients = [story.user_id];
      const isReply = category === 'story_reply';
      const ref = isReply ? body.answer_id : body.like_id;
      eventKey = `story:${story.id}:${isReply ? 'reply' : 'like'}:${ref ?? Date.now()}`;
      copy = {
        pref: isReply ? 'story_replies' : 'story_likes',
        title: actorName,
        body: isReply ? 'replied to your Movement.' : 'liked your Movement.',
        tag: `story:${story.id}:${isReply ? 'reply' : 'like'}:${ref ?? Date.now()}`,
        url: `/app/movements?story=${story.id}${isReply ? '&reply=1' : ''}`,
      };
    }
  } else if (category === 'invite') {
    if (!conversationId || !body.user_id) {
      return json({ error: 'conversation_id and user_id are required' }, 400);
    }
    const { data: mine } = await admin
      .from('conversation_members')
      .select('role')
      .eq('conversation_id', conversationId)
      .eq('user_id', caller?.id ?? '')
      .maybeSingle();
    const role = String(mine?.role ?? '');
    if (role !== 'owner' && role !== 'admin') return json({ error: 'Not allowed' }, 403);

    const { data: conv } = await admin
      .from('conversations')
      .select('title')
      .eq('id', conversationId)
      .single();
    const senderName = await nameOf(caller?.id ?? null);
    recipients = [body.user_id];
    eventKey = `invite:${conversationId}:${body.user_id}`;
    copy = {
      pref: 'group_invites',
      title: conv?.title || 'Group invitation',
      body: `${senderName} invited you to a group`,
      tag: `invite:${conversationId}:${body.user_id}`,
      url: `/app/chats/${conversationId}/invite`,
    };
  } else if (category === 'ping') {
    if (!conversationId || !body.user_id) {
      return json({ error: 'conversation_id and user_id are required' }, 400);
    }
    const { data: mine } = await admin
      .from('conversation_members')
      .select('user_id')
      .eq('conversation_id', conversationId)
      .eq('user_id', caller?.id ?? '')
      .maybeSingle();
    if (!mine) return json({ error: 'Not allowed' }, 403);

    const { data: target } = await admin
      .from('conversation_members')
      .select('user_id')
      .eq('conversation_id', conversationId)
      .eq('user_id', body.user_id)
      .maybeSingle();
    if (!target) return json({ error: 'Recipient is not in this group' }, 400);

    const { data: active } = await admin
      .from('group_calls')
      .select('id, call_type')
      .eq('conversation_id', conversationId)
      .eq('status', 'active')
      .maybeSingle();
    if (!active) return json({ error: 'No active call in this group' }, 404);

    const senderName = await nameOf(caller?.id ?? null);
    recipients = [body.user_id];
    // One nudge per minute per recipient: a ping is a nudge, not a channel.
    eventKey = `ping:${active.id}:${body.user_id}:${Math.floor(Date.now() / 60000)}`;
    copy = {
      pref: 'groups',
      title: senderName,
      body: 'is waiting for you in the group call',
      tag: `ping:${active.id}:${body.user_id}`,
      url: `/app/chats/${conversationId}`,
    };
  } else if (category === 'test') {
    // A self-addressed probe. It deliberately skips every preference check so
    // the user can confirm the delivery path works before trusting it.
    // The database dispatch path has no caller, so it names the target itself.
    recipients = [caller?.id ?? body.user_id ?? ''];
    eventKey = `test:${Date.now()}`;
    copy = {
      pref: 'messages',
      title: 'Mesta Chat test',
      body: 'Notifications are working on this device.',
      tag: `test:${Date.now()}`,
      url: '/app/notifications',
    };
  } else {
    return json({ error: 'message_id or a supported category is required' }, 400);
  }

  // Secret Chats: a vaulted conversation produces no notification of any kind —
  // message, call, invite, ping — for the user who vaulted it, on every device.
  // This runs after every branch so no dispatch path can bypass it.
  let vaultConversationId = conversationId;
  if (!vaultConversationId && callId) {
    const { data: callRow } = await admin
      .from('calls')
      .select('conversation_id')
      .eq('id', callId)
      .maybeSingle();
    vaultConversationId = callRow?.conversation_id ?? null;
  }
  if (vaultConversationId && recipients.length > 0) {
    const { data: vaulted } = await admin
      .from('secret_chats')
      .select('user_id')
      .eq('conversation_id', vaultConversationId)
      .in('user_id', recipients);
    const hidden = new Set((vaulted ?? []).map((row) => row.user_id));
    if (hidden.size > 0) {
      recipients = recipients.filter((id) => !hidden.has(id));
      if (recipients.length === 0) {
        return json({ ok: true, skipped: 'secret-chat' });
      }
    }
  }

  const now = new Date();
  const actorAvatar = await avatarOf(actorId);
  const summary = { sent: 0, skipped: 0, failed: 0, dismissed: 0 };
  // A `test` probe has no delivery row to record the provider's answer in, so
  // the answer is returned to the caller instead. Never populated for real
  // sends, and it never contains the key.
  let probeError: string | null = null;

  // A dismissal carries no activity of its own — it only clears the tray.
  if (dismissTag) {
    const targets = recipients.length ? recipients : [];
    for (const userId of targets) {
      const { data: subs } = await admin
        .from('push_subscriptions')
        .select('endpoint, p256dh, auth')
        .eq('user_id', userId)
        .is('revoked_at', null);
      for (const sub of subs ?? []) {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            JSON.stringify({ type: 'dismiss', tag: dismissTag }),
          );
          summary.dismissed += 1;
        } catch {
          // A stale subscription is cleaned up by the next real send.
        }
      }
    }
  }

  if (!copy) return json(summary);

  for (const userId of recipients) {
    if (!userId) continue;
    // Never notify someone about their own activity.
    if (actorId && userId === actorId) continue;

    const dedupeKey = `${eventKey}:${userId}`;

    const skip = async (reason: string) => {
      summary.skipped += 1;
      await admin.from('notification_deliveries').insert({
        user_id: userId,
        category: copy.pref,
        dedupe_key: dedupeKey,
        status: 'skipped',
        reason,
      });
    };

    const { data: blocked } = await admin.rpc('is_blocked', { a: userId, b: actorId ?? '' });
    if (blocked) {
      await skip('blocked');
      continue;
    }

    // Per-conversation mute. Messages are still stored and delivered normally —
    // only the notification is suppressed. Calls deliberately ignore the mute so
    // a muted chat can still ring, but they carry muted:"true" so the app can
    // show them silently instead of at full volume.
    let recipientMuted = false;
    if (conversationId) {
      const { data: membership } = await admin
        .from('conversation_members')
        .select('muted_until')
        .eq('conversation_id', conversationId)
        .eq('user_id', userId)
        .maybeSingle();
      if (membership?.muted_until && new Date(membership.muted_until) > now) {
        recipientMuted = true;
        if (MESSAGE_CATEGORIES.has(copy.pref)) {
          await skip('conversation_muted');
          continue;
        }
      }
    }

    const { data: prefsRow } = await admin
      .from('notification_preferences')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    // A `test` send is an explicit, authenticated probe. It must reach the
    // provider even when the target has no preferences row — otherwise the
    // probe can never prove the credential works. Every other category keeps
    // the original gate.
    if (!prefsRow && category !== 'test') {
      await skip('no_preferences');
      continue;
    }
    // Neutral defaults so the probe never dereferences a missing row.
    const prefs = prefsRow ?? {
      dnd_enabled: false,
      dnd_start: null,
      dnd_end: null,
      quiet_hours_enabled: false,
      quiet_hours_start: null,
      quiet_hours_end: null,
      notification_preview: 'plain',
      sound_enabled: true,
      vibration_enabled: true,
      hide_content_on_lock_screen: false,
      alert_sound: 'chime',
    };

    const { data: categoryRow } = await admin
      .from('notification_category_settings')
      .select('enabled, sound_enabled, vibration_enabled, preview_enabled, sound_id')
      .eq('user_id', userId)
      .eq('category', copy.pref)
      .maybeSingle();

    // A missing row means the user never opened the category screen; the
    // defaults are "on", so treat it as enabled rather than silently dropping.
    const categoryEnabled = categoryRow ? categoryRow.enabled : true;
    const categorySound = categoryRow ? categoryRow.sound_enabled : true;
    const categoryVibration = categoryRow ? categoryRow.vibration_enabled : true;
    const categoryPreview = categoryRow ? categoryRow.preview_enabled : true;

    if (category !== 'test') {
      if (!categoryEnabled) {
        await skip('category_disabled');
        continue;
      }

      const { data: contact } = await admin
        .from('contact_notification_settings')
        .select('*')
        .eq('user_id', userId)
        .eq('contact_id', actorId ?? '')
        .maybeSingle();
      if (contact?.muted && (!contact.mute_until || new Date(contact.mute_until) > now)) {
        recipientMuted = true;
        if (MESSAGE_CATEGORIES.has(copy.pref)) {
          await skip('contact_muted');
          continue;
        }
      }
      const nowMinutes = minutesInZone(now, prefs.timezone);
      if (prefs.dnd_enabled && inWindow(nowMinutes, prefs.dnd_start, prefs.dnd_end)) {
        await skip('do_not_disturb');
        continue;
      }
      if (
        prefs?.quiet_hours_enabled &&
        inWindow(nowMinutes, prefs.quiet_hours_start, prefs.quiet_hours_end)
      ) {
        await skip('quiet_hours');
        continue;
      }
    }

    // Claim the event. The unique index on (user_id, dedupe_key) is what stops
    // two devices — or the trigger and the client — from double-notifying.
    // The claim row has a foreign key to profiles. A `test` probe may target an
    // external id that is not an account, so it skips the claim and its
    // bookkeeping entirely — the response counts carry the outcome instead.
    let claim: { id: string } | null = null;
    if (category !== 'test') {
      const { data: claimRow, error: claimError } = await admin
        .from('notification_deliveries')
        .insert({
          user_id: userId,
          category: copy.pref,
          dedupe_key: dedupeKey,
          status: 'queued',
        })
        .select('id')
        .maybeSingle();
      if (claimError || !claimRow) {
        summary.skipped += 1;
        continue;
      }
      claim = claimRow;
    }

      // When Plain Text is chosen, message notifications carry content descriptors
      // or plaintext content for media/voice/location/documents, or 'sent you a message'
      // for encrypted text. Encrypted Message mode enforces 'Encrypted Message Received.'
      const previewMode = (prefs.notification_preview ?? 'plain') as 'plain' | 'encrypted';
      const isCallCategory = copy.pref === 'audio_calls' || copy.pref === 'video_calls';
      const baseTitle = copy.title;
      const baseBody =
        previewMode === 'encrypted'
          ? isCallCategory
            ? copy.body
            : 'Encrypted Message Received.'
          : categoryPreview
            ? copy.body
            : 'sent you a message';

      // App Lock redaction. Calls keep ringing — a locked app cannot answer, but
      // suppressing the ring would hide the call entirely — while every message
      // category loses its sender name, text and media descriptor.
      const redacted = MESSAGE_CATEGORIES.has(copy.pref) && (await appLockEnabled(userId));
      const title = redacted ? LOCKED_TITLE : baseTitle;
      const body = redacted ? LOCKED_BODY : baseBody;

    const eventRowBase = {
      user_id: userId,
      category: copy.pref,
      actor_id: actorId,
      conversation_id: conversationId,
      message_id: messageId,
      story_id: storyId,
      call_id: callId,
      msg_type: msgType,
      title,
      body,
      deep_link: copy.url,
    };
    const eventMetadata = {
      senderName: pushSenderName,
      groupName: pushGroupName,
      isGroup: isGroupChat,
      bodyPreview: copy.body,
      mediaType: pushMediaType,
    };

    // `metadata` is added by migration 20270110000000. If that migration has not
    // been applied yet the insert would fail and the notification would be lost,
    // so fall back to the base row rather than dropping the event.
    let { data: eventRow, error: eventError } = await admin
      .from('notification_events')
      .insert({ ...eventRowBase, metadata: eventMetadata })
      .select('id')
      .maybeSingle();

    if (eventError) {
      ({ data: eventRow } = await admin
        .from('notification_events')
        .insert(eventRowBase)
        .select('id')
        .maybeSingle());
    }

    if (eventRow?.id && claim) {
      await admin
        .from('notification_deliveries')
        .update({ event_id: eventRow.id })
        .eq('id', claim?.id ?? '');
    }

    const { data: subs } = await admin
      .from('push_subscriptions')
      .select('*')
      .eq('user_id', userId)
      .is('revoked_at', null);

    // The APK has no Web Push subscription. A user reachable only through FCM
    // must not be counted as having no device.
    const { data: fcmTokens } = await admin
      .from('fcm_tokens')
      .select('id, token, device_id')
      .eq('user_id', userId)
      .is('revoked_at', null)
      .order('last_seen_at', { ascending: false });

    // One push per phone: a rotated token can leave an older row behind.
    const seenDevices = new Set<string>();
    const deviceTokens = (fcmTokens ?? []).filter((row) => {
      if (!row.device_id) return true;
      if (seenDevices.has(row.device_id)) return false;
      seenDevices.add(row.device_id);
      return true;
    });

    // OneSignal targets the user through `external_id`, so a device that never
    // wrote an `fcm_tokens` row is still reachable. Only treat the recipient as
    // having no device when every transport is empty.
    const osConfig = await loadOneSignalConfig(admin);
    if (!subs?.length && !fcmTokens?.length && !osConfig) {
      if (claim) {
        await admin
          .from('notification_deliveries')
          .update({ status: 'skipped', reason: 'no_subscription' })
          .eq('id', claim?.id ?? '');
      }
      summary.skipped += 1;
      continue;
    }

    const silent = copy.alwaysSound ? !categorySound : !(prefs.sound_enabled && categorySound);

    const payload = JSON.stringify({
      type: 'notify',
      title,
      body,
      tag: copy.tag,
      category: copy.pref,
      url: copy.url,
      conversationId,
      messageId,
      storyId,
      callId,
      eventId: eventRow?.id ?? null,
      silent,
      vibrate: prefs.vibration_enabled && categoryVibration,
      renotify: true,
      // Calls stay on screen until dismissed, while messages can pop heads-up banners.
      requireInteraction: copy.requireInteraction ?? false,
      // 'private' hides the body on the lock screen while keeping the banner.
      visibility: redacted || prefs.hide_content_on_lock_screen ? 'private' : 'public',
      // A redacted notification carries no actions: a quick reply or a labelled
      // button would leak context the body deliberately withholds.
      actions: redacted ? [] : (copy.actions ?? []),
      redacted,
      soundId: categoryRow?.sound_id ?? prefs.alert_sound ?? 'chime',
    });

    let delivered = 0;
    let lastError: string | null = null;

    // One notification per message: the app token is tried first, and Web Push is
    // used only when no app push was accepted (no token, FCM disabled or failing).

    // OneSignal fan-out. Same title, body and redaction decision as Web Push —
    // the privacy rule is applied once, before either transport is touched.
    if (osConfig) {
      const isCall = copy.pref === 'audio_calls' || copy.pref === 'video_calls';
      const pushType =
        category === 'call_end'
          ? 'call_ended'
          : isCall
            ? missedCall
              ? 'missed_call'
              : 'call'
            : 'message';
      const isVideoCall = copy.pref === 'video_calls';
      // Privacy is applied per recipient, once, before either transport.
      const showPreview = !prefs.hide_content_on_lock_screen;
      const showSender = !prefs.hide_content_on_lock_screen;

      // A redacted notification keeps its generic wording; otherwise the real
      // sender name and the real preview travel to the shade.
      const headings = showSender ? title : 'Mesta Chat';
      // A group alert must name the sender: the title is the group, so without
      // the prefix the body alone does not say who spoke. Direct messages
      // already carry the sender in the title, so they stay unprefixed. The
      // `data` payload keeps the bare preview because the Android client
      // composes its own banner from senderName + bodyPreview.
      const contents = showPreview
        ? isGroupChat && pushSenderName
          ? `${pushSenderName}: ${body}`
          : body
        : 'New message';

      let data: Record<string, string>;
      let collapseId: string | undefined;
      let ttlSeconds = 2419200;
      let androidChannelId = 'mesta_chat_messages_v4';

      if (pushType === 'call_ended') {
        // Minimal stop signal. The app only needs to know which call to
        // dismiss, so nothing else is attached. Same collapse id as the ring,
        // so the stop replaces the ringing notification instead of stacking.
        androidChannelId = 'mesta_chat_calls_v5';
        ttlSeconds = 45;
        collapseId = callId ?? undefined;
        data = {
          type: 'call_ended',
          status: 'ended',
          callId: callId ?? '',
          chatId: conversationId ?? '',
          recipientId: userId,
          callerName: title,
          callerAvatar: actorAvatar ?? '',
          avatarUrl: actorAvatar ?? '',
          callType: isVideoCall ? 'video' : 'audio',
          isGroup: isGroupChat ? 'true' : 'false',
          isGroupChat: isGroupChat ? 'true' : 'false',
          deepLink: copy.url,
        };
        if (groupCallId) data.groupCallId = groupCallId;
      } else if (pushType === 'call') {
        androidChannelId = 'mesta_chat_calls_v5';
        ttlSeconds = 45;
        collapseId = callId ?? undefined;
        data = {
          // The app routes on this: a group call joins by conversation, a 1:1
          // call answers the already-ringing context.
          type: isGroupChat ? 'group_call' : 'incoming_call',
          callId: callId ?? '',
          chatId: conversationId ?? '',
          callerName: title,
          callerAvatar: actorAvatar ?? '',
          avatarUrl: actorAvatar ?? '',
          callType: isVideoCall ? 'video' : 'audio',
          title,
          body: isGroupChat
            ? isVideoCall
              ? 'Incoming group video call'
              : 'Incoming group voice call'
            : isVideoCall
              ? 'Incoming video call'
              : 'Incoming voice call',
          callerId: actorId ?? '',
          senderId: actorId ?? '',
          senderName: pushSenderName,
          recipientId: userId,
          isGroup: isGroupChat ? 'true' : 'false',
          isGroupChat: isGroupChat ? 'true' : 'false',
          groupName: pushGroupName,
          muted: recipientMuted ? 'true' : 'false',
          deepLink: copy.url,
        };
        // Only a group call has a group call id. A 1:1 call must not carry the
        // key at all, or the app treats it as a group call.
        if (groupCallId) data.groupCallId = groupCallId;
      } else {
        data = {
          type: 'message',
          chatId: conversationId ?? '',
          title: showSender ? title : 'Mesta Chat',
          body: showPreview ? body : 'New message',
          // The app renders its own banner, so it needs the sender name and a
          // preview string as separate keys rather than parsing the title.
          senderName: showSender ? pushSenderName : 'Mesta Chat',
          groupName: showSender ? pushGroupName : 'Mesta Chat',
          bodyPreview: showPreview ? body : 'New message',
          mediaType: pushMediaType,
          senderId: actorId ?? '',
          recipientId: userId,
          isGroup: isGroupChat ? 'true' : 'false',
          isGroupChat: isGroupChat ? 'true' : 'false',
          secret: 'false',
          senderAvatar: actorAvatar ?? '',
          avatarUrl: actorAvatar ?? '',
          showPreview: showPreview ? 'true' : 'false',
          showSender: showSender ? 'true' : 'false',
          url: copy.url,
          deepLink: copy.url,
          category: copy.pref,
          messageId: messageId ?? '',
          eventId: eventRow?.id ?? '',
          redacted: redacted ? 'true' : 'false',
          silent: silent ? 'true' : 'false',
        };
      }

      const result = await sendOneSignal(osConfig, {
        externalId: userId,
        headings,
        contents,
        data,
        androidChannelId,
        ttlSeconds,
        collapseId,
      });

      if (result.ok) {
        delivered += 1;
      } else {
        lastError = `OneSignal ${result.status}: ${result.body}`;
        if (category === 'test') probeError = lastError;
    }    // FCM fan-out. Same title, body and redaction decision as Web Push — the
    // privacy rule is applied once, before either transport is touched.
    if (delivered === 0 && fcmTokens?.length) {
      const config = await loadFcmConfig(admin);
      if (config) {
        const channelId = channelForCategory(copy.pref);
        const isCall = channelId === 'mesta_calls';
        // Every value must be a string: FCM rejects a data payload containing
        // numbers or booleans, and the app reads these keys verbatim.
        const pushType =
          category === 'call_end'
            ? missedCall
              ? 'missed_call'
              : 'call_ended'
            : isCall
              ? 'call'
              : 'message';
        const isVideoCall = copy.pref === 'video_calls';
        let data: Record<string, string>;

        if (pushType === 'call_ended') {
          // Minimal stop signal. The app only needs to know which call to
          // dismiss, so nothing else is attached.
          data = {
            type: 'call_ended',
            status: 'ended',
            callId: callId ?? '',
            chatId: conversationId ?? '',
            recipientId: userId,
            callerName: title,
            callerAvatar: actorAvatar ?? '',
            callType: isVideoCall ? 'video' : 'audio',
            isGroupChat: isGroupChat ? 'true' : 'false',
          };
          if (groupCallId) {
            data.groupCallId = groupCallId;
            data.isGroup = 'true';
          }
        } else if (pushType === 'missed_call') {
          data = {
            type: 'missed_call',
            callId: callId ?? '',
            chatId: conversationId ?? '',
            title,
            body,
            url: copy.url,
            recipientId: userId,
          };
        } else if (pushType === 'call') {
          data = {
            type: 'call',
            callId: callId ?? '',
            chatId: conversationId ?? '',
            callerName: title,
            callerAvatar: actorAvatar ?? '',
            callType: isVideoCall ? 'video' : 'audio',
            title,
            body: isGroupChat
              ? isVideoCall
                ? 'Incoming group video call'
                : 'Incoming group voice call'
              : isVideoCall
                ? 'Incoming video call'
                : 'Incoming voice call',
            callerId: actorId ?? '',
            senderId: actorId ?? '',
            senderName: pushSenderName,
            recipientId: userId,
            isGroup: isGroupChat ? 'true' : 'false',
            isGroupChat: isGroupChat ? 'true' : 'false',
          };
          // Only a group call has a group call id. A 1:1 call must not carry the
          // key at all, or the app treats it as a group call.
          if (groupCallId) data.groupCallId = groupCallId;
        } else {
          data = {
            type: 'message',
            chatId: conversationId ?? '',
            title,
            body,
            // The app renders its own banner, so it needs the sender name and a
            // preview string as separate keys rather than parsing the title.
            senderName: pushSenderName,
            bodyPreview: body,
            chatTitle: redacted ? '' : chatTitle,
            messagePreview:
              redacted || previewMode === 'encrypted' || !categoryPreview ? body : messagePreview,
            senderId: actorId ?? '',
            recipientId: userId,
            isGroup: isGroupChat ? 'true' : 'false',
            isGroupChat: isGroupChat ? 'true' : 'false',
            secret: 'false',
            senderAvatar: actorAvatar ?? '',
            showPreview: prefs.hide_content_on_lock_screen ? 'false' : 'true',
            showSender: prefs.hide_content_on_lock_screen ? 'false' : 'true',
            url: copy.url,
            category: copy.pref,
            messageId: messageId ?? '',
            eventId: eventRow?.id ?? '',
            redacted: redacted ? 'true' : 'false',
            silent: silent ? 'true' : 'false',
          };
        }

        for (const row of deviceTokens) {
          const message = buildFcmMessage({
            token: row.token,
            title,
            body,
            data,
            channelId,
            priority: 'high',
            // A call that arrives after it stopped ringing is worse than no
            // notification at all, so calls expire quickly.
            ttlSeconds: isCall && pushType !== 'missed_call' ? 30 : 86400,
            tag: copy.tag,
            visibility: redacted || prefs.hide_content_on_lock_screen ? 'private' : 'public',
            sound: isCall ? 'ringtone' : 'default',
          });
          const result = await sendFcm(config, message);
          if (result.ok) {
            delivered += 1;
            await admin
              .from('fcm_tokens')
              .update({ last_seen_at: new Date().toISOString() })
              .eq('id', row.id);
          } else if (isDeadToken(result.status, result.body)) {
            await admin
              .from('fcm_tokens')
              .update({ revoked_at: new Date().toISOString() })
              .eq('id', row.id);
          } else {
            lastError = `FCM ${result.status}: ${result.body}`;
          }
        }
      }
    } else {
      // No app id or no REST key. Say so explicitly rather than reporting a
      // bare `push_failed`, so the delivery row names the real cause.
      lastError = 'fcm_not_configured';
      if (category === 'test') probeError = lastError;
    }

    for (const sub of delivered > 0 ? [] : (subs ?? [])) {
      let attempt = 0;
      while (attempt < 3) {
        attempt += 1;
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            payload,
            {
              // 'high' tells FCM to wake the device immediately instead of
              // batching until the next Doze maintenance window. That batching
              // is why a locked phone only saw the alert after the drawer was
              // pulled down.
              urgency: 'high',
              TTL: 3600,
            },
          );
          delivered += 1;
          lastError = null;
          await admin
            .from('push_subscriptions')
            .update({ last_seen_at: new Date().toISOString() })
            .eq('id', sub.id);
          break;
        } catch (err) {
          const status = (err as { statusCode?: number }).statusCode;
          // A 403 from FCM almost always means the VAPID private key does not
          // match the public key the browser subscribed with. The raw message
          // ("Received unexpected response code") hides that, so name it.
          lastError =
            status === 403
              ? '403: VAPID signature rejected — vapid_private_key does not match the vapid_public_key this subscription was created with.'
              : `${status ?? 'ERR'}: ${err instanceof Error ? err.message : String(err)}`;
          if (status === 404 || status === 410) {
            await admin
              .from('push_subscriptions')
              .update({ revoked_at: new Date().toISOString() })
              .eq('id', sub.id);
            break;
          }
          if ((status === 429 || (status && status >= 500)) && attempt < 3) {
            await sleep(300 * attempt);
            continue;
          }
          break;
        }
      }
    }

    await admin
      .from('notification_deliveries')
      .update({
        status: delivered > 0 ? 'sent' : 'failed',
        reason: delivered > 0 ? null : 'push_failed',
        error: delivered > 0 ? null : lastError,
      })
      .eq('id', claim?.id ?? '');
    if (delivered > 0) summary.sent += 1;
    else summary.failed += 1;
  }

  await clearPreview();
  return json(summary);
    }
});

// Direct FCM (HTTP v1) helpers. Credentials come from fcm_credentials when
// enabled, otherwise from FIREBASE_* function secrets. Values never logged.
type FcmConfig = { projectId: string; clientEmail: string; privateKey: string };
function fcmBase64url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fcmPemToDer(pem: string): Uint8Array {
  const body = pem.replace(/-----BEGIN PRIVATE KEY-----/, '').replace(/-----END PRIVATE KEY-----/, '').replace(/\s+/g, '');
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
async function loadFcmConfig(admin: ReturnType<typeof createClient>): Promise<FcmConfig | null> {
  try {
    const { data: row } = await admin.from('fcm_credentials').select('enabled, project_id, client_email, private_key').eq('id', true).maybeSingle();
    if (row?.enabled === true) {
      const account = parseServiceAccount(JSON.stringify({ project_id: row.project_id, client_email: row.client_email, private_key: row.private_key }));
      if (account) return account;
    }
  } catch { /* fall through to env secrets */ }
  const account = parseServiceAccount(JSON.stringify({ project_id: Deno.env.get('FIREBASE_PROJECT_ID') ?? '', client_email: Deno.env.get('FIREBASE_CLIENT_EMAIL') ?? '', private_key: Deno.env.get('FIREBASE_PRIVATE_KEY') ?? '' }));
  return account;
}
let fcmTokenCache: { value: string; expiresAt: number } | null = null;
async function fcmAccessToken(config: FcmConfig): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (fcmTokenCache && fcmTokenCache.expiresAt > now + 60) return fcmTokenCache.value;
  const header = fcmBase64url(new TextEncoder().encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const claim = fcmBase64url(new TextEncoder().encode(JSON.stringify({ iss: config.clientEmail, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })));
  const unsigned = `${header}.${claim}`;
  const key = await crypto.subtle.importKey('pkcs8', fcmPemToDer(config.privateKey), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  const jwt = `${unsigned}.${fcmBase64url(new Uint8Array(signature))}`;
  const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  const payload = (await response.json()) as { access_token?: string; error_description?: string };
  if (!response.ok || !payload.access_token) throw new Error(payload.error_description ?? `Token exchange failed (${response.status})`);
  fcmTokenCache = { value: payload.access_token, expiresAt: now + 3600 };
  return payload.access_token;
}
async function sendFcm(config: FcmConfig | null, message: unknown): Promise<{ ok: boolean; status: number; body: string }> {
  if (!config) return { ok: false, status: 0, body: 'fcm_not_configured' };
  try {
    const access = await fcmAccessToken(config);
    const response = await fetch(`https://fcm.googleapis.com/v1/projects/${config.projectId}/messages:send`, { method: 'POST', headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' }, body: JSON.stringify(message) });
    const body = response.ok ? '' : (await response.text()).slice(0, 300);
    return { ok: response.ok, status: response.status, body };
  } catch (err) {
    return { ok: false, status: 0, body: err instanceof Error ? err.message : String(err) };
  }
}
