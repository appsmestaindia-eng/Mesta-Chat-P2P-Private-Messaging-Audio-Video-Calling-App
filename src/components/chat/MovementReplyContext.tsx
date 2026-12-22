import { ImageIcon, Loader2, Mic, Play, Quote, Reply } from 'lucide-react';
import { useEffect, useState } from 'react';
import { decryptMessage } from '@/lib/e2ee';
import { cn } from '@/lib/utils';
import { fetchMovementPreview, type MovementPreview } from '@/services/api';
import { downloadEncryptedMedia } from '@/services/storage';

const PREVIEW_TTL_MS = 60_000;
const previewCache = new Map<string, { promise: Promise<MovementPreview | null>; at: number }>();

function loadPreview(storyId: string): Promise<MovementPreview | null> {
  const cached = previewCache.get(storyId);
  if (cached && Date.now() - cached.at < PREVIEW_TTL_MS) return cached.promise;
  const promise = fetchMovementPreview(storyId).catch(() => null);
  previewCache.set(storyId, { promise, at: Date.now() });
  return promise;
}

function formatDuration(seconds: number | null): string | null {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return null;
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

interface Props {
  movementId: string;
  conversationId: string;
  isOwn: boolean;
  onOpen?: (movementId: string) => void;
}

export default function MovementReplyContext({
  movementId,
  conversationId,
  isOwn,
  onOpen,
}: Props) {
  const [preview, setPreview] = useState<MovementPreview | null>(null);
  const [thumb, setThumb] = useState<string | null>(null);
  const [caption, setCaption] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setSettled(false);
    setFailed(false);
    setThumb(null);
    setCaption(null);

    void loadPreview(movementId).then((result) => {
      if (cancelled) return;
      setPreview(result);
      setSettled(true);
    });

    return () => {
      cancelled = true;
    };
  }, [movementId, attempt]);

  // The media was encrypted with the key of the conversation the Movement was
  // published into, which is not necessarily the conversation holding the reply.
  const mediaConversationId = preview?.conversationId ?? conversationId;

  useEffect(() => {
    if (!preview || !preview.available) return;
    let cancelled = false;
    let url: string | null = null;

    if (preview.kind === 'text' || preview.kind === 'voice') {
      if (preview.captionCiphertext && preview.captionIv) {
        void decryptMessage(mediaConversationId, preview.captionCiphertext, preview.captionIv)
          .then((text) => {
            if (!cancelled) setCaption(text);
          })
          .catch(() => undefined);
      }
      return () => {
        cancelled = true;
      };
    }

    if (!preview.mediaPath || !preview.iv) {
      setFailed(true);
      return () => {
        cancelled = true;
      };
    }

    void downloadEncryptedMedia(
      mediaConversationId,
      preview.mediaPath,
      preview.iv,
      preview.mime ?? (preview.kind === 'video' ? 'video/mp4' : 'image/jpeg'),
    )
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setThumb(url);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [preview, mediaConversationId, attempt]);

  const available = Boolean(preview?.available);
  const kind = preview?.kind ?? 'image';
  const canOpen = available && Boolean(onOpen);
  const duration = formatDuration(preview?.duration ?? null);

  const title = !settled
    ? 'Loading Movement…'
    : !available
      ? 'Expired Movement'
      : kind === 'video'
        ? 'Video Movement'
        : kind === 'voice'
          ? 'Voice Movement'
          : kind === 'text'
            ? caption || 'Text Movement'
            : 'Photo Movement';

  const subtitle = !settled
    ? ' '
    : !available
      ? 'The original Movement is no longer available.'
      : failed
        ? 'Preview unavailable — tap to retry'
        : kind === 'text'
          ? 'Tap to open the original'
          : duration
            ? `${duration} · Tap to open the original`
            : 'Tap to open the original';

  return (
    <div className="mb-1.5 overflow-hidden rounded-xl border border-border/70 bg-background/70">
      <div className="flex items-center gap-1.5 px-2.5 pt-2 text-[10px] font-semibold uppercase tracking-wide text-primary">
        <Reply className="h-3 w-3 shrink-0" />
        <span className="truncate">
          {isOwn ? 'You replied to a Movement' : 'Replied to your Movement'}
        </span>
      </div>

      <button
        type="button"
        onClick={(event) => {
          // The bubble opens its action menu on click; the preview must not.
          event.stopPropagation();
          if (failed && available) {
            setFailed(false);
            setAttempt((value) => value + 1);
            return;
          }
          if (canOpen) onOpen?.(movementId);
        }}
        onContextMenu={(event) => event.stopPropagation()}
        disabled={!canOpen && !(failed && available)}
        aria-label={available ? 'Open the original Movement' : 'This Movement is no longer available'}
        className={cn(
          'mt-1.5 flex w-full items-center gap-2 px-2.5 pb-2 text-left',
          canOpen || (failed && available) ? 'cursor-pointer' : 'cursor-default',
        )}
      >
        <span className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
          {thumb ? (
            <img src={thumb} alt="" className="h-full w-full object-cover" />
          ) : !settled ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          ) : !available ? (
            <ImageIcon className="h-4 w-4 text-muted-foreground/50" />
          ) : kind === 'video' ? (
            <Play className="h-4 w-4 text-muted-foreground" />
          ) : kind === 'voice' ? (
            <Mic className="h-4 w-4 text-muted-foreground" />
          ) : kind === 'text' ? (
            <Quote className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ImageIcon className="h-4 w-4 text-muted-foreground" />
          )}
          {thumb && kind === 'video' && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/30">
              <Play className="h-4 w-4 fill-current text-white" />
            </span>
          )}
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-medium text-foreground">{title}</span>
          <span className="block truncate text-[11px] text-muted-foreground">{subtitle}</span>
        </span>
      </button>
    </div>
  );
}
