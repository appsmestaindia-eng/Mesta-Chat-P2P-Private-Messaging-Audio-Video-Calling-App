import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/db/supabase';
import {
  fetchPeekStatus,
  hasViewedPeek,
  isViewOnceExpired,
  openPeek,
  peekTypeLabel,
  purgeExpiredPeeks,
  revokePeek,
  viewOnceExpiryLabel,
  type PeekContent,
  type PeekStatusRow,
} from '@/services/peek';
import { ViewOnceViewer } from './ViewOnceViewer';
import type { MediaMeta, MessageType } from '@/types/types';
import { cn } from '@/lib/utils';

interface ViewOnceCardProps {
  messageId: string;
  conversationId: string;
  msgType: MessageType;
  meta: MediaMeta | null;
  isOwn: boolean;
  senderName: string;
  currentUserId: string;
}

type RecipientState = 'checking' | 'unopened' | 'opened' | 'revoked' | 'blocked';

function formatSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Maps the server's refusal codes onto something a person can act on. */
function describeOpenError(message: string): { text: string; blocked: boolean } {
  if (message.includes('ALREADY_OPENED')) {
    return { text: 'This View Once message was already opened on another device.', blocked: true };
  }
  if (message.includes('EXPIRED')) {
    return { text: 'This View Once message expired before it was opened.', blocked: true };
  }
  if (message.includes('REVOKED')) {
    return { text: 'The sender cancelled this View Once message before it was opened.', blocked: true };
  }
  if (message.includes('NOT_A_MEMBER')) {
    return { text: 'You are no longer part of this conversation.', blocked: true };
  }
  if (message.includes('NOT_FOUND')) {
    return { text: 'This View Once message is no longer available.', blocked: true };
  }
  if (message.includes('MEDIA_UNAVAILABLE')) {
    return { text: 'The file could not be prepared. Ask the sender to send it again.', blocked: true };
  }
  return { text: message || 'The View Once message could not be opened.', blocked: false };
}

export function ViewOnceCard({
  messageId,
  conversationId,
  msgType,
  meta,
  isOwn,
  senderName,
  currentUserId,
}: ViewOnceCardProps) {
  const [state, setState] = useState<RecipientState>(isOwn ? 'unopened' : 'checking');
  const [opening, setOpening] = useState(false);
  const [content, setContent] = useState<PeekContent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<PeekStatusRow[]>([]);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const contentRef = useRef<PeekContent | null>(null);

  const typeLabel = peekTypeLabel(msgType);
  const sizeLabel = formatSize(meta?.size);
  const expiresAt = meta?.peekExpiresAt ?? null;
  const expired = isViewOnceExpired(expiresAt, now);
  const expiryLabel = viewOnceExpiryLabel(expiresAt, now);

  // The countdown only has to be roughly right, so a slow tick is enough.
  useEffect(() => {
    if (!expiresAt) return;
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  // Sweeps anything whose timer ran out unread. Throttled inside the service, so
  // every card on screen can ask without hammering the function.
  useEffect(() => {
    void purgeExpiredPeeks();
  }, []);

  const refreshStatus = useCallback(async () => {
    if (!isOwn) return;
    try {
      setStatus(await fetchPeekStatus(messageId));
    } catch {
      // A status read failing must never break the thread.
    }
  }, [isOwn, messageId]);

  // Recipients learn their own state from peek_views, which they are allowed to
  // read for themselves only.
  useEffect(() => {
    if (isOwn) return;
    let alive = true;
    void hasViewedPeek(messageId).then((viewed) => {
      if (alive) setState(viewed ? 'opened' : 'unopened');
    });
    return () => {
      alive = false;
    };
  }, [isOwn, messageId]);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  // The sender watches the same rows the server writes, so "Viewed" appears
  // without a refresh.
  useEffect(() => {
    if (!isOwn) return;
    const channel = supabase
      .channel(`peek-views-${messageId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'peek_views', filter: `message_id=eq.${messageId}` },
        () => void refreshStatus(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [isOwn, messageId, refreshStatus]);

  const releaseContent = useCallback(() => {
    const current = contentRef.current;
    if (current?.url) URL.revokeObjectURL(current.url);
    contentRef.current = null;
    setContent(null);
  }, []);

  useEffect(() => () => releaseContent(), [releaseContent]);

  const handleOpen = async () => {
    if (opening || state !== 'unopened' || expired) return;
    setOpening(true);
    setError(null);
    try {
      const next = await openPeek(messageId, conversationId);
      contentRef.current = next;
      setContent(next);
      // The server has already recorded the view; the card must not offer a
      // second tap even if the viewer is closed immediately.
      setState('opened');
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      const described = describeOpenError(message);
      setError(described.text);
      if (described.blocked) setState('blocked');
    } finally {
      setOpening(false);
    }
  };

  const handleCloseViewer = () => {
    releaseContent();
    setState('opened');
  };

  const handleRevoke = async () => {
    if (!confirmRevoke) {
      setConfirmRevoke(true);
      return;
    }
    setRevoking(true);
    try {
      await revokePeek(messageId);
      setState('revoked');
      toast.success('View Once cancelled. Nobody can open it now.');
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      toast.error(
        message.includes('ALREADY_VIEWED')
          ? 'Someone already opened this View Once message, so it cannot be cancelled.'
          : 'The View Once message could not be cancelled.',
      );
      void refreshStatus();
    } finally {
      setRevoking(false);
      setConfirmRevoke(false);
    }
  };

  const viewedCount = status.filter((row) => row.viewed_at).length;
  const totalRecipients = status.length;
  const allViewed = totalRecipients > 0 && viewedCount === totalRecipients;

  const shell = cn(
    'w-full rounded-xl border px-3 py-2.5 text-left transition-colors',
    isOwn
      ? 'border-primary-foreground/25 bg-primary-foreground/10'
      : 'border-border bg-card',
  );
  const titleColor = isOwn ? 'text-primary-foreground' : 'text-foreground';
  const mutedColor = isOwn ? 'text-primary-foreground/70' : 'text-muted-foreground';
  const iconShell = isOwn ? 'bg-primary-foreground/15 text-primary-foreground' : 'bg-accent/10 text-accent';

  const header = (
    <div className="flex items-center gap-2.5">
      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full', iconShell)}>
        <Eye className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate text-sm font-semibold', titleColor)}>View Once</span>
        <span className={cn('block truncate text-[11px]', mutedColor)}>
          {[typeLabel, sizeLabel].filter(Boolean).join(' · ')}
        </span>
      </span>
    </div>
  );

  // ---- Sender view -------------------------------------------------------
  if (isOwn) {
    const cancelled = state === 'revoked';
    return (
      <div className={shell}>
        {header}
        <div className={cn('mt-2 flex items-center gap-1.5 text-[11px]', mutedColor)}>
          {cancelled ? (
            <>
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              Cancelled — nobody can open this
            </>
          ) : allViewed ? (
            <>
              <Eye className="h-3.5 w-3.5 shrink-0" />
              Viewed by everyone
            </>
          ) : viewedCount > 0 ? (
            <>
              <Eye className="h-3.5 w-3.5 shrink-0" />
              Viewed by {viewedCount} of {totalRecipients}
            </>
          ) : expired ? (
            <>
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              Expired — nobody opened it
            </>
          ) : (
            <>
              <EyeOff className="h-3.5 w-3.5 shrink-0" />
              Not yet viewed
              {expiryLabel ? ` · ${expiryLabel}` : ''}
            </>
          )}
        </div>
        {!cancelled && !expired && viewedCount === 0 && (
          <button
            type="button"
            onClick={() => void handleRevoke()}
            disabled={revoking}
            className={cn(
              'mt-2 inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium transition-colors',
              isOwn
                ? 'border-primary-foreground/40 text-primary-foreground hover:bg-primary-foreground/10'
                : 'border-border text-foreground hover:bg-muted',
            )}
          >
            {revoking ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
            {confirmRevoke ? 'Tap again to cancel' : 'Cancel View Once'}
          </button>
        )}
      </div>
    );
  }

  // ---- Recipient view ----------------------------------------------------
  const spent = state === 'opened' || state === 'blocked';
  const unavailable = spent || expired;

  return (
    <>
      <button
        type="button"
        onClick={() => void handleOpen()}
        disabled={unavailable || opening || state === 'checking'}
        className={cn(shell, unavailable ? 'cursor-default opacity-80' : 'hover:bg-muted/60')}
      >
        {header}
        <div className={cn('mt-2 flex items-center gap-1.5 text-[11px] font-medium', mutedColor)}>
          {opening ? (
            <>
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              Opening…
            </>
          ) : state === 'checking' ? (
            <>
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              Checking…
            </>
          ) : state === 'opened' ? (
            <>
              <EyeOff className="h-3.5 w-3.5 shrink-0" />
              Opened — this View Once is used
            </>
          ) : expired ? (
            <>
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              Expired — never opened
            </>
          ) : state === 'blocked' ? (
            <>
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              No longer available
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5 shrink-0" />
              Tap to view once
              {expiryLabel ? ` · ${expiryLabel}` : ''}
            </>
          )}
        </div>
        {error && (
          <span className={cn('mt-1.5 flex items-start gap-1.5 text-[11px]', mutedColor)}>
            <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
            {error}
          </span>
        )}
      </button>

      {content && (
        <ViewOnceViewer
          content={content}
          msgType={msgType}
          senderName={senderName}
          onClose={handleCloseViewer}
        />
      )}
    </>
  );
}
