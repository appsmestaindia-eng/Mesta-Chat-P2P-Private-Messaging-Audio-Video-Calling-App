import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Download, FileText, HardDriveDownload, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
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
import { cn } from '@/lib/utils';
import { deleteLocalFile, getLocalFile, subscribeLocalFiles } from '@/lib/localFiles';
import { getTransferByMessage, isRunning, percentOf, subscribeTransfers } from '@/lib/transferStore';
import type { ActiveTransfer } from '@/lib/transferStore';
import { saveLocalBlob } from '@/lib/nativeBridge';
import { ImageViewer } from '@/components/chat/ImageViewer';
import { Progress } from '@/components/ui/progress';
import {
  acquireLocalUrl,
  flushLocalUrl,
  releaseLocalUrl,
  setLocalUrlPlaying,
} from '@/lib/localFileUrls';

type Kind = 'image' | 'video' | 'audio' | 'pdf' | 'other';

function kindOf(mime: string, name: string): Kind {
  const type = mime.toLowerCase();
  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('video/')) return 'video';
  if (type.startsWith('audio/')) return 'audio';
  if (type === 'application/pdf' || name.toLowerCase().endsWith('.pdf')) return 'pdf';
  return 'other';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[unit]}`;
}

interface Props {
  messageId: string;
  name: string;
  mime: string;
  size: number;
  isOwn: boolean;
}

/**
 * Renders a file that was received over a direct P2P transfer and stored on
 * this device. The blob never leaves IndexedDB until the user downloads it.
 */
export function LocalFileMessage({ messageId, name, mime, size, isOwn }: Props) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [url, setUrl] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [transfer, setTransfer] = useState<ActiveTransfer | null>(() =>
    getTransferByMessage(messageId),
  );
  const [viewerOpen, setViewerOpen] = useState(false);
  const blobRef = useRef<Blob | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadPct, setDownloadPct] = useState(0);
  const heldRef = useRef(false);
  const kind = kindOf(mime, name);

  // The message is created by the sender before the bytes arrive, so this
  // component can mount while the write is still in flight. Re-read whenever
  // the store reports a change for this message, and whenever the page comes
  // back into view.
  useEffect(() => {
    const bump = () => setReloadKey((key) => key + 1);
    const unsubscribe = subscribeLocalFiles((id) => {
      if (id === messageId) bump();
    });
    const onVisible = () => {
      if (document.visibilityState === 'visible') bump();
    };
    window.addEventListener('pageshow', bump);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      unsubscribe();
      window.removeEventListener('pageshow', bump);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [messageId]);

  // A transfer for this message may still be running. Track it so the card can
  // show real progress instead of an empty bubble.
  useEffect(() => {
    const sync = () => setTransfer(getTransferByMessage(messageId));
    sync();
    return subscribeTransfers(sync);
  }, [messageId]);

  useEffect(() => {
    let active = true;
    // No reset to 'loading' here: a re-check after a save must not flash the
    // spinner over a card that is about to become a preview.
    getLocalFile(messageId)
      .then((record) => {
        if (!active) return;
        if (!record) {
          setStatus('missing');
          return;
        }
        blobRef.current = record.blob;
        const objectUrl = acquireLocalUrl(messageId, record.blob);
        heldRef.current = true;
        setUrl(objectUrl);
        setStatus('ready');
      })
      .catch(() => {
        // Storage itself failed — that is not the same as "the file is not
        // here", and telling the user it is missing would be wrong.
        if (active) setStatus('error');
      });
    return () => {
      active = false;
      if (heldRef.current) {
        heldRef.current = false;
        releaseLocalUrl(messageId);
        flushLocalUrl(messageId);
      }
    };
  }, [messageId, reloadKey]);

  const download = useCallback(async () => {
    const record = await getLocalFile(messageId);
    if (!record) return;
    setDownloading(true);
    setDownloadPct(0);
    try {
      const outcome = await saveLocalBlob(record.blob, name, record.mime, (sent, total) => {
        setDownloadPct(total > 0 ? Math.round((sent / total) * 100) : 0);
      });
      if (outcome.kind === 'native') {
        toast.success(`Saved to ${outcome.location}`);
      } else if (outcome.kind === 'failed') {
        toast.error(outcome.message);
      }
    } finally {
      setDownloading(false);
      setDownloadPct(0);
    }
  }, [messageId, name]);

  const remove = async () => {
    setDeleting(true);
    try {
      await deleteLocalFile(messageId);
      if (heldRef.current) {
        heldRef.current = false;
        releaseLocalUrl(messageId);
        flushLocalUrl(messageId);
      }
      setUrl(null);
      setStatus('missing');
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  const onPlay = () => setLocalUrlPlaying(messageId, true);
  const onStop = () => {
    setLocalUrlPlaying(messageId, false);
    flushLocalUrl(messageId);
  };

  if (status === 'loading') {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Opening local copy…
      </div>
    );
  }

  if (transfer && isRunning(transfer)) {
    const pct = percentOf(transfer);
    const label =
      transfer.phase === 'verifying'
        ? 'Verifying the file…'
        : transfer.phase === 'connecting'
          ? 'Connecting to the sender…'
          : transfer.phase === 'reconnecting'
            ? 'Reconnecting…'
            : transfer.phase === 'paused'
              ? 'Paused'
              : 'Receiving…';
    return (
      <div className="rounded-lg border border-border bg-muted/40 p-3">
        <div className="flex items-start gap-2">
          <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-primary" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground text-pretty">
              Please wait, we&apos;re processing your file…
            </p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {name} · {formatBytes(size)}
            </p>
            <div className="mt-2 space-y-1">
              <Progress value={pct} className="h-1.5" />
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{label}</span>
                <span>{pct}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="rounded-lg border border-border bg-muted/40 p-3">
        <div className="flex items-start gap-2">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">Local storage unavailable</p>
            <p className="mt-0.5 text-xs text-muted-foreground text-pretty">
              This device could not read its local file store. The file may still be here — try
              reloading the app.
            </p>
            <p className="mt-1 truncate text-xs text-muted-foreground">
              {name} · {formatBytes(size)}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'missing' && isOwn) {
    // The sender never stores a copy of their own file — it is already on their
    // device. Saying "not stored here" would be false.
    return (
      <div className="flex items-center gap-2 rounded-lg border border-primary-foreground/30 bg-primary-foreground/10 p-2.5">
        <FileText className="h-5 w-5 shrink-0 text-primary-foreground/80" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-primary-foreground">{name}</p>
          <p className="text-xs text-primary-foreground/70">
            Sent from this device · {formatBytes(size)}
          </p>
        </div>
      </div>
    );
  }

  if (status === 'missing' || !url) {
    return (
      <div className="rounded-lg border border-border bg-muted/40 p-3">
        <div className="flex items-start gap-2">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">Not stored on this device</p>
            <p className="mt-0.5 text-xs text-muted-foreground text-pretty">
              This file was received on another device. Direct transfers are stored only where they
              were accepted, so it cannot be opened here.
            </p>
            <p className="mt-1 truncate text-xs text-muted-foreground">
              {name} · {formatBytes(size)}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {kind === 'image' && (
        <button
          type="button"
          onClick={() => setViewerOpen(true)}
          aria-label={`Open ${name} full screen`}
          className="block w-full overflow-hidden rounded-lg"
        >
          <img
            src={url}
            alt={name}
            className="max-h-80 w-full rounded-lg object-cover"
            loading="lazy"
          />
        </button>
      )}

      {kind === 'video' && (
        <video
          src={url}
          controls
          playsInline
          preload="metadata"
          className="max-h-80 w-full rounded-lg bg-black"
          onPlay={onPlay}
          onPause={onStop}
          onEnded={onStop}
        />
      )}

      {kind === 'audio' && (
        <audio
          src={url}
          controls
          preload="metadata"
          className="w-full"
          onPlay={onPlay}
          onPause={onStop}
          onEnded={onStop}
        />
      )}

      {kind === 'pdf' && (
        <div className="overflow-hidden rounded-lg border border-border bg-background">
          <iframe src={url} title={name} className="h-64 w-full" />
        </div>
      )}

      {kind === 'other' && (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background/60 p-2.5">
          <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">{name}</p>
            <p className="text-xs text-muted-foreground">
              {mime || 'Unknown type'} · {formatBytes(size)}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={isOwn ? 'ghost' : 'secondary'}
          className={cn(
            'h-8 gap-1.5 px-2.5 text-xs',
            isOwn && 'border border-primary-foreground/40 text-primary-foreground hover:bg-primary-foreground/10',
          )}
          onClick={() => void download()}
          disabled={downloading}
        >
          {downloading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
          {downloading ? `Saving ${downloadPct}%` : 'Download'}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className={cn(
            'h-8 gap-1.5 px-2.5 text-xs',
            isOwn
              ? 'border border-primary-foreground/40 text-primary-foreground hover:bg-primary-foreground/10'
              : 'text-muted-foreground hover:text-foreground',
          )}
          onClick={() => setConfirmDelete(true)}
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete local copy
        </Button>
      </div>

      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
        <HardDriveDownload className="h-3 w-3 shrink-0" />
        Stored on this device only
      </p>

      {kind === 'image' && (
        <ImageViewer
          open={viewerOpen}
          images={[{ src: url, name, mime, blob: blobRef.current }]}
          onClose={() => setViewerOpen(false)}
        />
      )}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete the local copy?</AlertDialogTitle>
            <AlertDialogDescription className="text-pretty">
              This removes the file from this device only. The chat message stays, and the other
              person keeps their own copy. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Keep it</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={(event) => {
                event.preventDefault();
                void remove();
              }}
            >
              {deleting ? 'Deleting…' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
