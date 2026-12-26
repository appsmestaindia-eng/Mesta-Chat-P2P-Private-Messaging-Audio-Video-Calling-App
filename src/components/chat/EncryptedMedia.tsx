import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Download, FileText, Loader2, Lock, Mic, Play } from 'lucide-react';
import { downloadEncryptedMedia } from '@/services/storage';
import { saveWithStatus } from '@/lib/saveWithStatus';
import { SaveFileButton } from '@/components/chat/SaveFileButton';
import { ImageViewer } from '@/components/chat/ImageViewer';
import { cn } from '@/lib/utils';

type MediaKind = 'image' | 'video' | 'audio' | 'document';

interface EncryptedMediaProps {
  conversationId: string;
  path: string;
  iv: string;
  mime?: string | null;
  name?: string | null;
  size?: number | null;
  className?: string;
}

function kindOf(mime: string | null | undefined): MediaKind {
  if (mime?.startsWith('image/')) return 'image';
  if (mime?.startsWith('video/')) return 'video';
  if (mime?.startsWith('audio/')) return 'audio';
  return 'document';
}

function formatSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function loadLabel(kind: MediaKind): string {
  if (kind === 'image') return 'Tap to load photo';
  if (kind === 'video') return 'Tap to load video';
  if (kind === 'audio') return 'Tap to load voice message';
  return 'Tap to load file';
}

function KindIcon({ kind, className }: { kind: MediaKind; className?: string }) {
  if (kind === 'image') return <Lock className={className} />;
  if (kind === 'video') return <Play className={className} />;
  if (kind === 'audio') return <Mic className={className} />;
  return <FileText className={className} />;
}

/**
 * Downloads ciphertext from storage, decrypts it with the conversation key and
 * exposes the plaintext through a short-lived object URL.
 */
export function EncryptedMedia({
  conversationId,
  path,
  iv,
  mime,
  name,
  size,
  className,
}: EncryptedMediaProps) {
  const kind = kindOf(mime);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [percent, setPercent] = useState<number | null>(null);
  const [saving, setSaving] = useState<number | null>(null);
  const urlRef = useRef<string | null>(null);
  const blobRef = useRef<Blob | null>(null);
  const autoOpenRef = useRef(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const revoke = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
  }, []);

  useEffect(() => {
    revoke();
    blobRef.current = null;
    setUrl(null);
    setStatus('idle');
    setError(null);
    setViewerOpen(false);
  }, [path, iv, revoke]);

  useEffect(() => () => revoke(), [revoke]);

  const load = async () => {
    if (!iv) {
      setStatus('error');
      setError('This file has no decryption key.');
      return;
    }
    setStatus('loading');
    setPercent(null);
    setError(null);
    try {
      const blob = await downloadEncryptedMedia(conversationId, path, iv, undefined, (value) => {
        if (mountedRef.current) setPercent(value);
      });
      const typed = new Blob([blob], { type: mime || 'application/octet-stream' });
      const next = URL.createObjectURL(typed);
      if (!mountedRef.current) {
        URL.revokeObjectURL(next);
        return;
      }
      revoke();
      urlRef.current = next;
      blobRef.current = typed;
      setUrl(next);
      setStatus('ready');
      // The user asked for this photo by tapping it, so show it full screen
      // rather than making them tap a second time.
      if (autoOpenRef.current && kind === 'image') {
        autoOpenRef.current = false;
        setViewerOpen(true);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setStatus('error');
      setError(
        message === 'KEY_UNAVAILABLE'
          ? 'Waiting for the encryption key on this device.'
          : message || 'This file could not be decrypted.',
      );
    }
  };

  if (status === 'error') {
    return (
      <div className={cn('flex flex-col gap-2 rounded-lg bg-secondary p-3 text-secondary-foreground', className)}>
        <div className="flex items-start gap-2">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="text-xs leading-relaxed">{error}</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="self-start rounded-md border border-border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-muted"
        >
          Try again
        </button>
      </div>
    );
  }

  if (status === 'loading') {
    return (
      <div className={cn('flex items-center gap-2 rounded-lg bg-secondary p-3 text-secondary-foreground', className)}>
        <Loader2 className="h-4 w-4 animate-spin" />
        <span className="text-xs">
          {percent !== null && percent < 100 ? `Downloading ${percent}%` : 'Decrypting…'}
        </span>
      </div>
    );
  }

  if (status === 'ready' && url) {
    if (kind === 'image') {
      return (
        <>
          <button
            type="button"
            onClick={() => setViewerOpen(true)}
            aria-label={`Open ${name ?? 'photo'} full screen`}
            className={cn('block w-full overflow-hidden rounded-lg', className)}
          >
            <img
              src={url}
              alt={name ?? 'Encrypted image'}
              className="max-h-72 w-full object-cover"
              loading="lazy"
            />
          </button>
          <ImageViewer
            open={viewerOpen}
            images={[{ src: url, name: name ?? 'photo.jpg', mime, blob: blobRef.current }]}
            onClose={() => setViewerOpen(false)}
          />
        </>
      );
    }
    if (kind === 'video') {
      return (
        <div>
          <video
            src={url}
            controls
            controlsList="nodownload"
            playsInline
            className={cn('max-h-72 w-full rounded-lg bg-secondary', className)}
          />
          <SaveFileButton blob={blobRef.current} name={name ?? 'video'} mime={mime ?? 'video/mp4'} />
        </div>
      );
    }
    if (kind === 'audio') {
      return (
        <div>
          <audio
            src={url}
            controls
            controlsList="nodownload"
            className={cn('w-full min-w-[200px]', className)}
          />
          <SaveFileButton blob={blobRef.current} name={name ?? 'audio'} mime={mime ?? 'audio/mpeg'} />
        </div>
      );
    }
    return (
      <button
        type="button"
        disabled={saving !== null}
        onClick={() => {
          const blob = blobRef.current;
          if (!blob) return;
          setSaving(0);
          void saveWithStatus(blob, name ?? 'encrypted-file', blob.type, setSaving).then(() =>
            setSaving(null),
          );
        }}
        className={cn(
          'flex items-center gap-2 rounded-lg bg-secondary px-3 py-2 text-secondary-foreground transition-colors hover:bg-muted',
          className,
        )}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span className="truncate text-xs font-medium">
          {saving !== null ? `Saving ${saving}%` : name ?? 'Download file'}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        autoOpenRef.current = kind === 'image';
        void load();
      }}
      className={cn(
        'flex w-full items-center gap-2 rounded-lg bg-secondary px-3 py-2.5 text-left text-secondary-foreground transition-colors hover:bg-muted',
        className,
      )}
    >
      <KindIcon kind={kind} className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-medium">
          {kind === 'document' ? name ?? loadLabel(kind) : loadLabel(kind)}
        </span>
        {kind === 'document' && formatSize(size) && (
          <span className="block text-[11px] opacity-70">{formatSize(size)}</span>
        )}
      </span>
    </button>
  );
}
