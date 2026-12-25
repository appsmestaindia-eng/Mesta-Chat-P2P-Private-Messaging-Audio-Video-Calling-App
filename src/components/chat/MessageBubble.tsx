import { Ban, Check, CheckCheck, CircleDot, Copy, CornerUpLeft, Forward, MoreHorizontal, Pencil, Pin, PinOff, Reply, Share2, Timer, Trash2 } from 'lucide-react';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { EmojiMessage } from '@/components/chat/EmojiMessage';
import DisappearingBadge from '@/components/chat/DisappearingBadge';
import { LinkifiedText } from '@/components/chat/LinkifiedText';
import { LinkPreviewCard } from '@/components/chat/LinkPreviewCard';
import MovementReplyContext from '@/components/chat/MovementReplyContext';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { emojiOnly, shouldAnimate } from '@/lib/emoji';
import { ANIMATION_CLASS, animationForEmoji } from '@/lib/emojiAnimation';
import { detectLinks } from '@/lib/linkify';
import { LIVE_LOCATION_DIALOG_EVENT } from '@/lib/location';
import { cn } from '@/lib/utils';
import { EDIT_WINDOW_MS } from '@/services/api';
import type { MediaMeta, Message, MessageReaction, MessageType } from '@/types/types';
import { LocationMessageBubble } from './LocationMessageBubble';
import { EncryptedMedia } from './EncryptedMedia';
import { ViewOnceCard } from './ViewOnceCard';
import { LocalFileMessage } from './LocalFileMessage';

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'] as const;

export interface ReplyPreview {
  id: string;
  text: string | null;
  senderName: string;
  type: MessageType;
  /** The target is known to be deleted. Unknown targets stay false and are
   *  resolved on click, because an unloaded target is not a missing one. */
  unavailable?: boolean;
}

export type ReceiptState = 'sent' | 'delivered' | 'read';

interface MessageBubbleProps {
  message: Message;
  text: string | null;
  keyUnavailable: boolean;
  isOwn: boolean;
  senderName: string;
  showSender: boolean;
  reply: ReplyPreview | null;
  movementId?: string | null;
  onOpenMovement?: (movementId: string) => void;
  reactions: MessageReaction[];
  /** messageId:emoji -> event counter, bumped on every new reaction event. */
  reactionPulse?: Record<string, number>;
  currentUserId: string;
  receipt: ReceiptState;
  now: number;
  /** Fired once when the disappearing window closes, so the row can be dropped. */
  onExpired?: () => void;
  onReply: (message: Message) => void;
  onReact: (messageId: string, emoji: string) => void;
  onCopy: (text: string) => void;
  onForward: (message: Message, text: string) => void;
  onShareToMovements?: (message: Message, text: string) => void;
  onShare?: (message: Message, text: string) => void;
  onDelete: (message: Message) => void;
  onEdit?: (message: Message) => void;
  onPin?: (message: Message) => void;
  isPinned?: boolean;
  onJumpToReply?: (messageId: string) => void;
}

const TYPE_LABEL: Record<MessageType, string> = {
  text: 'Message',
  image: 'Photo',
  video: 'Video',
  document: 'Document',
  voice: 'Voice message',
  gif: 'GIF',
  system: 'System message',
  location: 'Location',
};

function clockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

interface ReactionPillProps {
  emoji: string;
  count: number;
  mine: boolean;
  messageId: string;
  /** Increments on every new reaction event for this message + emoji. */
  pulse: number;
  onReact: (messageId: string, emoji: string) => void;
}

function ReactionPill({ emoji, count, mine, messageId, pulse, onReact }: ReactionPillProps) {
  // `pulse > 0` means a reaction event arrived while this chat was open. The
  // parent keys the pill on pulse, so a re-add or a second user's reaction
  // remounts it and the animation restarts. A sessionStorage guard keyed by
  // message+emoji could never do that, which is why only the first-ever
  // reaction used to animate.
  const animate = pulse > 0;

  return (
    <button
      type="button"
      onClick={() => onReact(messageId, emoji)}
      aria-pressed={mine}
      className={cn(
        'flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition-colors',
        mine
          ? 'border-accent bg-accent/10 text-accent'
          : 'border-border bg-card text-muted-foreground hover:bg-muted',
        animate && 'mesta-reaction-pop',
      )}
    >
      <span
        className={cn(
          'text-sm leading-none',
          animate && ANIMATION_CLASS[animationForEmoji(emoji)],
        )}
      >
        {emoji}
      </span>
      <span className="tabular-nums">{count}</span>
    </button>
  );
}

function MessageBubbleView({
  message,
  text,
  keyUnavailable,
  isOwn,
  senderName,
  showSender,
  reply,
  movementId,
  onOpenMovement,
  reactions,
  reactionPulse,
  currentUserId,
  receipt,
  now,
  onExpired,
  onReply,
  onReact,
  onCopy,
  onForward,
  onShareToMovements,
  onShare,
  onDelete,
  onEdit,
  onPin,
  isPinned = false,
  onJumpToReply,
}: MessageBubbleProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [interactionsDisabled, setInteractionsDisabled] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [armed, setArmed] = useState(false);
  const dragRef = useRef(0);
  const armedRef = useRef(false);
  const swipe = useRef<{ x: number; y: number; active: boolean; horizontal: boolean | null }>({
    x: 0,
    y: 0,
    active: false,
    horizontal: null,
  });
  const pressTimer = useRef<number | null>(null);
  const meta = (message.media_meta ?? null) as MediaMeta | null;

  // Coordinate with live location dialog: dismiss open context menus and disable long press
  useEffect(() => {
    const onLocationDialog = (e: Event) => {
      const customEvent = e as CustomEvent<{ open?: boolean }>;
      const isOpen = Boolean(customEvent.detail?.open);
      setInteractionsDisabled(isOpen);
      if (isOpen) {
        setMenuOpen(false);
        if (pressTimer.current) {
          window.clearTimeout(pressTimer.current);
          pressTimer.current = null;
        }
      }
    };
    window.addEventListener(LIVE_LOCATION_DIALOG_EVENT, onLocationDialog);
    return () => {
      window.removeEventListener(LIVE_LOCATION_DIALOG_EVENT, onLocationDialog);
    };
  }, []);

  useEffect(
    () => () => {
      if (pressTimer.current) window.clearTimeout(pressTimer.current);
    },
    [],
  );

  const body = text ?? '';
  // A location message decrypts to a JSON payload, not prose. It is rendered by
  // its own bubble, so the text path must stay out of the way.
  const isLocation = message.msg_type === 'location';
  // A Peek decrypts to a decoy label, never to its content, so the text path and
  // every share path must stay out of the way.
  const isPeek = meta?.peek === true;
  const showText = !isLocation && !isPeek && body.trim().length > 0;
  const canShareToMovements =
    !isPeek &&
    (showText ||
      message.msg_type === 'image' ||
      message.msg_type === 'video' ||
      message.msg_type === 'gif');
  // A message that is nothing but emoji gets the display treatment. Capped at
  // three so a wall of emoji still renders as ordinary text.
  const emojiMatch = useMemo(() => (showText ? emojiOnly(body) : null), [body, showText]);
  // Read once on mount: the guard returns false for anything already animated
  // in this tab, which is what stops replays on scroll and on refresh.
  const [animateEmoji] = useState(() => shouldAnimate(`msg:${message.id}`));

  const expiresAt = message.expires_at ? new Date(message.expires_at).getTime() : null;
  if (expiresAt !== null && expiresAt <= now) return null;

  const grouped = reactions.reduce<Record<string, { count: number; mine: boolean }>>((acc, row) => {
    const entry = acc[row.emoji] ?? { count: 0, mine: false };
    entry.count += 1;
    if (row.user_id === currentUserId) entry.mine = true;
    acc[row.emoji] = entry;
    return acc;
  }, {});
  const reactionEntries = Object.entries(grouped);

  const hasMedia =
    !message.deleted_for_everyone &&
    !isPeek &&
    message.msg_type !== 'text' &&
    message.msg_type !== 'system' &&
    Boolean(message.media_path);
  // Only the first link gets a card; a message with five URLs should not become
  // five stacked previews.
  const previewLink = body ? (detectLinks(body)[0] ?? null) : null;
  // The backend enforces the same 60 second window; this only decides whether
  // the menu item is worth showing.
  const canEdit =
    isOwn &&
    !isPeek &&
    message.msg_type === 'text' &&
    !message.deleted_for_everyone &&
    now - new Date(message.created_at).getTime() < EDIT_WINDOW_MS;

  // Swipe-to-reply. Touch only: a mouse never produces touch events, so desktop
  // keeps its existing long-press / context-menu reply untouched.
  const SWIPE_THRESHOLD = 56;
  const MAX_DRAG = 72;
  // Incoming bubbles swipe right, outgoing swipe left — the icon is revealed on
  // the side the bubble vacates, so nothing can overflow the row.
  const swipeDir = isOwn ? -1 : 1;

  const resetSwipe = () => {
    swipe.current = { x: 0, y: 0, active: false, horizontal: null };
    dragRef.current = 0;
    armedRef.current = false;
    setDragX(0);
    setDragging(false);
    setArmed(false);
  };

  const onSwipeStart = (event: React.TouchEvent) => {
    if (event.touches.length !== 1) return;
    const touch = event.touches[0];
    swipe.current = { x: touch.clientX, y: touch.clientY, active: true, horizontal: null };
    startPress();
  };

  const onSwipeMove = (event: React.TouchEvent) => {
    const state = swipe.current;
    if (!state.active) return;
    const touch = event.touches[0];
    const dx = touch.clientX - state.x;
    const dy = touch.clientY - state.y;

    // Decide once per gesture whether this is a horizontal swipe or a scroll.
    // Vertical wins ties, so scrolling never gets hijacked.
    if (state.horizontal === null) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      state.horizontal = Math.abs(dx) > Math.abs(dy) * 1.5 && dx * swipeDir > 0;
      if (state.horizontal) {
        cancelPress();
        setDragging(true);
      }
    }
    if (!state.horizontal) return;

    // Resistance: the bubble follows at roughly half speed and stops at MAX_DRAG.
    const next = swipeDir * Math.min(MAX_DRAG, Math.abs(dx) * 0.55);
    dragRef.current = next;
    setDragX(next);

    const nextArmed = Math.abs(next) >= SWIPE_THRESHOLD;
    if (nextArmed !== armedRef.current) {
      armedRef.current = nextArmed;
      setArmed(nextArmed);
      if (nextArmed && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(10);
      }
    }
  };

  const onSwipeEnd = () => {
    const state = swipe.current;
    const shouldReply = state.horizontal === true && Math.abs(dragRef.current) >= SWIPE_THRESHOLD;
    resetSwipe();
    cancelPress();
    if (shouldReply) onReply(message);
  };

  const startPress = () => {
    if (interactionsDisabled) return;
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
    pressTimer.current = window.setTimeout(() => setMenuOpen(true), 450);
  };
  const cancelPress = () => {
    if (pressTimer.current) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  };

  return (
    <div
      className={cn('group flex w-full items-end gap-1.5', isOwn ? 'flex-row-reverse' : 'flex-row')}
    >
      <div
        className={cn(
          'relative flex min-w-0 max-w-[85%] flex-col md:max-w-[75%]',
          isOwn ? 'items-end' : 'items-start',
        )}
      >
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-full bg-muted p-1.5 transition-opacity duration-150',
            isOwn ? 'right-1' : 'left-1',
          )}
          style={{ opacity: Math.min(1, Math.abs(dragX) / SWIPE_THRESHOLD) }}
        >
          <Reply className={cn('h-4 w-4', armed ? 'text-primary' : 'text-muted-foreground')} />
        </span>
        {showSender && !isOwn && (
          <span className="mb-1 px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">
            {senderName}
          </span>
        )}

        <div
          onTouchStart={onSwipeStart}
          onTouchEnd={onSwipeEnd}
          onTouchMove={onSwipeMove}
          onTouchCancel={resetSwipe}
          style={{
            transform: dragX ? `translateX(${dragX}px)` : undefined,
            transition: dragging ? 'none' : 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          onContextMenu={(event) => {
            event.preventDefault();
            if (!interactionsDisabled) {
              setMenuOpen(true);
            }
          }}
          className={cn(
            'w-full rounded-2xl px-3.5 py-2 text-sm shadow-sm transition-shadow duration-200 hover:shadow-md',
            isOwn
              ? 'rounded-br-md bg-primary text-primary-foreground shadow-primary/20'
              : 'rounded-bl-md border border-border bg-card text-card-foreground shadow-black/5',
          )}
        >
          {movementId && (
            <MovementReplyContext
              movementId={movementId}
              conversationId={message.conversation_id}
              isOwn={isOwn}
              onOpen={onOpenMovement}
            />
          )}

          {reply && (
            <button
              type="button"
              data-reply-target={reply.id}
              disabled={reply.unavailable}
              aria-label={
                reply.unavailable
                  ? 'Original message unavailable'
                  : `Go to ${reply.senderName}'s message`
              }
              onClick={(event) => {
                // The bubble itself opens the action menu on click and on
                // context menu, so the quote must not let the event through.
                event.stopPropagation();
                event.preventDefault();
                if (reply.unavailable) return;
                onJumpToReply?.(reply.id);
              }}
              onContextMenu={(event) => event.stopPropagation()}
              className={cn(
                'mb-2 block w-full rounded-md border-l-2 px-2 py-1 text-left text-xs transition-colors',
                isOwn
                  ? 'border-primary-foreground/50 bg-primary-foreground/10 hover:bg-primary-foreground/20'
                  : 'border-accent bg-muted hover:bg-muted/70',
                reply.unavailable && 'cursor-default opacity-70 hover:bg-transparent',
              )}
            >
              <p className={cn('font-semibold', isOwn ? 'text-primary-foreground' : 'text-accent')}>
                {reply.senderName}
              </p>
              <p
                className={cn(
                  'truncate',
                  isOwn ? 'text-primary-foreground/80' : 'text-muted-foreground',
                  reply.unavailable && 'italic',
                )}
              >
                {reply.unavailable
                  ? 'Original message unavailable'
                  : (reply.text ?? TYPE_LABEL[reply.type])}
              </p>
            </button>
          )}

          {isPeek && !message.deleted_for_everyone && (
            <div className="mb-1.5">
              <ViewOnceCard
                messageId={message.id}
                conversationId={message.conversation_id}
                msgType={message.msg_type}
                meta={meta}
                isOwn={isOwn}
                senderName={senderName}
                currentUserId={currentUserId}
              />
            </div>
          )}

          {meta?.p2p && (
            <div className="mb-1.5">
              <LocalFileMessage
                messageId={message.id}
                name={meta.name ?? 'File'}
                mime={meta.mime ?? ''}
                size={meta.size ?? 0}
                isOwn={isOwn}
              />
            </div>
          )}

          {hasMedia && message.media_path && (
            <div className="mb-1.5">
              <EncryptedMedia
                conversationId={message.conversation_id}
                path={message.media_path}
                iv={meta?.iv ?? ''}
                mime={meta?.mime ?? null}
                name={meta?.name ?? null}
                size={meta?.size ?? null}
              />
            </div>
          )}

          {isLocation && !message.deleted_for_everyone && (
            <div className="mb-1.5">
              <LocationMessageBubble
                messageId={message.id}
                conversationId={message.conversation_id}
                ciphertext={message.ciphertext}
                iv={message.iv}
                isOwn={isOwn}
              />
            </div>
          )}

          {message.deleted_for_everyone ? (
            <p
              className={cn(
                'flex items-center gap-1.5 text-xs italic',
                isOwn ? 'text-primary-foreground/70' : 'text-muted-foreground',
              )}
            >
              <Ban className="h-3 w-3 shrink-0" />
              {(message.deleted_by ? message.deleted_by === currentUserId : isOwn)
                ? 'This message has been deleted by you'
                : 'This message was deleted'}
            </p>
          ) : keyUnavailable ? (
            <p
              className={cn(
                'flex items-center gap-1.5 text-xs italic',
                isOwn ? 'text-primary-foreground/70' : 'text-muted-foreground',
              )}
            >
              <Timer className="h-3 w-3 shrink-0" />
              Waiting for the encryption key on this device
            </p>
          ) : (
            showText &&
            (emojiMatch ? (
              <EmojiMessage emojis={emojiMatch} isOwn={isOwn} animate={animateEmoji} />
            ) : (
              <>
                <LinkifiedText text={body} isOwn={isOwn} />
                {previewLink && <LinkPreviewCard link={previewLink} isOwn={isOwn} />}
              </>
            ))
          )}

          <div
            className={cn(
              'mt-1 flex items-center justify-end gap-1.5 text-[10px]',
              isOwn ? 'text-primary-foreground/70' : 'text-muted-foreground',
            )}
          >
            {message.expires_at && (
              <DisappearingBadge
                expiresAt={message.expires_at}
                createdAt={message.created_at}
                isOwn={isOwn}
                onExpired={onExpired}
              />
            )}
            <span>{clockTime(message.created_at)}</span>
            {message.edited_at && <span className="italic opacity-70">Edited</span>}
            {isOwn && (
              <span aria-label={`Message ${receipt}`}>
                {receipt === 'sent' && (
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5 fill-current opacity-60">
                    <path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                  </svg>
                )}
                {receipt === 'delivered' && (
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5 fill-current opacity-60">
                    <path d="M18 7l-1.41-1.41-6.34 6.34 1.41 1.41L18 7zm4.24-1.41L11.66 16.17 7.48 12l-1.41 1.41L11.66 19l12-12-1.42-1.41z" />
                  </svg>
                )}
                {receipt === 'read' && (
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className="h-3.5 w-3.5 origin-center fill-[#a855f7] text-[#a855f7] animate-in fade-in zoom-in-50 duration-200 ease-out"
                  >
                    <path d="M18 7l-1.41-1.41-6.34 6.34 1.41 1.41L18 7zm4.24-1.41L11.66 16.17 7.48 12l-1.41 1.41L11.66 19l12-12-1.42-1.41z" />
                  </svg>
                )}
              </span>
            )}
          </div>
        </div>

        {reactionEntries.length > 0 && (
          <div className={cn('mt-1 flex flex-wrap gap-1', isOwn ? 'justify-end' : 'justify-start')}>
            {reactionEntries.map(([emoji, entry]) => {
              const pulse = reactionPulse?.[`${message.id}:${emoji}`] ?? 0;
              return (
                <ReactionPill
                  // Pulse is part of the key so a repeat reaction remounts the
                  // pill and replays the animation instead of staying static.
                  key={`${emoji}-${pulse}`}
                  emoji={emoji}
                  count={entry.count}
                  mine={entry.mine}
                  messageId={message.id}
                  pulse={pulse}
                  onReact={onReact}
                />
              );
            })}
          </div>
        )}
      </div>

      <DropdownMenu
        open={menuOpen && !interactionsDisabled}
        onOpenChange={(open) => {
          if (!interactionsDisabled) {
            setMenuOpen(open);
          } else {
            setMenuOpen(false);
          }
        }}
      >
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Message actions"
            className={cn(
              'mb-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-opacity hover:bg-muted hover:text-foreground md:h-8 md:w-8',
              menuOpen ? 'opacity-100' : 'opacity-100 md:opacity-0 md:group-hover:opacity-100',
            )}
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align={isOwn ? 'end' : 'start'} className="w-56">
          <div className="flex items-center justify-between gap-0.5 px-1.5 py-1">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  onReact(message.id, emoji);
                  setMenuOpen(false);
                }}
                className="rounded-md p-1.5 text-lg leading-none transition-colors hover:bg-muted"
                aria-label={`React with ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => onReply(message)}>
            <CornerUpLeft className="mr-2 h-4 w-4" />
            Reply
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onPin?.(message)}>
            {isPinned ? (
              <PinOff className="mr-2 h-4 w-4" />
            ) : (
              <Pin className="mr-2 h-4 w-4" />
            )}
            {isPinned ? 'Unpin message' : 'Pin message'}
          </DropdownMenuItem>
          {showText && (
            <DropdownMenuItem onSelect={() => onCopy(body)}>
              <Copy className="mr-2 h-4 w-4" />
              Copy text
            </DropdownMenuItem>
          )}
          {showText && (
            <DropdownMenuItem onSelect={() => onForward(message, body)}>
              <Forward className="mr-2 h-4 w-4" />
              Forward
            </DropdownMenuItem>
          )}
          {onShare && !message.deleted_for_everyone && !isPeek && (
            <DropdownMenuItem onSelect={() => onShare(message, body)}>
              <Share2 className="mr-2 h-4 w-4" />
              Share
            </DropdownMenuItem>
          )}
          {onShareToMovements && canShareToMovements && (
            <DropdownMenuItem onSelect={() => onShareToMovements(message, body)}>
              <CircleDot className="mr-2 h-4 w-4" />
              Share to Movements
            </DropdownMenuItem>
          )}
          {(isOwn || !message.deleted_for_everyone) && (
            <>
              <DropdownMenuSeparator />
              {isOwn && canEdit && (
                <DropdownMenuItem onSelect={() => onEdit?.(message)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit message
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onSelect={() => onDelete(message)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete message
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function sameReply(a: ReplyPreview | null | undefined, b: ReplyPreview | null | undefined): boolean {
  if (!a || !b) return !a && !b;
  return (
    a.id === b.id &&
    a.text === b.text &&
    a.senderName === b.senderName &&
    a.type === b.type &&
    a.unavailable === b.unavailable
  );
}

function sameReactions(a: MessageReaction[], b: MessageReaction[]): boolean {
  return a === b || (a.length === b.length && a.every((row, index) => row === b[index]));
}

/**
 * Redrawn only when something it shows has changed. The chat passes handlers
 * that always reach its latest state, so functions are not compared.
 */
export const MessageBubble = memo(MessageBubbleView, (prev, next) => {
  for (const key of Object.keys(next) as (keyof MessageBubbleProps)[]) {
    if (typeof next[key] === 'function' && typeof prev[key] === 'function') continue;
    if (key === 'reply') {
      if (!sameReply(prev.reply, next.reply)) return false;
    } else if (key === 'reactions') {
      if (!sameReactions(prev.reactions, next.reactions)) return false;
    } else if (!Object.is(prev[key], next[key])) return false;
  }
  return true;
});
