import { useBackCloses } from '@/hooks/useBackCloses';
import { Loader2, Lock } from 'lucide-react';
import { fetchSecretConversationIds } from '@/lib/secretChats';
import { setSecureMode } from '@/lib/mestaSecure';
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { setOpenChat } from '@/lib/androidApp';
import { toast } from 'sonner';
import { ChatHeader } from '@/components/chat/ChatHeader';
import { Checkbox } from '@/components/ui/checkbox';
import {
  FORWARD_MAX_MESSAGES,
  FORWARD_MAX_RECIPIENTS,
  canForward,
  formatReset,
  forwardUsage,
  recordForward,
} from '@/lib/forwardLimit';
import IncomingTransferListener from '@/components/chat/IncomingTransferListener';
import { MessageBubble, type ReceiptState, type ReplyPreview } from '@/components/chat/MessageBubble';
import { useGroupCall } from '@/contexts/GroupCallContext';
import { useOngoingGroupCall } from '@/hooks/useOngoingGroupCall';
import { MessageComposer } from '@/components/chat/MessageComposer';
import { LiveLocationBroadcaster } from '@/components/chat/LiveLocationBroadcaster';
import { OngoingGroupCallBar } from '@/components/chat/OngoingGroupCallBar';
import PinnedMessagesBar from '@/components/chat/PinnedMessagesBar';
import { ShareToMovementsDialog } from '@/components/movements/ShareToMovementsDialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/db/supabase';
import { useGroupPermissions } from '@/hooks/useGroupPermissions';
import {
  evictOldConversations,
  readConversation,
  readMembers,
  readMessages,
  readMeta,
  writeConversation,
  writeMembers,
  writeMessages,
} from '@/lib/chatCache';
import { readChatTheme, themeStyle } from '@/lib/chatTheme';
import { decryptMessage, encryptMessage, getConversationKey, subscribeConversationKey } from '@/lib/e2ee';
import { listPending, onOutboxSent } from '@/lib/outbox';
import { consumeSwitchElapsed, recordChatOpen } from '@/lib/perf';
import { ReactionPulseTracker } from '@/lib/reactionPulse';
import { playIncomingMessage } from '@/lib/sounds';
import { closeMessageNotification } from '@/lib/push';
import { shareItems } from '@/lib/shareItems';
import {
  createTypingChannel,
  sendTyping,
  type TypingEvent,
  type TypingKind,
  typingLabel,
} from '@/lib/typing';
import { cn } from '@/lib/utils';
import {
  acknowledgeDelivery,
  addReaction,
  cancelMessageDeletion,
  deleteMessageForMe,
  executeDueMessageDeletions,
  requestMessageDeletion,
  fetchHiddenMessageIds,
  editMessage,
  fetchConversation,
  fetchConversationMute,
  fetchConversationSummaries,
  fetchMembers,
  fetchMessageById,
  fetchMessages,
  fetchMessagesAround,
  fetchPinnedMessages,
  fetchReactions,
  fetchReceipts,
  readHiddenMessageIds,
  writeHiddenMessageIds,
  fetchTombstonedMessages,
  type MemberRow,
  markConversationRead,
  type PinnedMessage,
  pinMessage,
  removeReaction,
  type SendMessageInput,
  sendMessage,
  unpinMessage,
} from '@/services/api';
import {
  adoptTexts,
  addMissing,
  mergeMessages,
  noteMessage,
  readRoom,
  stableId,
  writeRoom,
} from '@/lib/chatMemory';
import { fetchMessagingPrivacy, type MessagingPrivacy } from '@/services/messagingPrivacy';
import { markEventReadByMessageId } from '@/services/notifications';
import { avatarUrl, downloadEncryptedMedia } from '@/services/storage';
import type {
  Conversation,
  ConversationSummary,
  Message,
  MessageReaction,
  MessageReceipt,
} from '@/types/types';

const PAGE_SIZE = 40;
const NO_REACTIONS: MessageReaction[] = [];
const NO_RECEIPTS: MessageReceipt[] = [];

interface BubbleHandlers {
  onReply: (message: Message) => void;
  onReact: (messageId: string, emoji: string) => void;
  onCopy: (text: string) => void;
  onForward: (message: Message, text: string) => void;
  onShare: (message: Message, text: string) => void;
  onEdit: (message: Message) => void;
  onPin: (message: Message) => void;
  onJumpToReply: (messageId: string) => void;
}

/** Structural view of the public profile columns used for sender names. */
interface ChatProfile {
  display_name?: string | null;
  username?: string | null;
}

function dayKey(iso: string): string {
  const date = new Date(iso);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function dayLabel(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  if (startOfDay === startOfToday) return 'Today';
  if (startOfDay === startOfToday - 24 * 60 * 60 * 1000) return 'Yesterday';
  return date.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
}

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function DateDivider({ iso }: { iso: string }) {
  return (
    <div className="my-5 flex items-center gap-3">
      <span className="h-px flex-1 bg-border" />
      <span className="ed-meta shrink-0">{dayLabel(iso)}</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

export default function ChatRoomPage() {
  const navigate = useNavigate();

  const { conversationId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const targetMessageId = searchParams.get('m');
  const [highlightId, setHighlightId] = useState<string | null>(null);
  // Bumped on every jump so a slow fetch for an abandoned target cannot scroll
  // the list after the user has already moved on.
  const jumpTokenRef = useRef(0);
  const highlightTimerRef = useRef<number | null>(null);
  const [chatTheme, setChatTheme] = useState(() => readChatTheme(conversationId));
  // Its notifications are cleared, and no new ones appear, while it is on screen.
  useEffect(() => {
    setOpenChat(conversationId);
    return () => setOpenChat('');
  }, [conversationId]);

  useEffect(() => {
    const onTheme = (event: Event) => {
      const detail = (event as CustomEvent<{ conversationId: string }>).detail;
      if (detail?.conversationId === conversationId) setChatTheme(readChatTheme(conversationId));
    };
    window.addEventListener('mesta:chat-theme', onTheme);
    return () => window.removeEventListener('mesta:chat-theme', onTheme);
  }, [conversationId]);

  const { user, deviceReady } = useAuth();

  // A chat that was open before is drawn at once, then refreshed.
  const [initial] = useState(() => readRoom(user?.id, conversationId));
  const [conversation, setConversation] = useState<Conversation | null>(
    initial?.conversation ?? null,
  );
  const groupPerms = useGroupPermissions(
    conversationId,
    user?.id,
    conversation?.type === 'group',
  );
  const [members, setMembers] = useState<MemberRow[]>(initial?.members ?? []);
  const [typingUsers, setTypingUsers] = useState<Record<string, TypingEvent>>({});
  const [privacy, setPrivacy] = useState<MessagingPrivacy | null>(null);
  const typingChannelRef = useRef<ReturnType<typeof createTypingChannel> | null>(null);
  const typingTimers = useRef<Record<string, number>>({});
  const lastTypingSent = useRef(0);
  const [messages, setMessages] = useState<Message[]>(initial?.messages ?? []);

  // A notification deep link carries ?m=<messageId>. Scroll to that bubble and
  // flash it so the tap lands on the exact message, not just the conversation.
  useEffect(() => {
    if (!targetMessageId) return;
    void markEventReadByMessageId(targetMessageId);
    const node = document.getElementById(`message-${targetMessageId}`);
    if (!node) return;
    node.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setHighlightId(targetMessageId);
    const timer = window.setTimeout(() => setHighlightId(null), 2600);
    return () => window.clearTimeout(timer);
  }, [targetMessageId, messages.length]);
  const [receipts, setReceipts] = useState<MessageReceipt[]>(initial?.receipts ?? []);
  const [reactions, setReactions] = useState<MessageReaction[]>(initial?.reactions ?? []);
  // messageId:emoji -> counter. Bumped only when a genuinely new reaction event
  // arrives, so the pill can remount and replay its animation.
  const [reactionPulse, setReactionPulse] = useState<Record<string, number>>({});
  // Tells a new reaction event from a replay. See src/lib/reactionPulse.ts.
  const reactionTrackerRef = useRef(new ReactionPulseTracker());
  const [texts, setTexts] = useState<Record<string, string>>(initial?.texts ?? {});
  const [missingKeys, setMissingKeys] = useState<Record<string, boolean>>({});
  const [keyAvailable, setKeyAvailable] = useState(true);
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(initial?.hasMore ?? false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [replyTo, setReplyTo] = useState<ReplyPreview | null>(null);
  const [forwarding, setForwarding] = useState<{ message: Message; text: string } | null>(null);
  const [pins, setPins] = useState<PinnedMessage[]>([]);
  const [mutedUntil, setMutedUntil] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    void fetchPinnedMessages(conversationId).then((rows) => {
      if (active) setPins(rows);
    });
    void fetchConversationMute(conversationId, user.id).then((until) => {
      if (active) setMutedUntil(until);
    });
    return () => {
      active = false;
    };
  }, [conversationId, user?.id]);

  // Mute is shared state: the app can mute a chat while the website is open, and
  // the website can mute while the app is closed. Re-reading on focus and on the
  // realtime row change keeps both surfaces showing the same value.
  useEffect(() => {
    if (!user?.id) return;
    let active = true;

    const refresh = () => {
      void fetchConversationMute(conversationId, user.id).then((until) => {
        if (active) setMutedUntil(until);
      });
    };

    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);

    const channel = supabase
      .channel(`mute:${conversationId}:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'conversation_members',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const row = payload.new as { user_id?: string; muted_until?: string | null };
          if (row?.user_id === user.id) setMutedUntil(row.muted_until ?? null);
        },
      )
      .subscribe();

    return () => {
      active = false;
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
      void supabase.removeChannel(channel);
    };
  }, [conversationId, user?.id]);

  const [forwardTargets, setForwardTargets] = useState<ConversationSummary[]>([]);
  const [shareTarget, setShareTarget] = useState<{ message: Message; body: string } | null>(null);
  const [forwardLoading, setForwardLoading] = useState(false);
  const [forwardSendingId, setForwardSendingId] = useState<string | null>(null);
  // Multi-select forwarding. Selection is capped at FORWARD_MAX_MESSAGES and the
  // recipient picker at FORWARD_MAX_RECIPIENTS; both limits are enforced here
  // rather than only in the UI so a stale render cannot exceed them.
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [multiOpen, setMultiOpen] = useState(false);
  const [multiTargets, setMultiTargets] = useState<string[]>([]);
  const [multiSending, setMultiSending] = useState(false);
  const [deleting, setDeleting] = useState<Message | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const mountedRef = useRef(true);
  // Incremented on every load. Any async continuation whose token no longer
  // matches belongs to a conversation the user has already left.
  const loadTokenRef = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const pinFrameRef = useRef<number | null>(null);
  const [showNewMessages, setShowNewMessages] = useState(false);
  const atBottomRef = useRef(true);
  const messagesRef = useRef<Message[]>(initial?.messages ?? []);
  /** How many messages the last scroll decision saw; 0 right after opening. */
  const shownCountRef = useRef(0);
  /** Incoming ids already played and acknowledged. Each arrives twice. */
  const announcedRef = useRef(new Set<string>());

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    };
  }, []);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // React Router reuses this component instance when only the :conversationId
  // param changes, so state from the previous chat survives the switch. Clear it
  // synchronously — otherwise the old conversation's messages render under the
  // new conversation's header for a frame.
  useEffect(() => {
    const room = readRoom(user?.id, conversationId);
    setMessages(room?.messages ?? []);
    setTexts(room?.texts ?? {});
    setMissingKeys({});
    setReceipts(room?.receipts ?? []);
    setReactions(room?.reactions ?? []);
    setReactionPulse({});
    reactionTrackerRef.current.reset();
    if (room) reactionTrackerRef.current.seed(room.reactions);
    setConversation(room?.conversation ?? null);
    setMembers(room?.members ?? []);
    setHasMore(room?.hasMore ?? false);
    setError(null);
    setLoading(!room);
    atBottomRef.current = true;
    shownCountRef.current = 0;
    announcedRef.current.clear();
  }, [conversationId, user?.id]);

  // Remember what is on screen for the next time this chat is opened.
  useEffect(() => {
    if (!user?.id || loading || conversation?.id !== conversationId) return;
    if (messages.length && messages[0].conversation_id !== conversationId) return;
    writeRoom(user.id, conversationId, {
      messages, texts, conversation, members, receipts, reactions, hasMore,
    });
  }, [user?.id, conversationId, loading, conversation, messages, texts, members, receipts, reactions, hasMore]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const decryptRows = useCallback(
    async (rows: Message[]) => {
      if (!rows.length) return;
      const results = await Promise.allSettled(
        rows.map(async (row) => {
          // Optimistic rows already carry their plaintext, so there is nothing to decrypt.
          const pending = (row as Message & { optimistic_plaintext?: string }).optimistic_plaintext;
          if (typeof pending === 'string') return { id: row.id, text: pending };
          return {
            id: row.id,
            text: await decryptMessage(conversationId, row.ciphertext, row.iv),
          };
        }),
      );
      if (!mountedRef.current) return;

      const nextTexts: Record<string, string> = {};
      const nextMissing: Record<string, boolean> = {};
      results.forEach((result, index) => {
        const id = rows[index].id;
        if (result.status === 'fulfilled') nextTexts[id] = result.value.text;
        else nextMissing[id] = true;
      });

      setTexts((prev) => ({ ...prev, ...nextTexts }));
      setMissingKeys((prev) => {
        const next = { ...prev };
        Object.keys(nextTexts).forEach((id) => delete next[id]);
        return { ...next, ...nextMissing };
      });
    },
    [conversationId],
  );

  /** Marks a reaction as new and bumps its pill. No-op for a replay. */
  const pulseReaction = useCallback((messageId: string, userId: string, emoji: string) => {
    if (reactionTrackerRef.current.add(messageId, userId, emoji)) {
      setReactionPulse(reactionTrackerRef.current.snapshot());
    }
  }, []);

  /** Frees the identity so a later re-add counts as new again. */
  const forgetReaction = useCallback((messageId: string, userId: string, emoji: string) => {
    reactionTrackerRef.current.remove(messageId, userId, emoji);
  }, []);

  /** Seeds from a full load without animating anything already on screen. */
  const seedReactions = useCallback((rows: MessageReaction[]) => {
    reactionTrackerRef.current.seed(rows);
  }, []);

  const refreshReactions = useCallback(async () => {
    try {
      const rows = await fetchReactions(conversationId);
      if (mountedRef.current) setReactions(rows);
    } catch {
      /* a transient realtime refresh failure is not worth interrupting the conversation */
    }
  }, [conversationId]);

  const refreshReceipts = useCallback(async () => {
    try {
      const rows = await fetchReceipts(conversationId);
      if (mountedRef.current) setReceipts(rows);
    } catch {
      /* receipts refresh again on the next realtime event */
    }
  }, [conversationId]);

  const refreshMembers = useCallback(async () => {
    try {
      const rows = await fetchMembers(conversationId);
      if (mountedRef.current) setMembers(rows);
    } catch {
      /* the member list refreshes on the next open */
    }
  }, [conversationId]);

  // Someone added or removed on another device must appear here without a
  // reopen. `conversation_members` is already in the realtime publication, so
  // this only needs a subscription.
  useEffect(() => {
    const channel = supabase
      .channel(`members:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'conversation_members',
          filter: `conversation_id=eq.${conversationId}`,
        },
        () => void refreshMembers(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [conversationId, refreshMembers]);

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const applyAndBroadcastReceipts = useCallback((newReceipts: MessageReceipt[]) => {
    if (!newReceipts.length) return;
    setReceipts((prev) => {
      let changed = false;
      const next = [...prev];
      for (const row of newReceipts) {
        const idx = next.findIndex(
          (r) => r.message_id === row.message_id && r.user_id === row.user_id,
        );
        if (idx >= 0) {
          next[idx] = { ...next[idx], ...row };
          changed = true;
        } else {
          next.push(row);
          changed = true;
        }
      }
      return changed ? next : prev;
    });

    for (const row of newReceipts) {
      void channelRef.current?.send({
        type: 'broadcast',
        event: 'receipt',
        payload: { row },
      });
    }
  }, []);

  const handleAcknowledgeDelivery = useCallback(async (convId: string) => {
    try {
      const rows = await acknowledgeDelivery(convId);
      applyAndBroadcastReceipts(rows);
    } catch {
      /* non-fatal */
    }
  }, [applyAndBroadcastReceipts]);

  const handleMarkConversationRead = useCallback(async (convId: string) => {
    try {
      const rows = await markConversationRead(convId);
      applyAndBroadcastReceipts(rows);
    } catch {
      /* non-fatal */
    }
  }, [applyAndBroadcastReceipts]);

  const load = useCallback(async () => {
    if (!conversationId) return;
    const accountId = user?.id;
    if (!accountId) return;

    // Every async continuation below checks this token. Switching chats
    // increments it, so a slow response for the previous conversation can never
    // paint into the current one.
    const token = ++loadTokenRef.current;
    const isCurrent = () => mountedRef.current && loadTokenRef.current === token;

    const startedAt = performance.now();
    // Measured from the tap on the conversation row, not from when this effect
    // happened to run — that is the number the user actually feels.
    const tapElapsed = consumeSwitchElapsed();
    let requests = 0;
    let source: 'cache' | 'network' | 'empty' = 'empty';

    setError(null);

    /* ---------------------------------------------------------- phase A: cache */

    // Read the cache first and paint from it. This is a local IndexedDB read —
    // no network, no waiting on the server. On a warm cache the conversation is
    // on screen before the first request is even issued.
    const hidden = readHiddenMessageIds(conversationId);
    hiddenIdsRef.current = hidden;
    const hiddenPromise = fetchHiddenMessageIds(conversationId);
    // Returning to a chat that is already on screen must not redraw it.
    const onScreen = messagesRef.current.some((m) => m.conversation_id === conversationId);
    const [cachedMessages, cachedConversation, cachedMembers, cachedMeta] = await Promise.all([
      readMessages(accountId, conversationId, 60),
      readConversation<Conversation>(accountId, conversationId),
      readMembers<MemberRow[]>(accountId, conversationId),
      readMeta(accountId, conversationId),
    ]);
    if (!isCurrent()) return;

    // The chat itself comes first: messages without it cannot be shown.
    if (cachedConversation) setConversation((prev) => prev ?? cachedConversation);
    if (cachedMembers?.length) setMembers((prev) => (prev.length ? prev : cachedMembers));

    if (cachedMessages.length && onScreen) {
      source = 'cache';
      setMessages((prev) => addMissing(prev, cachedMessages.filter((m: Message) => !hidden.has(m.id))));
      void decryptRows(cachedMessages);
    } else if (cachedMessages.length) {
      source = 'cache';
      const paintedAt = tapElapsed || performance.now() - startedAt;
      setMessages(cachedMessages.filter((m: Message) => !hidden.has(m.id)));
      setHasMore(cachedMeta?.has_more ?? false);
      setLoading(false);
      // Decryption runs off the cached ciphertext with the in-memory key, so it
      // does not block the paint that just happened. The sample is recorded once
      // it finishes so `decryptMs` is a real measurement, not a placeholder.
      const decryptStarted = performance.now();
      void decryptRows(cachedMessages).then(() => {
        if (!isCurrent()) return;
        recordChatOpen({
          conversationId,
          source: 'cache',
          openMs: +paintedAt.toFixed(1),
          decryptMs: +(paintedAt + (performance.now() - decryptStarted)).toFixed(1),
          latestVisibleMs: +paintedAt.toFixed(1),
          requests: 0,
          channelReused: channelRef.current !== null,
        });
      });
    }
    // Messages still waiting for the network stay visible after a restart.
    const waiting = (await listPending().catch(() => [])).filter(
      (item) =>
        item.conversation_id === conversationId &&
        (!item.account_id || item.account_id === accountId),
    );
    if (!isCurrent()) return;
    if (waiting.length) {
      const rows = waiting.map(
        (item) =>
          ({
            ...item,
            id: item.temp_id,
            sender_id: accountId,
            expires_at: null,
            deleted_for_everyone: false,
            edited_at: null,
          }) as unknown as Message,
      );
      setMessages((prev) => [
        ...prev,
        ...rows.filter((row) => !prev.some((item) => stableId(item.id) === stableId(row.id))),
      ]);
      void decryptRows(rows);
    }

    /* ------------------------------------------------------ phase B: revalidate */

    // Only ask the server for what the cache cannot answer. A warm cache with
    // nothing new costs one tiny delta query instead of eight full ones.
    const since = cachedMessages.length ? (cachedMeta?.newest_at ?? null) : null;
    const needsMembers = !cachedMembers?.length;

    try {
      // Receipts and reactions are issued in the same batch as the messages so
      // they never add a round trip. On a warm open the message ids are already
      // known, so the duplicate id lookup is skipped; on a cold open they
      // resolve their own ids in parallel rather than waiting for ours.
      const knownIds = cachedMessages.length ? cachedMessages.map((m) => m.id) : undefined;

      const deltaPromise = fetchMessages(conversationId, since ? { since } : {});
      // When opening from a warm cache, also reconcile tombstoned messages among cached IDs
      // so any deletions that occurred while offline or on another screen are applied immediately.
      const tombstonesPromise = knownIds && knownIds.length > 0
        ? fetchTombstonedMessages(conversationId, knownIds)
        : Promise.resolve([]);
      const receiptsPromise = fetchReceipts(conversationId, knownIds);
      const reactionsPromise = fetchReactions(conversationId, knownIds);
      requests += knownIds ? 4 : 5;

      // Always revalidate the conversation row. It carries mutable settings —
      // the disappearing timer, title and avatar — that the cache cannot be
      // trusted for. Skipping this fetch whenever a cache entry existed is what
      // made a saved timer revert to OFF on the next open.
      const conversationPromise = fetchConversation(conversationId).then((row) => {
        requests += 1;
        return row;
      });

      const membersPromise = needsMembers
        ? fetchMembers(conversationId).then((rows) => {
            requests += 2;
            return rows;
          })
        : Promise.resolve(null);

      const [delta, tombstones, receiptRows, reactionRows, conv, memberRows, hiddenNow] = await Promise.all([
        deltaPromise,
        tombstonesPromise,
        receiptsPromise,
        reactionsPromise,
        conversationPromise,
        membersPromise,
        hiddenPromise,
      ]);
      if (!isCurrent()) return;
      hiddenIdsRef.current = hiddenNow;
      // A bubble whose sending ended while this chat was closed has no owner.
      const queued = new Set(waiting.map((item) => item.temp_id));
      setMessages((prev) =>
        prev.filter(
          (m) =>
            !m.id.startsWith('temp-') ||
            queued.has(m.id) ||
            Date.now() - Date.parse(m.created_at) < 60_000,
        ),
      );

      // Immediately reconcile any tombstoned messages in state and write to IndexedDB cache
      if (tombstones.length > 0) {
        const tombstoneMap = new Map(tombstones.map((t) => [t.id, t]));
        setMessages((prev) =>
          prev.map((msg) => {
            const tomb = tombstoneMap.get(msg.id);
            return tomb ? { ...msg, ...tomb } : msg;
          })
        );
        void writeMessages(accountId, conversationId, tombstones);
        tombstones.forEach((t) => closeMessageNotification(t.id));
      }

      setReceipts(receiptRows);
      setReactions(reactionRows);
      seedReactions(reactionRows);

      if (conv) {
        setConversation(conv);
        void writeConversation(accountId, conversationId, conv);
      } else if (!cachedConversation) {
        // A deep link to a chat that does not exist, or one this account is not
        // a member of. RLS returns nothing rather than an error, so treat an
        // empty result as "not available" and fall back to the chat list.
        toast.error('This chat is not available.');
        navigate('/app/chats', { replace: true });
        return;
      }
      if (memberRows) {
        setMembers(memberRows);
        void writeMembers(accountId, conversationId, memberRows);
      }

      // Merge the delta into whatever is already on screen. Rows are keyed by
      // id so a message that arrived over realtime while the request was in
      // flight is not duplicated.
      const hasMore = delta.length >= PAGE_SIZE;
      let decryptDone: Promise<void> = Promise.resolve();
      if (delta.length) {
        const incoming = [...delta].reverse().filter((m: Message) => !hiddenIdsRef.current.has(m.id));
        setMessages((prev) => {
          // Exclude any messages that are currently hidden
          return mergeMessages(
            prev.filter((m) => !hiddenIdsRef.current.has(m.id)),
            incoming,
          );
        });
        setTexts((prev) => adoptTexts(prev, incoming));
        decryptDone = decryptRows(incoming);
        void writeMessages(accountId, conversationId, incoming, { hasMore });
      } else if (!cachedMessages.length) {
        // Genuinely empty conversation — nothing cached and nothing on the server.
        setMessages([]);
      } else {
        setMessages((prev) => prev.filter((m) => !hiddenIdsRef.current.has(m.id)));
      }

      // Only the cold path owns `hasMore`; a warm cache already knows whether
      // older pages exist and a delta query says nothing about that.
      if (!cachedMessages.length) setHasMore(hasMore);

      if (!cachedMessages.length) {
        source = delta.length ? 'network' : 'empty';
        const paintedAt = tapElapsed || performance.now() - startedAt;
        setLoading(false);
        const decryptStarted = performance.now();
        void decryptDone.then(() => {
          if (!isCurrent()) return;
          recordChatOpen({
            conversationId,
            source,
            openMs: +paintedAt.toFixed(1),
            decryptMs: +(paintedAt + (performance.now() - decryptStarted)).toFixed(1),
            latestVisibleMs: +paintedAt.toFixed(1),
            requests,
            channelReused: channelRef.current !== null,
          });
        });
      }

      void getConversationKey(conversationId)
        .then((key) => {
          if (!isCurrent()) return;
          setKeyAvailable(Boolean(key));
          if (key && cachedMessages.length) void decryptRows(cachedMessages);
        })
        .catch(() => undefined);

      void handleAcknowledgeDelivery(conversationId);
      void handleMarkConversationRead(conversationId);
      void evictOldConversations(accountId);
    } catch (err) {
      if (!isCurrent()) return;
      // A failed revalidation must not blank a conversation that is already
      // readable from cache. Only surface the error when there is nothing to show.
      if (!cachedMessages.length && !messagesRef.current.length) {
        setError(err instanceof Error ? err.message : 'This conversation could not be loaded.');
        setLoading(false);
      }
    }
  }, [
    conversationId,
    user?.id,
    decryptRows,
    handleAcknowledgeDelivery,
    handleMarkConversationRead,
  ]);

  // Held in a ref so the realtime effect can resync after a reconnect without
  // taking `load` as a dependency and tearing the channel down on every render.
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    if (!deviceReady) return;
    void load();
  }, [deviceReady, load]);

  /** One new message from the other side or from another device. */
  const receiveRow = useCallback(
    (row: Message) => {
      if (hiddenIdsRef.current.has(row.id)) return;
      setMessages((prev) => mergeMessages(prev, [row]));
      setTexts((prev) => adoptTexts(prev, [row]));
      // It arrives by broadcast and from the database. Once is enough.
      if (announcedRef.current.has(row.id)) return;
      announcedRef.current.add(row.id);
      void decryptRows([row]);
      if (user?.id) {
        void writeMessages(user.id, conversationId, [row]);
        noteMessage(user.id, row);
      }
      if (row.sender_id === user?.id) return;
      playIncomingMessage();
      void handleAcknowledgeDelivery(conversationId);
      if (document.visibilityState === 'visible') void handleMarkConversationRead(conversationId);
    },
    [conversationId, user?.id, decryptRows, handleAcknowledgeDelivery, handleMarkConversationRead],
  );

  const refreshKey = useCallback(async () => {
    const key = await getConversationKey(conversationId).catch(() => null);
    if (!mountedRef.current) return;
    setKeyAvailable(Boolean(key));
    if (key) void decryptRows(messagesRef.current);
  }, [conversationId, decryptRows]);

  // A device that joined a group after the key was created has no wrapped-key
  // row until another member's device wraps it. Watch for that row and retry
  // decryption instead of leaving the messages stuck on "waiting for the key".
  useEffect(() => {
    if (!conversationId || !deviceReady) return;
    const unsubscribe = subscribeConversationKey(conversationId, () => {
      void refreshKey();
    });
    return unsubscribe;
  }, [conversationId, deviceReady, refreshKey]);

  useEffect(() => {
    if (!conversationId || !user?.id) return;
    let reactionTimer: number | null = null;
    let receiptTimer: number | null = null;
    let subscribedOnce = false;

    const channel = supabase
      .channel(`chat:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => receiveRow(payload.new as Message),
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const row = payload.new as Message;
          // An edit rewrites the ciphertext in place. Swap the row and decrypt
          // again so every connected device shows the new text without a
          // refresh, and the id and position never move.
          if (!row.deleted_for_everyone && hiddenIdsRef.current.has(row.id)) return;
          setMessages((prev) => prev.map((item) => (item.id === row.id ? row : item)));
          // Persist the new row, including a tombstone. Without this the cached
          // copy keeps its media_path and the video reappears after a refresh
          // or a reconnect, even though the server row is already wiped.
          if (user?.id) void writeMessages(user.id, conversationId, [row]);
          if (row.deleted_for_everyone) {
            hiddenIdsRef.current.delete(row.id);
            closeMessageNotification(row.id);
          } else {
            void decryptRows([row]);
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const removed = payload.old as Partial<Message>;
          if (!removed.id) return;
          setMessages((prev) => prev.filter((item) => item.id !== removed.id));
        },
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'message_deletions' },
        (payload) => {
          // "Delete for me" on another device of the same account. RLS scopes
          // the stream to this user's own rows, so this never leaks another
          // participant's hidden set.
          const row = payload.new as { message_id?: string };
          if (!row.message_id) return;
          hiddenIdsRef.current.add(row.message_id);
          setMessages((prev) => prev.filter((item) => item.id !== row.message_id));
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'message_reactions' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as MessageReaction;
            pulseReaction(row.message_id, row.user_id, row.emoji);
            setReactions((prev) =>
              prev.some(
                (r) =>
                  r.message_id === row.message_id &&
                  r.user_id === row.user_id &&
                  r.emoji === row.emoji,
              )
                ? prev
                : [...prev, row],
            );
          } else if (payload.eventType === 'DELETE') {
            const row = payload.old as Partial<MessageReaction>;
            if (row.message_id && row.user_id && row.emoji) {
              forgetReaction(row.message_id, row.user_id, row.emoji);
              setReactions((prev) =>
                prev.filter(
                  (r) =>
                    !(
                      r.message_id === row.message_id &&
                      r.user_id === row.user_id &&
                      r.emoji === row.emoji
                    ),
                ),
              );
            }
          }
          if (reactionTimer) window.clearTimeout(reactionTimer);
          reactionTimer = window.setTimeout(() => {
            void refreshReactions();
          }, 300);
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'message_receipts' },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const row = payload.new as MessageReceipt;
            setReceipts((prev) => {
              const existingIdx = prev.findIndex(
                (r) => r.message_id === row.message_id && r.user_id === row.user_id,
              );
              if (existingIdx >= 0) {
                const next = [...prev];
                next[existingIdx] = { ...next[existingIdx], ...row };
                return next;
              }
              return [...prev, row];
            });
          }
          if (receiptTimer) window.clearTimeout(receiptTimer);
          receiptTimer = window.setTimeout(() => {
            void refreshReceipts();
          }, 300);
        },
      )
      .on('broadcast', { event: 'reaction' }, ({ payload }) => {
        const data = payload as { type?: 'add' | 'remove'; row?: MessageReaction } | null;
        if (!data?.row) return;
        const row = data.row;
        if (data.type === 'add') {
          pulseReaction(row.message_id, row.user_id, row.emoji);
          setReactions((prev) =>
            prev.some(
              (r) =>
                r.message_id === row.message_id &&
                r.user_id === row.user_id &&
                r.emoji === row.emoji,
            )
              ? prev
              : [...prev, row],
          );
        } else if (data.type === 'remove') {
          forgetReaction(row.message_id, row.user_id, row.emoji);
          setReactions((prev) =>
            prev.filter(
              (r) =>
                !(
                  r.message_id === row.message_id &&
                  r.user_id === row.user_id &&
                  r.emoji === row.emoji
                ),
            ),
          );
        }
      })
      .on('broadcast', { event: 'receipt' }, ({ payload }) => {
        const data = payload as { row?: MessageReceipt } | null;
        if (!data?.row) return;
        const row = data.row;
        setReceipts((prev) => {
          const idx = prev.findIndex(
            (r) => r.message_id === row.message_id && r.user_id === row.user_id,
          );
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = { ...next[idx], ...row };
            return next;
          }
          return [...prev, row];
        });
      })
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'conversation_keys',
          filter: `conversation_id=eq.${conversationId}`,
        },
        () => {
          void refreshKey();
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'conversations',
          filter: `id=eq.${conversationId}`,
        },
        (payload) => {
          const next = payload.new as Conversation;
          setConversation(next);
          // Keep the cache in step, otherwise the next open restores the
          // pre-change row and the setting appears to revert.
          void writeConversation(user.id, conversationId, next);
        },
      )
      .on('broadcast', { event: 'message' }, ({ payload }) => {
        const row = (payload as { row?: Message } | null)?.row;
        if (row?.id) receiveRow(row);
      })
      .on('broadcast', { event: 'message_deleted' }, ({ payload }) => {
        const messageId = (payload as { messageId?: string } | null)?.messageId;
        if (!messageId) return;
        void (async () => {
          const { data } = await supabase
            .from('messages')
            .select('*')
            .eq('id', messageId)
            .maybeSingle();
          if (!data?.deleted_for_everyone) return;
          const tombstone = data as Message;
          setMessages((prev) =>
            prev.map((item) => (item.id === tombstone.id ? { ...item, ...tombstone } : item)),
          );
          if (user?.id) void writeMessages(user.id, conversationId, [tombstone]);
          closeMessageNotification(tombstone.id);
        })();
      })
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'conversation_members',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          // Keeps the mute state in step across the user's linked devices.
          const row = payload.new as { user_id?: string; muted_until?: string | null };
          if (row.user_id !== user.id) return;
          setMutedUntil(row.muted_until ?? null);
        },
      )
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') return;
        void refreshReceipts();
        void refreshReactions();
        // A reconnect can miss inserts that landed while the socket was down,
        // so the first subscribe only primes state and later ones resync.
        if (subscribedOnce) void loadRef.current();
        subscribedOnce = true;
      });

    channelRef.current = channel;

    return () => {
      if (reactionTimer) window.clearTimeout(reactionTimer);
      if (receiptTimer) window.clearTimeout(receiptTimer);
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [conversationId, user?.id, decryptRows, receiveRow, refreshKey, refreshReactions, refreshReceipts, pulseReaction, forgetReaction]);

  useEffect(() => {
    if (!conversationId) return;
    const markReadAndResync = () => {
      if (document.visibilityState !== 'visible') return;
      void handleMarkConversationRead(conversationId);
      void handleAcknowledgeDelivery(conversationId);
      // Revalidate when user returns to app/tab so any deletions or updates
      // that happened while backgrounded are caught.
      void loadRef.current();
    };
    window.addEventListener('focus', markReadAndResync);
    document.addEventListener('visibilitychange', markReadAndResync);
    return () => {
      window.removeEventListener('focus', markReadAndResync);
      document.removeEventListener('visibilitychange', markReadAndResync);
    };
  }, [conversationId, handleAcknowledgeDelivery, handleMarkConversationRead]);

  const isAutoScrollingRef = useRef(false);
  const userInteractingRef = useRef(false);
  const scrollTimeoutRef = useRef<number | null>(null);

  const pinToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    const el = listRef.current;
    if (!el) return;
    atBottomRef.current = true;
    setShowNewMessages(false);
    if (behavior === 'smooth') {
      isAutoScrollingRef.current = true;
      if (scrollTimeoutRef.current !== null) {
        window.clearTimeout(scrollTimeoutRef.current);
      }
      // Safety timeout to clear isAutoScrollingRef in case scroll ends without reaching < 120 (e.g. interruption)
      scrollTimeoutRef.current = window.setTimeout(() => {
        isAutoScrollingRef.current = false;
        scrollTimeoutRef.current = null;
      }, 1000);

      if (typeof el.scrollTo === 'function') {
        el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      } else {
        el.scrollTop = el.scrollHeight;
      }
    } else {
      isAutoScrollingRef.current = false;
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  const ready = !loading && Boolean(conversation);
  useLayoutEffect(() => {
    if (ready) pinToBottom();
  }, [ready, conversationId, pinToBottom]);

  // A new message only changes `messages.length`. Media inside an existing
  // bubble changes the scroll height without changing the count, so the
  // viewport used to stay parked above the newest message. Re-pin whenever the
  // content actually grows, but only while the reader is following the chat.
  useEffect(() => {
    if (!ready) return;
    const added = messages.length - shownCountRef.current;
    const opening = shownCountRef.current === 0;
    shownCountRef.current = messages.length;
    if (atBottomRef.current) {
      // Opening a chat lands on the newest message without scrolling there.
      pinToBottom(opening || added !== 1 ? 'auto' : 'smooth');
    } else if (added > 0) {
      setShowNewMessages(true);
    }
  }, [messages.length, ready, pinToBottom]);

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const observer = new ResizeObserver(() => {
      if (!atBottomRef.current) return;
      if (pinFrameRef.current !== null) return;
      pinFrameRef.current = window.requestAnimationFrame(() => {
        pinFrameRef.current = null;
        const el = listRef.current;
        if (!el || !atBottomRef.current) return;
        if (isAutoScrollingRef.current) {
          // A smooth scroll is already targeting or following bottom;
          // re-issue smooth or instant scroll to the new bottom
          if (typeof el.scrollTo === 'function') {
            el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
          } else {
            el.scrollTop = el.scrollHeight;
          }
        } else {
          el.scrollTop = el.scrollHeight;
        }
      });
    });
    observer.observe(content);
    return () => {
      observer.disconnect();
      if (pinFrameRef.current !== null) window.cancelAnimationFrame(pinFrameRef.current);
      pinFrameRef.current = null;
      if (scrollTimeoutRef.current !== null) window.clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = null;
    };
  }, [ready]);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120;

    // If user is actively touching or wheeling, respect user intent immediately
    if (userInteractingRef.current) {
      isAutoScrollingRef.current = false;
      atBottomRef.current = near;
      if (near) setShowNewMessages(false);
      return;
    }

    if (isAutoScrollingRef.current) {
      if (near) {
        isAutoScrollingRef.current = false;
        if (scrollTimeoutRef.current !== null) {
          window.clearTimeout(scrollTimeoutRef.current);
          scrollTimeoutRef.current = null;
        }
      }
      return;
    }

    atBottomRef.current = near;
    if (near) setShowNewMessages(false);
  };

  const nameFor = useCallback(
    (userId: string): string => {
      if (userId === user?.id) return 'You';
      const member = members.find((row) => row.user_id === userId);
      const profile = (member?.profile ?? null) as ChatProfile | null;
      return profile?.display_name || profile?.username || 'Member';
    },
    [members, user?.id],
  );

  // Grouped once per change instead of searched again for every bubble.
  const receiptsByMessage = useMemo(() => {
    const map = new Map<string, MessageReceipt[]>();
    for (const row of receipts) {
      if (row.user_id === user?.id) continue;
      const rows = map.get(row.message_id);
      if (rows) rows.push(row);
      else map.set(row.message_id, [row]);
    }
    return map;
  }, [receipts, user?.id]);
  const reactionsByMessage = useMemo(() => {
    const map = new Map<string, MessageReaction[]>();
    for (const row of reactions) {
      const rows = map.get(row.message_id);
      if (rows) rows.push(row);
      else map.set(row.message_id, [row]);
    }
    return map;
  }, [reactions]);
  const otherMembers = useMemo(
    () => members.filter((m) => m.user_id !== user?.id),
    [members, user?.id],
  );

  const receiptFor = useCallback(
    (messageId: string): ReceiptState => {
      const rows = receiptsByMessage.get(messageId) ?? NO_RECEIPTS;

      if (conversation?.type === 'group' && otherMembers.length > 0) {
        const readCount = otherMembers.filter((m) =>
          rows.some((r) => r.user_id === m.user_id && r.read_at),
        ).length;
        if (readCount === otherMembers.length) return 'read';

        const deliveredCount = otherMembers.filter((m) =>
          rows.some((r) => r.user_id === m.user_id && (r.delivered_at || r.read_at)),
        ).length;
        if (deliveredCount === otherMembers.length) return 'delivered';
        return 'sent';
      }

      if (rows.some((row) => row.read_at)) return 'read';
      if (rows.some((row) => row.delivered_at)) return 'delivered';
      return 'sent';
    },
    [conversation?.type, otherMembers, receiptsByMessage],
  );

  const flashMessage = useCallback((messageId: string) => {
    setHighlightId(messageId);
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightId(null);
      highlightTimerRef.current = null;
    }, 1600);
  }, []);

  /** Scrolls the list so the target sits mid-viewport. Returns false when the
   *  row is not rendered, which is the signal to go and fetch it. */
  const scrollToMessage = useCallback((messageId: string): boolean => {
    const container = listRef.current;
    if (!container) return false;
    const el = container.querySelector<HTMLElement>(`[data-message-id="${messageId}"]`);
    if (!el) return false;

    const containerRect = container.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const target =
      container.scrollTop +
      (elRect.top - containerRect.top) -
      container.clientHeight / 2 +
      elRect.height / 2;
    container.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
    return true;
  }, []);

  const jumpToMessage = useCallback(
    async (messageId: string) => {
      if (!messageId) return;
      const token = ++jumpTokenRef.current;

      // Already rendered: scroll and flash without touching the network.
      if (scrollToMessage(messageId)) {
        flashMessage(messageId);
        return;
      }

      try {
        // Look the row up by id first so a deleted or inaccessible target is
        // reported instead of silently doing nothing.
        const anchor = await fetchMessageById(conversationId, messageId);
        if (token !== jumpTokenRef.current) return;
        if (!anchor || anchor.deleted_for_everyone) {
          toast.error('Original message unavailable');
          return;
        }

        const rows = await fetchMessagesAround(conversationId, messageId, PAGE_SIZE);
        if (token !== jumpTokenRef.current) return;
        if (!rows.length) {
          toast.error('Original message unavailable');
          return;
        }

        // Jumping away from the bottom must not be undone by the
        // scroll-to-bottom effect that runs when the list grows.
        atBottomRef.current = false;

        setMessages((prev) => {
          const existing = new Set(prev.map((item) => item.id));
          const merged = [...prev, ...rows.filter((row) => !existing.has(row.id))];
          merged.sort(
            (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
          );
          return merged;
        });
        void decryptRows(rows);
        if (user?.id) void writeMessages(user.id, conversationId, rows);

        // Two frames: one for React to commit the merged rows, one for layout.
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            if (token !== jumpTokenRef.current) return;
            // The row can still be absent after merging — an expired message is
            // filtered out of the rendered list even though the row exists.
            if (scrollToMessage(messageId)) flashMessage(messageId);
            else toast.error('Original message unavailable');
          });
        });
      } catch (err) {
        if (token === jumpTokenRef.current) {
          toast.error(err instanceof Error ? err.message : 'Original message unavailable');
        }
      }
    },
    [conversationId, decryptRows, flashMessage, scrollToMessage, user?.id],
  );

  const replyPreviewFor = (message: Message): ReplyPreview | null => {
    if (!message.reply_to_id) return null;
    const target = messages.find((item) => item.id === message.reply_to_id);
    if (!target) {
      // Not loaded is not the same as deleted — the click resolves it.
      return { id: message.reply_to_id, text: null, senderName: 'Message', type: 'text' };
    }
    return {
      id: target.id,
      text: texts[target.id] ?? null,
      senderName: nameFor(target.sender_id),
      type: target.msg_type,
      unavailable: target.deleted_for_everyone,
    };
  };

  const loadEarlier = async () => {
    const oldest = messages[0];
    if (!oldest || loadingEarlier) return;
    setLoadingEarlier(true);
    const el = listRef.current;
    const previousHeight = el?.scrollHeight ?? 0;
    try {
      const rows = await fetchMessages(conversationId, oldest.created_at);
      if (!mountedRef.current) return;
      const visibleRows = rows.filter((r) => !hiddenIdsRef.current.has(r.id));
      if (visibleRows.length) {
        setMessages((prev) => {
          const existing = new Set(prev.map((item) => item.id));
          const older = visibleRows.filter((row) => !existing.has(row.id)).reverse();
          return [...older, ...prev];
        });
        void decryptRows(visibleRows);
        if (user?.id) {
          void writeMessages(user.id, conversationId, rows, {
            hasMore: rows.length >= PAGE_SIZE,
          });
        }
      }
      setHasMore(rows.length >= PAGE_SIZE);
      window.requestAnimationFrame(() => {
        if (el) el.scrollTop = el.scrollHeight - previousHeight;
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Earlier messages could not be loaded.');
    } finally {
      if (mountedRef.current) setLoadingEarlier(false);
    }
  };

  const handleOptimistic = (temp: Message) => {
    const plain = (temp as Message & { optimistic_plaintext?: string }).optimistic_plaintext;
    if (typeof plain === 'string') {
      // The text is known, so the bubble is complete in its first frame.
      setTexts((prev) => ({ ...prev, [temp.id]: plain }));
      if (user?.id) noteMessage(user.id, temp, plain);
    } else {
      void decryptRows([temp]);
    }
    setMessages((prev) => [...prev, temp]);
    atBottomRef.current = true;
  };

  const handleSendFailed = (tempId: string) => {
    setMessages((prev) => prev.filter((item) => item.id !== tempId));
  };

  const handleSent = (row: Message, tempId?: string) => {
    announcedRef.current.add(row.id);
    // The stored row takes over the bubble that is already on screen.
    setTexts((prev) => adoptTexts(prev, [row]));
    setMessages((prev) => mergeMessages(prev, [row]));
    if (user?.id) {
      void writeMessages(user.id, conversationId, [row]);
      noteMessage(user.id, row);
    }
    if (!tempId) {
      void decryptRows([row]);
      atBottomRef.current = true;
    }
    void channelRef.current?.send({
      type: 'broadcast',
      event: 'message',
      payload: { row },
    });
  };

  // Outbox: retries queued messages and settles their bubbles in place.
  useEffect(() => {
    const off = onOutboxSent(({ tempId, row }) => {
      handleSent(row as unknown as Message, tempId);
    });
    return off;
  }, [handleSent]);

  const toggleReaction = async (messageId: string, emoji: string) => {
    if (!user) return;
    const mine = reactions.some(
      (row) => row.message_id === messageId && row.user_id === user.id && row.emoji === emoji,
    );
    const reactionPayload: MessageReaction = {
      message_id: messageId,
      user_id: user.id,
      emoji,
      created_at: new Date().toISOString(),
    };

    // One reaction per user per message. The primary key is
    // (message_id, user_id, emoji), so the database would happily store a second
    // emoji alongside the first — the replacement has to happen here.
    const replaced = reactions.filter(
      (row) => row.message_id === messageId && row.user_id === user.id && row.emoji !== emoji,
    );

    setReactions((prev) => {
      const withoutMine = prev.filter(
        (row) => !(row.message_id === messageId && row.user_id === user.id),
      );
      return mine ? withoutMine : [...withoutMine, reactionPayload];
    });

    if (mine) {
      forgetReaction(messageId, user.id, emoji);
    } else {
      // Replacing an emoji frees the old identity so it can animate again later.
      for (const row of replaced) forgetReaction(messageId, user.id, row.emoji);
      pulseReaction(messageId, user.id, emoji);
    }
    void channelRef.current?.send({
      type: 'broadcast',
      event: 'reaction',
      payload: {
        type: mine ? 'remove' : 'add',
        row: reactionPayload,
      },
    });
    try {
      if (mine) {
        await removeReaction(messageId, emoji, user.id);
      } else {
        // Clear any previous emoji before adding the new one, so the row set
        // never holds two reactions from the same user.
        await Promise.all(
          replaced.map((row) => removeReaction(messageId, row.emoji, user.id)),
        );
        await addReaction(messageId, emoji, user.id);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The reaction could not be saved.');
      void refreshReactions();
    }
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Copied to clipboard.');
    } catch {
      toast.error('This browser blocked clipboard access.');
    }
  };

  // Share a message. A link inside the text is what the user means to pass on;
  // otherwise the deep link to this message is the shareable thing. Media is
  // end-to-end encrypted, so a storage path would be useless to the receiver.
  const shareMessage = async (target: Message, text: string) => {
    const link = `${window.location.origin}/app/chat/${conversationId}?m=${target.id}`;
    const urlInText = text.match(/https?:\/\/\S+/)?.[0] ?? null;
    const shareUrl = urlInText ?? link;
    const words = text.trim() || undefined;
    const meta = target.media_meta as { iv?: string; mime?: string; name?: string } | null;
    if (target.media_path && meta?.iv) {
      // The file itself, not a link that only members of this chat can open.
      let url: string | null = null;
      try {
        const type = meta.mime || 'application/octet-stream';
        const blob = await downloadEncryptedMedia(conversationId, target.media_path, meta.iv, type);
        url = URL.createObjectURL(blob);
        const ending = type.split('/')[1]?.split(/[;+]/)[0].replace('jpeg', 'jpg') ?? 'bin';
        const name = meta.name || `mesta-${target.id.slice(0, 8)}.${ending}`;
        if (await shareItems([{ url, name, mime: type }], words)) return;
      } catch {
        // Offered as a link below.
      } finally {
        if (url) URL.revokeObjectURL(url);
      }
    }
    const ok = words ? await shareItems([], words) : await shareItems([{ url: shareUrl }]);
    if (ok) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Link copied.');
    } catch {
      toast.error('Sharing is not available on this device.');
    }
  };

  const openForward = async (message: Message, text: string) => {
    setForwarding({ message, text });
    setForwardLoading(true);
    try {
      const rows = await fetchConversationSummaries();
      if (mountedRef.current) {
        setForwardTargets(rows.filter((row) => row.id !== conversationId));
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Conversations could not be loaded.');
    } finally {
      if (mountedRef.current) setForwardLoading(false);
    }
  };

  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  const handleEdit = (message: Message) => {
    setEditing({ id: message.id, text: texts[message.id] ?? '' });
  };

  const saveEdit = async () => {
    if (!editing) return;
    const next = editing.text.trim();
    if (!next) {
      toast.error('A message cannot be empty.');
      return;
    }
    setEditSaving(true);
    try {
      const { ciphertext, iv } = await encryptMessage(conversationId, next);
      const updated = await editMessage(editing.id, ciphertext, iv);
      setMessages((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setTexts((prev) => ({ ...prev, [updated.id]: next }));
      setEditing(null);
      toast.success('Message updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The message could not be updated.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleForward = async (targetId: string) => {
    if (!forwarding) return;
    // One forward action, one unit of quota — the same rule the batch path uses.
    const usage = forwardUsage();
    if (usage.remaining <= 0) {
      toast.error(`Forward limit reached. Try again in ${formatReset(usage.resetMs)}.`);
      return;
    }
    setForwardSendingId(targetId);
    try {
      const { ciphertext, iv } = await encryptMessage(targetId, forwarding.text);
      await sendMessage({ conversation_id: targetId, ciphertext, iv, msg_type: 'text' });
      recordForward();
      toast.success('Message forwarded.');
      setForwarding(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The message could not be forwarded.');
    } finally {
      setForwardSendingId(null);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= FORWARD_MAX_MESSAGES) {
        toast.error(`You can forward up to ${FORWARD_MAX_MESSAGES} messages at a time.`);
        return prev;
      }
      return [...prev, id];
    });
  };

  const exitSelect = () => {
    setSelectMode(false);
    setSelectedIds([]);
    setMultiOpen(false);
    setMultiTargets([]);
  };

  const openMultiForward = async () => {
    if (selectedIds.length === 0) return;
    const usage = forwardUsage();
    if (usage.remaining <= 0) {
      toast.error(`Forward limit reached. Try again in ${formatReset(usage.resetMs)}.`);
      return;
    }
    setMultiOpen(true);
    setForwardLoading(true);
    try {
      const rows = await fetchConversationSummaries();
      if (mountedRef.current) setForwardTargets(rows.filter((row) => row.id !== conversationId));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Conversations could not be loaded.');
    } finally {
      if (mountedRef.current) setForwardLoading(false);
    }
  };

  const toggleMultiTarget = (id: string) => {
    setMultiTargets((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= FORWARD_MAX_RECIPIENTS) {
        toast.error(`You can forward to up to ${FORWARD_MAX_RECIPIENTS} chats at a time.`);
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleMultiForward = async () => {
    if (!multiTargets.length || !selectedIds.length) return;
    const usage = forwardUsage();
    if (usage.remaining <= 0) {
      toast.error(`Forward limit reached. Try again in ${formatReset(usage.resetMs)}.`);
      return;
    }
    setMultiSending(true);
    try {
      const picked = messages.filter((m) => selectedIds.includes(m.id));
      let sent = 0;
      for (const targetId of multiTargets) {
        for (const message of picked) {
          const body = texts[message.id];
          // A message whose key is missing cannot be decrypted, so it is skipped
          // rather than forwarded as an empty bubble.
          if (!body) continue;
          const { ciphertext, iv } = await encryptMessage(targetId, body);
          await sendMessage({ conversation_id: targetId, ciphertext, iv, msg_type: 'text' });
          sent += 1;
        }
      }
      recordForward();
      toast.success(
        `Forwarded ${picked.length} message${picked.length === 1 ? '' : 's'} to ${multiTargets.length} chat${multiTargets.length === 1 ? '' : 's'}.`,
      );
      if (sent === 0) toast.error('Those messages could not be decrypted on this device.');
      exitSelect();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The messages could not be forwarded.');
    } finally {
      setMultiSending(false);
    }
  };

  useEffect(() => {
    const onSelect = () => {
      setSelectMode(true);
      setSelectedIds([]);
    };
    window.addEventListener('mesta:select-messages', onSelect);
    return () => window.removeEventListener('mesta:select-messages', onSelect);
  }, []);

  useEffect(() => {
    if (!user) return;
    void fetchMessagingPrivacy(user.id).then(setPrivacy);
  }, [user]);

  useEffect(() => {
    if (!user || !conversationId) return;
    const channel = createTypingChannel(conversationId, user.id, (event) => {
      setTypingUsers((prev) => ({ ...prev, [event.userId]: event }));
      const existing = typingTimers.current[event.userId];
      if (existing) window.clearTimeout(existing);
      typingTimers.current[event.userId] = window.setTimeout(() => {
        setTypingUsers((prev) => {
          const next = { ...prev };
          delete next[event.userId];
          return next;
        });
        delete typingTimers.current[event.userId];
      }, 4000);
    });
    typingChannelRef.current = channel;
    return () => {
      Object.values(typingTimers.current).forEach((id) => window.clearTimeout(id));
      typingTimers.current = {};
      typingChannelRef.current = null;
      void channel.unsubscribe();
    };
  }, [conversationId, user]);

  useEffect(() => {
    const onRecording = (event: Event) => {
      if (!user || privacy?.recording_indicators === false) return;
      const active = (event as CustomEvent<boolean>).detail;
      const name =
        (user.user_metadata?.username as string | undefined) ??
        user.email?.split('@')[0] ??
        'Someone';
      sendTyping(typingChannelRef.current, user.id, name, active ? 'recording' : 'typing');
    };
    window.addEventListener('mesta:recording', onRecording);
    return () => window.removeEventListener('mesta:recording', onRecording);
  }, [user, privacy]);

  useEffect(() => {
    const onAttaching = (event: Event) => {
      if (!user || privacy?.typing_indicators === false) return;
      const kind = (event as CustomEvent<TypingKind>).detail;
      if (!kind) return;
      const name =
        (user.user_metadata?.username as string | undefined) ??
        user.email?.split('@')[0] ??
        'Someone';
      sendTyping(typingChannelRef.current, user.id, name, kind);
    };
    window.addEventListener('mesta:attaching', onAttaching);
    return () => window.removeEventListener('mesta:attaching', onAttaching);
  }, [user, privacy]);

  const handleTypingInput = () => {
    if (!user || privacy?.typing_indicators === false) return;
    const now = Date.now();
    if (now - lastTypingSent.current < 1500) return;
    lastTypingSent.current = now;
    const name =
      (user.user_metadata?.username as string | undefined) ?? user.email?.split('@')[0] ?? 'Someone';
    sendTyping(typingChannelRef.current, user.id, name, 'typing');
  };

  const hiddenIdsRef = useRef<Set<string>>(new Set());

  // A secret conversation opened from the normal chat list is still a secret
  // conversation. Ask the vault which ids belong to this account and hold the
  // native capture block for as long as one of them is on screen.
  useEffect(() => {
    if (!user?.id || !conversationId) return;
    let active = true;
    void fetchSecretConversationIds(user.id).then((ids) => {
      if (!active) return;
      setSecureMode(ids.includes(conversationId));
    });
    return () => {
      active = false;
      setSecureMode(false);
    };
  }, [user?.id, conversationId]);

  // A Delete-for-Everyone is a server-side request with a deadline, not an
  // immediate wipe. This holds the live countdown so Undo can cancel it.
  const { joinActiveCall, phase: groupCallPhase } = useGroupCall();
  const ongoingGroupCall = useOngoingGroupCall(
    conversationId,
    conversation?.type === 'group',
  );

  const [pendingDeletion, setPendingDeletion] = useState<{
    messageId: string;
    requestId: string;
    secondsLeft: number;
  } | null>(null);

  const handleDelete = async (scope: 'me' | 'everyone') => {
    if (!deleting || !user) return;
    setDeletingBusy(true);
    try {
      if (scope === 'everyone') {
        const pending = await requestMessageDeletion(deleting.id, 5);
        if (pending.alreadyDeleted) {
          toast.success('This message was already deleted.');
        } else if (pending.requestId) {
          setPendingDeletion({
            messageId: deleting.id,
            requestId: pending.requestId,
            secondsLeft: 5,
          });
        }
      } else {
        await deleteMessageForMe(deleting.id);
        hiddenIdsRef.current.add(deleting.id);
        writeHiddenMessageIds(conversationId, hiddenIdsRef.current);
        setMessages((prev) => prev.filter((item) => item.id !== deleting.id));
        toast.success('Deleted for you.');
      }
      setDeleting(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The message could not be deleted.');
    } finally {
      setDeletingBusy(false);
    }
  };

  // Tick the countdown, then settle the deletion on the server. The scheduler
  // would catch it within five seconds anyway; calling it here makes the
  // tombstone appear the moment the countdown hits zero.
  useEffect(() => {
    if (!pendingDeletion) return;
    if (pendingDeletion.secondsLeft > 0) {
      const timer = window.setTimeout(() => {
        setPendingDeletion((prev) =>
          prev ? { ...prev, secondsLeft: prev.secondsLeft - 1 } : prev,
        );
      }, 1000);
      return () => window.clearTimeout(timer);
    }

    const messageId = pendingDeletion.messageId;
    setPendingDeletion(null);
    void (async () => {
      try {
        await executeDueMessageDeletions();
        let { data, error: fetchError } = await supabase
          .from('messages')
          .select('*')
          .eq('id', messageId)
          .maybeSingle();

        // If the 5s window has a slight clock skew between client and server,
        // retry once after a short wait or fall back to direct delete_message_for_everyone
        if (!fetchError && data && !data.deleted_for_everyone) {
          await new Promise((r) => setTimeout(r, 600));
          await executeDueMessageDeletions();
          const retryRes = await supabase
            .from('messages')
            .select('*')
            .eq('id', messageId)
            .maybeSingle();
          data = retryRes.data;
          fetchError = retryRes.error;
        }

        if (fetchError) {
          toast.error(fetchError.message);
          return;
        }
        if (data && data.deleted_for_everyone) {
          const tombstone = data as Message;
          setMessages((prev) =>
            prev.map((item) => (item.id === tombstone.id ? { ...item, ...tombstone } : item)),
          );
          if (user) void writeMessages(user.id, conversationId, [tombstone]);
          // Belt and braces: postgres_changes delivery depends on the
          // subscriber's RLS evaluation, so also announce the tombstone on the
          // conversation channel. Recipients refetch the row and apply it.
          void channelRef.current?.send({
            type: 'broadcast',
            event: 'message_deleted',
            payload: { messageId: tombstone.id },
          });
          toast.success('Deleted for everyone.');
        } else {
          toast.error('The message could not be deleted.');
        }
      } catch {
        toast.error('The message could not be deleted.');
      }
    })();
  }, [pendingDeletion, conversationId, user]);

  const undoDeletion = async () => {
    const pending = pendingDeletion;
    if (!pending) return;
    setPendingDeletion(null);
    try {
      const cancelled = await cancelMessageDeletion(pending.requestId);
      if (cancelled) toast.success('Deletion cancelled.');
      else toast.error('The message was already deleted.');
    } catch {
      toast.error('The deletion could not be cancelled.');
    }
  };

  // The conversation setting is the source of truth. When the timer is off the
  // server clears pending expirations; mirror that locally so a timestamp
  // received before the change cannot keep hiding a message.
  const timerOff = !conversation?.disappearing_seconds;

  useEffect(() => {
    if (!timerOff) return;
    setMessages((prev) =>
      prev.some((message) => message.expires_at)
        ? prev.map((message) => (message.expires_at ? { ...message, expires_at: null } : message))
        : prev,
    );
  }, [timerOff]);

  const visible = useMemo(
    () =>
      messages.filter(
        (message) =>
          timerOff || !message.expires_at || new Date(message.expires_at).getTime() > now,
      ),
    [messages, now, timerOff],
  );

  // A badge that reaches zero drops its row immediately instead of waiting for
  // the next 30-second sweep.
  const handleExpired = useCallback((messageId: string) => {
    setMessages((prev) => prev.filter((message) => message.id !== messageId));
  }, []);

  // Android's back button leaves message selection before it leaves the chat.
  useBackCloses(selectMode, () => exitSelect());

  // The bubbles call through this, so they keep the same functions between
  // renders and only redraw when their own message changes.
  const bubbleRef = useRef<BubbleHandlers | null>(null);
  const bubble = useMemo<BubbleHandlers>(
    () => ({
      onReply: (message) => bubbleRef.current?.onReply(message),
      onReact: (messageId, emoji) => bubbleRef.current?.onReact(messageId, emoji),
      onCopy: (text) => bubbleRef.current?.onCopy(text),
      onForward: (message, text) => bubbleRef.current?.onForward(message, text),
      onShare: (message, text) => bubbleRef.current?.onShare(message, text),
      onEdit: (message) => bubbleRef.current?.onEdit(message),
      onPin: (message) => bubbleRef.current?.onPin(message),
      onJumpToReply: (messageId) => bubbleRef.current?.onJumpToReply(messageId),
    }),
    [],
  );

  // Waiting for the chat's own details is still loading, not an error.
  if (loading || (!conversation && !error)) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-border px-4">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
        <div className="flex-1 space-y-4 p-4 md:p-6">
          {[0, 1, 2, 3, 4].map((index) => (
            <div
              key={index}
              className={cn('flex', index % 2 === 0 ? 'justify-start' : 'justify-end')}
            >
              <Skeleton
                className={cn('h-12 rounded-2xl', index % 2 === 0 ? 'w-2/3' : 'w-1/2')}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!conversation || (error && !messages.length)) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-card">
          <Lock className="h-6 w-6 text-muted-foreground" />
        </div>
        <h1 className="mt-4 font-serif text-2xl font-bold">Conversation unavailable</h1>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
          {error ?? 'This conversation could not be opened.'}
        </p>
        <Button asChild className="mt-5 h-12 px-5">
          <Link to="/app">Back to chats</Link>
        </Button>
      </div>
    );
  }

  const togglePin = async (message: Message) => {
    if (!user?.id) return;
    const existing = pins.find((pin) => pin.message_id === message.id);
    try {
      if (existing) {
        await unpinMessage(conversationId, message.id);
        setPins((prev) => prev.filter((pin) => pin.message_id !== message.id));
        toast.success('Message unpinned.');
      } else {
        await pinMessage(conversationId, message.id, user.id);
        setPins(await fetchPinnedMessages(conversationId));
        toast.success('Message pinned.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The pin could not be saved.');
    }
  };

  const typingEntry = Object.values(typingUsers)[0];

  bubbleRef.current = {
    onReply: (target) =>
      setReplyTo({
        id: target.id,
        text: texts[target.id] ?? null,
        senderName: nameFor(target.sender_id),
        type: target.msg_type,
      }),
    onReact: (messageId, emoji) => void toggleReaction(messageId, emoji),
    onCopy: (text) => void copyText(text),
    onForward: (target, text) => void openForward(target, text),
    onShare: (target, text) => void shareMessage(target, text),
    onEdit: handleEdit,
    onPin: (target) => void togglePin(target),
    onJumpToReply: (messageId) => void jumpToMessage(messageId),
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
      <ChatHeader
        conversation={conversation}
        members={members}
        currentUserId={user?.id ?? ''}
        onMembersChanged={(addedIds) => {
          // Count first, list second: the header must not wait on a full
          // member reload. Ids already present are ignored, so a skipped
          // duplicate can never inflate the count.
          if (addedIds?.length) {
            setMembers((prev) => {
              const known = new Set(prev.map((row) => row.user_id));
              const extra = addedIds
                .filter((id) => !known.has(id))
                .map((id) => {
                  const now = new Date().toISOString();
                  return {
                    user_id: id,
                    role: 'member',
                    last_read_at: now,
                    joined_at: now,
                    profile: null,
                  } satisfies MemberRow;
                });
              return extra.length ? [...prev, ...extra] : prev;
            });
          }
          void refreshMembers();
        }}
        onKeyRotated={() => setKeyAvailable(true)}
        onDisappearingChanged={(seconds) =>
          setConversation((prev) => {
            if (!prev) return prev;
            const next = { ...prev, disappearing_seconds: seconds };
            if (user?.id) void writeConversation(user.id, conversationId, next);
            return next;
          })
        }
        mutedUntil={mutedUntil}
        onMuteChange={setMutedUntil}
        canStartCalls={groupPerms.canStartCalls}
      />

      <PinnedMessagesBar
        pins={pins}
        textFor={(id) => texts[id] ?? null}
        onUnpin={(messageId) => {
          const target = messages.find((entry) => entry.id === messageId);
          if (target) void togglePin(target);
        }}
      />

      <div
        ref={listRef}
        onScroll={handleScroll}
        onWheel={() => {
          userInteractingRef.current = true;
          isAutoScrollingRef.current = false;
          window.setTimeout(() => {
            userInteractingRef.current = false;
          }, 150);
        }}
        onTouchStart={() => {
          userInteractingRef.current = true;
          isAutoScrollingRef.current = false;
        }}
        onTouchEnd={() => {
          window.setTimeout(() => {
            userInteractingRef.current = false;
          }, 150);
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        style={themeStyle(chatTheme)}
      >
        <div ref={contentRef} className="mx-auto w-full max-w-3xl px-3 py-4 md:px-6">
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-border bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p className="text-pretty">
              Your chats are end-to-end encrypted. Only you and the intended recipients can read or
              listen to them.
            </p>
          </div>
          {hasMore && (
            <div className="flex justify-center pb-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10"
                onClick={() => void loadEarlier()}
                disabled={loadingEarlier}
              >
                {loadingEarlier && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Load earlier messages
              </Button>
            </div>
          )}

          {visible.length === 0 && (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-card">
                <Lock className="h-6 w-6 text-muted-foreground" />
              </div>
              <h2 className="mt-4 font-serif text-2xl font-bold">No messages yet</h2>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
                Say hello. Everything you send is encrypted on this device before it is stored.
              </p>
            </div>
          )}

          {visible.map((message, index) => {
            const previous = visible[index - 1];
            const showDate = !previous || dayKey(previous.created_at) !== dayKey(message.created_at);
            const gap = previous
              ? new Date(message.created_at).getTime() - new Date(previous.created_at).getTime()
              : 0;
            const showSender =
              showDate || !previous || previous.sender_id !== message.sender_id || gap > 5 * 60 * 1000;
            const isOwn = message.sender_id === user?.id;

            return (
              <Fragment key={stableId(message.id)}>
                {showDate && <DateDivider iso={message.created_at} />}
                <div
                  id={`message-${message.id}`}
                  data-message-id={message.id}
                  className={cn(
                    showSender ? 'mt-3' : 'mt-1',
                    selectMode && 'flex items-start gap-2',
                    highlightId === message.id && 'mesta-jump-flash',
                  )}
                >
                  {selectMode && (
                    <button
                      type="button"
                      onClick={() => toggleSelect(message.id)}
                      className="mt-2 flex h-8 w-8 shrink-0 items-center justify-center"
                      aria-label={selectedIds.includes(message.id) ? 'Deselect message' : 'Select message'}
                    >
                      <Checkbox checked={selectedIds.includes(message.id)} />
                    </button>
                  )}
                  <div className={selectMode ? 'min-w-0 flex-1' : undefined}>
                  <MessageBubble
                    message={message}
                    text={texts[message.id] ?? null}
                    keyUnavailable={Boolean(missingKeys[message.id])}
                    isOwn={isOwn}
                    senderName={nameFor(message.sender_id)}
                    showSender={showSender && conversation.type === 'group'}
                    reply={replyPreviewFor(message)}
                    reactions={reactionsByMessage.get(message.id) ?? NO_REACTIONS}
                    reactionPulse={reactionPulse}
                    currentUserId={user?.id ?? ''}
                    receipt={receiptFor(message.id)}
                    now={now}
                    onExpired={() => handleExpired(message.id)}
                    onReply={bubble.onReply}
                    onReact={bubble.onReact}
                    onCopy={bubble.onCopy}
                    onForward={bubble.onForward}
                    onShare={bubble.onShare}
                    onShareToMovements={(target, text) => {
                      setShareTarget({ message: target, body: text });
                    }}
                    onEdit={bubble.onEdit}
                    onDelete={(target) => setDeleting(target)}
                    onPin={bubble.onPin}
                    isPinned={pins.some((pin) => pin.message_id === message.id)}
                    onJumpToReply={bubble.onJumpToReply}
                    movementId={message.movement_id}
                    onOpenMovement={(movementId) =>
                      navigate(`/app/movements?story=${movementId}`)
                    }
                  />
                  </div>
                </div>
              </Fragment>
            );
          })}
        </div>
        {showNewMessages && (
          <div className="pointer-events-none sticky bottom-3 z-10 flex justify-center">
            <button
              type="button"
              onClick={() => pinToBottom('smooth')}
              className="pointer-events-auto rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-lg"
            >
              New messages
            </button>
          </div>
        )}
      </div>

      {!keyAvailable && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 flex-1">Older messages need your recovery phrase.</span>
          <Link
            to="/app/settings"
            className="shrink-0 font-medium text-primary underline-offset-4 hover:underline"
          >
            Unlock
          </Link>
        </div>
      )}

      {privacy?.typing_indicators !== false && typingEntry && (
        <div className="flex items-center gap-2 px-4 pb-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-0.5">
            <span className="h-1 w-1 animate-bounce rounded-full bg-accent" />
            <span className="h-1 w-1 animate-bounce rounded-full bg-accent [animation-delay:120ms]" />
            <span className="h-1 w-1 animate-bounce rounded-full bg-accent [animation-delay:240ms]" />
          </span>
          <span className="truncate">{typingLabel(typingEntry)}</span>
        </div>
      )}

      {ongoingGroupCall && groupCallPhase === 'idle' && (
        <OngoingGroupCallBar
          call={ongoingGroupCall}
          onJoin={() => void joinActiveCall(conversationId)}
        />
      )}

      {pendingDeletion && (
        <div className="mx-3 mb-2 flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2 shadow-sm">
          <span className="min-w-0 flex-1 truncate text-sm text-foreground">
            Deleting message for everyone in {pendingDeletion.secondsLeft}s
          </span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="shrink-0 font-semibold text-primary"
            onClick={() => void undoDeletion()}
          >
            Undo
          </Button>
        </div>
      )}

      <div onInput={handleTypingInput}>
        {groupPerms.canSend ? (
          <>
            <LiveLocationBroadcaster conversationId={conversationId} />
            <MessageComposer
              conversationId={conversationId}
              userId={user?.id ?? ''}
              keyAvailable={keyAvailable}
              replyTo={replyTo}
              onCancelReply={() => setReplyTo(null)}
              onOptimistic={handleOptimistic}
              onSent={handleSent}
              onSendFailed={handleSendFailed}
              autoFocus={searchParams.get('reply') === '1'}
            />
          </>
        ) : (
          <div className="shrink-0 border-t border-border bg-muted px-4 py-3">
            <div className="flex items-start gap-2">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground text-pretty">
                  Only group admins can send messages
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground text-pretty">
                  You can still read messages and react to them. Ask a group admin if you need to
                  post.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {user?.id && (
        <IncomingTransferListener conversationId={conversationId} userId={user.id} />
      )}

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      >
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif">Edit message</DialogTitle>
            <DialogDescription>
              The new text is encrypted again before it leaves this device. Edits are only allowed
              for 60 seconds after sending.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={editing?.text ?? ''}
            onChange={(event) =>
              setEditing((prev) => (prev ? { ...prev, text: event.target.value } : prev))
            }
            rows={4}
            className="px-2"
            placeholder="Message"
          />
          <div className="flex flex-col gap-2 md:flex-row md:justify-end">
            <Button type="button" variant="outline" className="h-12" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              className="h-12"
              disabled={editSaving}
              onClick={() => void saveEdit()}
            >
              {editSaving ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(forwarding)}
        onOpenChange={(open) => {
          if (!open) setForwarding(null);
        }}
      >
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif">Forward message</DialogTitle>
            <DialogDescription>
              The text is decrypted here and re-encrypted with the key of the conversation you pick.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-72 overflow-y-auto">
            {forwardLoading && (
              <p className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading conversations…
              </p>
            )}
            {!forwardLoading && forwardTargets.length === 0 && (
              <p className="py-4 text-sm text-muted-foreground">
                There is no other conversation to forward this message to yet.
              </p>
            )}
            <ul className="divide-y divide-border">
              {forwardTargets.map((target) => {
                const name =
                  target.type === 'group'
                    ? target.title || 'Group conversation'
                    : target.peer_display_name || target.peer_username || 'Direct message';
                return (
                  <li key={target.id}>
                    <button
                      type="button"
                      onClick={() => void handleForward(target.id)}
                      disabled={Boolean(forwardSendingId)}
                      className="flex min-h-14 w-full items-center gap-3 py-2 text-left transition-colors hover:bg-muted/60 disabled:opacity-60"
                    >
                      <Avatar className="h-10 w-10 shrink-0 border border-border">
                        <AvatarImage
                          src={
                            avatarUrl(
                              target.type === 'group' ? target.avatar_url : target.peer_avatar_url,
                              80,
                            ) ?? undefined
                          }
                          alt=""
                        />
                        <AvatarFallback className="bg-secondary text-xs text-secondary-foreground">
                          {initials(name)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{name}</span>
                      {forwardSendingId === target.id && (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </DialogContent>
      </Dialog>

      {selectMode && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card px-4 py-3">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <span className="min-w-0 flex-1 truncate text-sm font-medium">
              {selectedIds.length} of {FORWARD_MAX_MESSAGES} selected
            </span>
            <Button
              type="button"
              variant="ghost"
              onClick={exitSelect}
              className="shrink-0"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => void openMultiForward()}
              disabled={selectedIds.length === 0}
              className="shrink-0"
            >
              Forward
            </Button>
          </div>
        </div>
      )}

      <Dialog
        open={multiOpen}
        onOpenChange={(next) => {
          if (!next) {
            setMultiOpen(false);
            setMultiTargets([]);
          }
        }}
      >
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif">Forward {selectedIds.length} messages</DialogTitle>
            <DialogDescription>
              Pick up to {FORWARD_MAX_RECIPIENTS} chats. Each message is re-encrypted with the key of
              the chat it goes to.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-72 overflow-y-auto">
            {forwardLoading && (
              <p className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading conversations…
              </p>
            )}
            {!forwardLoading && forwardTargets.length === 0 && (
              <p className="py-4 text-sm text-muted-foreground">
                There is no other conversation to forward these messages to yet.
              </p>
            )}
            <ul className="divide-y divide-border">
              {forwardTargets.map((target) => {
                const name =
                  target.type === 'group'
                    ? target.title || 'Group conversation'
                    : target.peer_display_name || target.peer_username || 'Direct message';
                return (
                  <li key={target.id}>
                    <button
                      type="button"
                      onClick={() => toggleMultiTarget(target.id)}
                      disabled={multiSending}
                      className="flex min-h-14 w-full items-center gap-3 py-2 text-left transition-colors hover:bg-muted/60 disabled:opacity-60"
                    >
                      <Checkbox checked={multiTargets.includes(target.id)} />
                      <Avatar className="h-10 w-10 shrink-0 border border-border">
                        <AvatarImage
                          src={
                            avatarUrl(
                              target.type === 'group' ? target.avatar_url : target.peer_avatar_url,
                              80,
                            ) ?? undefined
                          }
                          alt=""
                        />
                        <AvatarFallback className="bg-secondary text-xs text-secondary-foreground">
                          {initials(name)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="flex items-center justify-between gap-3 pt-2">
            <span className="text-xs text-muted-foreground">
              {multiTargets.length} of {FORWARD_MAX_RECIPIENTS} chats
            </span>
            <Button
              type="button"
              onClick={() => void handleMultiForward()}
              disabled={multiSending || multiTargets.length === 0}
              className="gap-2"
            >
              {multiSending && <Loader2 className="h-4 w-4 animate-spin" />}
              Send
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif">Delete this message?</AlertDialogTitle>
            <AlertDialogDescription className="text-pretty">
              Delete for me hides it from your account only. Delete for everyone removes it from
              every member's conversation and cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col gap-2 md:flex-row">
            <AlertDialogCancel disabled={deletingBusy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleDelete('me')}
              disabled={deletingBusy}
              className="bg-secondary text-secondary-foreground hover:bg-secondary/80"
            >
              Delete for me
            </AlertDialogAction>
            {deleting &&
              deleting.sender_id === user?.id &&
              !deleting.deleted_for_everyone &&
              Date.now() - new Date(deleting.created_at).getTime() < 15 * 60 * 1000 && (
              <AlertDialogAction
                onClick={() => void handleDelete('everyone')}
                disabled={deletingBusy}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {deletingBusy ? 'Deleting…' : 'Delete for everyone'}
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ShareToMovementsDialog
        open={Boolean(shareTarget)}
        onOpenChange={(next) => {
          if (!next) setShareTarget(null);
        }}
        message={shareTarget?.message ?? null}
        body={shareTarget?.body ?? ''}
        conversationId={conversationId}
        userId={user?.id ?? ''}
      />
    </div>
  );
}
