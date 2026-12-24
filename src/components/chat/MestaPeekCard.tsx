import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, Lock, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/db/supabase';
import {
  fetchPeekStatus,
  hasViewedPeek,
  openPeek,
  peekTypeLabel,
  revokePeek,
  type PeekContent,
  type PeekStatusRow,
} from '@/services/peek';
import { MestaPeekViewer } from './MestaPeekViewer';
import type { MediaMeta, MessageType } from '@/types/types';
import { cn } from '@/lib/utils';

interface MestaPeekCardProps {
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
    return { text: 'This Peek was already opened on another device.', blocked: true };
  }
  if (message.includes('REVOKED')) {
    return { text: 'The sender cancelled this Peek before it was opened.', blocked: true };
  }
  if (message.includes('NOT_A_MEMBER')) {
    return { text: 'You are no longer part of this conversation.', blocked: true };
  }
  if (message.includes('MEDIA_UNAVAILABLE')) {
    return { text: 'The file could not be prepared. Ask the sender to send it again.', blocked: true };
  }
  return { text: message || 'The Peek could not be opened.', blocked: false };
}

export function MestaPeekCard({
  messageId,
  conversationId,
  msgType,
  meta,
  isOwn,
  senderName,
  currentUserId,
}: MestaPeekCardProps) {
  const [state, setState] = useState<RecipientState>(isOwn ? 'unopened' : 'checking');
  const [opening, setOpening] = useState(false);
  const [content, setContent] = useState<PeekContent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<PeekStatusRow[]>([]);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const contentRef = useRef<PeekContent | null>(null);

  const typeLabel = peekTypeLabel(msgType);
  const sizeLabel = formatSize(meta?.size);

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
    if (opening || state !== 'unopened') return;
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
      toast.success('Peek cancelled. Nobody can open it now.');
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      toast.error(
        message.includes('ALREADY_VIEWED')
          ? 'Someone already opened this Peek, so it cannot be cancelled.'
          : 'The Peek could not be cancelled.',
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
        <Lock className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate text-sm font-semibold', titleColor)}>Mesta Peek</span>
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
          ) : (
            <>
              <EyeOff className="h-3.5 w-3.5 shrink-0" />
              Not yet viewed
            </>
          )}
        </div>
        {!cancelled && viewedCount === 0 && (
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
            {confirmRevoke ? 'Tap again to cancel' : 'Cancel Peek'}
          </button>
        )}
      </div>
    );
  }

  // ---- Recipient view ----------------------------------------------------
  const spent = state === 'opened' || state === 'blocked';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleOpen()}
        disabled={spent || opening || state === 'checking'}
        className={cn(shell, spent ? 'cursor-default opacity-80' : 'hover:bg-muted/60')}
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
              Opened — this Peek is used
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
        <MestaPeekViewer
          content={content}
          msgType={msgType}
          senderName={senderName}
          onClose={handleCloseViewer}
        />
      )}
    </>
  );
}
