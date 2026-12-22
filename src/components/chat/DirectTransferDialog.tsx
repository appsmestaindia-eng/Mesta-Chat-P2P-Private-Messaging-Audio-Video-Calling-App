import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Download,
  FileText,
  ImageIcon,
  Loader2,
  Minimize2,
  Pause,
  Play,
  ShieldCheck,
  Video,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { P2PTransfer } from '@/lib/p2pTransfer';
import type { TransferProgress } from '@/lib/p2pTransfer';
import { createFileTransfer, sendMessage, updateFileTransfer } from '@/services/api';
import type { FileTransfer } from '@/services/api';
import { encryptMessage } from '@/lib/e2ee';
import { saveLocalFile } from '@/lib/localFiles';
import {
  applyProgress,
  registerTransfer,
  setMinimized,
  updateTransfer,
} from '@/lib/transferStore';
import type { MessageType } from '@/types/types';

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

type Phase =
  | 'consent'
  | 'connecting'
  | 'transferring'
  | 'paused'
  | 'reconnecting'
  | 'verifying'
  | 'completed'
  | 'failed';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: 'sender' | 'receiver';
  conversationId: string;
  userId: string;
  peerId: string;
  /** Sender only — one or more files, transferred in the order given. */
  files?: File[] | null;
  /** Receiver only — the pending row created by the sender. */
  transfer?: FileTransfer | null;
  onFinished?: () => void;
}

export default function DirectTransferDialog({
  open,
  onOpenChange,
  role,
  conversationId,
  userId,
  peerId,
  files,
  transfer,
  onFinished,
}: Props) {
  const [phase, setPhase] = useState<Phase>('consent');
  const [progress, setProgress] = useState<TransferProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedBlob, setSavedBlob] = useState<Blob | null>(null);
  const engineRef = useRef<P2PTransfer | null>(null);
  const transferIdRef = useRef<string | null>(transfer?.id ?? null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [index, setIndex] = useState(0);

  const queue = role === 'sender' ? (files ?? []) : [];
  const file = queue[index] ?? null;
  const total = queue.length;
  const remainingBytes = queue.slice(index).reduce((sum, f) => sum + f.size, 0);

  // A local preview of exactly what is about to be sent. The receiver has no
  // bytes yet, so they see the file's identity instead.
  useEffect(() => {
    if (!file || !(file.type.startsWith('image/') || file.type.startsWith('video/'))) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const fileName = role === 'sender' ? file?.name : transfer?.file_name;
  const fileSize = role === 'sender' ? (file?.size ?? 0) : (transfer?.file_size ?? 0);
  const mimeType = role === 'sender' ? (file?.type ?? '') : (transfer?.mime_type ?? '');

  useEffect(() => {
    if (!open) {
      // Closing or minimizing must not kill a running transfer — the store owns
      // the engine now and the dock keeps showing it.
      setPhase('consent');
      setProgress(null);
      setError(null);
      setSavedBlob(null);
      setIndex(0);
      transferIdRef.current = transfer?.id ?? null;
    }
  }, [open, transfer?.id]);

  // Move to the next file in the queue without closing the dialog.
  const advance = () => {
    engineRef.current?.cancel();
    engineRef.current = null;
    transferIdRef.current = null;
    setPhase('consent');
    setProgress(null);
    setError(null);
    setSavedBlob(null);
    setIndex((current) => current + 1);
  };

  const start = useCallback(async () => {
    setPhase('connecting');
    setError(null);

    try {
      let transferId = transferIdRef.current;

      if (role === 'sender') {
        if (!file) throw new Error('The file is no longer available.');
        const mime = file.type || 'application/octet-stream';
        const msgType: MessageType = mime.startsWith('image/')
          ? 'image'
          : mime.startsWith('video/')
            ? 'video'
            : mime.startsWith('audio/')
              ? 'voice'
              : 'document';
        // The message is created first so the receiver has a stable id to hang
        // the local copy on. It carries no media_path: the bytes never reach
        // Storage, they travel over the data channel.
        const { ciphertext, iv } = await encryptMessage(conversationId, '');
        const row = await sendMessage({
          conversation_id: conversationId,
          ciphertext,
          iv,
          msg_type: msgType,
          media_meta: { p2p: true, name: file.name, mime, size: file.size },
        });
        transferId = await createFileTransfer({
          conversationId,
          senderId: userId,
          recipientId: peerId,
          fileName: file.name,
          fileSize: file.size,
          mimeType: mime,
          messageId: row.id,
        });
        transferIdRef.current = transferId;
      } else {
        if (!transferId) throw new Error('This transfer is no longer available.');
        await updateFileTransfer(transferId, { status: 'accepted' });
      }

      // The receiver writes straight into IndexedDB, so Accept starts the
      // transfer immediately instead of opening a save dialog first.
      const sink = undefined;

      const engine = new P2PTransfer({
        transferId,
        conversationId,
        role,
        file: file ?? undefined,
        sink,
        onProgress: (next) => {
          setProgress(next);
          applyProgress(transferId, next);
          if (next.state === 'transferring') setPhase('transferring');
          if (next.state === 'paused') setPhase('paused');
          if (next.state === 'reconnecting') setPhase('reconnecting');
          if (next.state === 'verifying') setPhase('verifying');
        },
        onComplete: ({ blob, sha256 }) => {
          // The write must finish before the dialog closes. Closing first lets
          // the chat render the message while IndexedDB is still empty, which
          // is what produced a false "Not stored on this device".
          void (async () => {
            if (role === 'receiver' && blob) {
              const expected = Number(fileSize);
              if (Number.isFinite(expected) && expected > 0 && blob.size !== expected) {
                setPhase('failed');
                setError('The received file is incomplete. Ask the sender to try again.');
                return;
              }
              const messageId = transfer?.message_id ?? null;
              if (!messageId) {
                setPhase('failed');
                setError(
                  'This transfer is not linked to a chat message, so the file cannot be shown. Ask the sender to send it again.',
                );
                return;
              }
              try {
                await saveLocalFile({
                  messageId,
                  conversationId,
                  senderId: peerId,
                  name: fileName ?? 'file',
                  mime: mimeType || 'application/octet-stream',
                  size: blob.size,
                  sha256,
                  receivedAt: Date.now(),
                  blob,
                });
              } catch (err) {
                setPhase('failed');
                setError(
                  err instanceof Error
                    ? err.message
                    : 'The file could not be stored on this device.',
                );
                return;
              }
            }
            setPhase('completed');
            setSavedBlob(blob);
            updateTransfer(transferId, { phase: 'completed', engine: null });
            onFinished?.();
          })();
        },
        onError: (message) => {
          setPhase('failed');
          setError(message);
          updateTransfer(transferId, { phase: 'failed', error: message, engine: null });
        },
      });

      engineRef.current = engine;
      registerTransfer({
        id: transferId,
        messageId: role === 'receiver' ? (transfer?.message_id ?? null) : null,
        conversationId,
        role,
        fileName: fileName ?? 'file',
        fileSize,
        mime: mimeType,
        phase: 'connecting',
        bytes: 0,
        total: fileSize,
        speed: 0,
        relay: false,
        minimized: false,
        startedAt: Date.now(),
        engine,
      });
      await engine.start();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setPhase('consent');
        return;
      }
      setPhase('failed');
      setError(err instanceof Error ? err.message : 'The transfer could not be started.');
    }
  }, [conversationId, file, fileName, onFinished, peerId, role, transfer, userId]);

  const decline = async () => {
    if (role === 'receiver' && transferIdRef.current) {
      await updateFileTransfer(transferIdRef.current, { status: 'declined' }).catch(() => undefined);
    }
    onOpenChange(false);
  };

  const download = () => {
    if (!savedBlob) return;
    const url = URL.createObjectURL(savedBlob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName ?? 'mesta-file';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const percent = progress && progress.total > 0 ? Math.min(100, (progress.bytes / progress.total) * 100) : 0;
  const busy =
    phase === 'connecting' ||
    phase === 'transferring' ||
    phase === 'reconnecting' ||
    phase === 'verifying';

  return (
    <Dialog open={open} onOpenChange={(next) => (busy ? undefined : onOpenChange(next))}>
      <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-balance">
            <ShieldCheck className="h-5 w-5 shrink-0 text-primary" />
            Secure Direct Transfer
          </DialogTitle>
          <DialogDescription className="text-pretty">
            This file will be transferred directly between devices using end-to-end encryption. Both
            users must remain online. MestaChat does not permanently store this file.
          </DialogDescription>
          {total > 1 && (
            <p className="text-xs font-medium text-primary">
              File {index + 1} of {total} · {formatBytes(remainingBytes)} left in this queue
            </p>
          )}
        </DialogHeader>

        {busy && transferIdRef.current && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="absolute right-3 top-3 h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => {
              const id = transferIdRef.current;
              if (id) setMinimized(id, true);
              onOpenChange(false);
            }}
          >
            <Minimize2 className="h-3.5 w-3.5" />
            Minimize
          </Button>
        )}

        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/40 p-3">
            {previewUrl && mimeType.startsWith('video/') ? (
              <video
                src={previewUrl}
                className="h-16 w-16 shrink-0 rounded-md bg-background object-cover"
                muted
                playsInline
                preload="metadata"
              />
            ) : previewUrl ? (
              <img
                src={previewUrl}
                alt={fileName ?? 'File preview'}
                className="h-16 w-16 shrink-0 rounded-md bg-background object-cover"
              />
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                {mimeType.startsWith('image/') ? (
                  <ImageIcon className="h-6 w-6" />
                ) : mimeType.startsWith('video/') ? (
                  <Video className="h-6 w-6" />
                ) : (
                  <FileText className="h-6 w-6" />
                )}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{fileName}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {formatBytes(fileSize)}
                {mimeType ? ` · ${mimeType}` : ''}
                {role === 'receiver' && ' · waiting for your approval'}
              </p>
              <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                <BadgeCheck className="h-3 w-3 shrink-0" />
                100% original quality · no compression
              </p>
            </div>
          </div>

          {phase === 'consent' && (
            <p className="text-xs text-muted-foreground">
              {role === 'sender'
                ? 'The recipient must accept before any data leaves this device. If they are offline, nothing is uploaded to our servers. The file is sent byte-for-byte — nothing is resized, re-encoded or compressed, and a SHA-256 checksum proves it arrived intact.'
                : 'Accepting starts the transfer immediately. The file is stored on this device only, and you can preview it in the chat as soon as it arrives. Nothing is uploaded to our servers.'}
            </p>
          )}

          {(phase === 'connecting' ||
            phase === 'transferring' ||
            phase === 'paused' ||
            phase === 'reconnecting' ||
            phase === 'verifying') && (
            <div className="space-y-2">
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-300"
                  style={{ width: `${phase === 'verifying' ? 100 : percent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {phase === 'connecting' && 'Establishing a direct connection…'}
                  {phase === 'reconnecting' && 'Connection dropped — reconnecting…'}
                  {phase === 'verifying' && 'Verifying SHA-256 checksum…'}
                  {(phase === 'transferring' || phase === 'paused') &&
                    `${formatBytes(progress?.bytes ?? 0)} of ${formatBytes(progress?.total ?? fileSize)}`}
                </span>
                <span>
                  {phase === 'transferring' && progress && progress.speed > 0
                    ? `${formatBytes(progress.speed)}/s`
                    : phase === 'paused'
                      ? 'Paused'
                      : ''}
                </span>
              </div>
              {phase === 'reconnecting' && (
                <p className="text-xs text-muted-foreground">
                  The transfer will resume from the last confirmed chunk — nothing already received is
                  sent again.
                </p>
              )}
              {progress?.relay && (
                <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  A direct path was not possible, so this transfer is relayed through TURN. It is still
                  end-to-end encrypted and still not stored on our servers.
                </p>
              )}
            </div>
          )}

          {phase === 'completed' && (
            <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">Transfer complete</p>
                <p className="text-xs text-muted-foreground">
                  The SHA-256 checksum matched, so the file arrived intact — at its original quality,
                  with no compression.
                </p>
              </div>
            </div>
          )}

          {phase === 'failed' && error && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <p className="text-xs text-destructive">{error}</p>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          {phase === 'consent' && (
            <>
              <Button variant="outline" onClick={() => void decline()}>
                Decline
              </Button>
              <Button onClick={() => void start()}>Accept</Button>
            </>
          )}

          {phase === 'connecting' && (
            <span className="inline-flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Connecting
            </span>
          )}

          {(phase === 'transferring' || phase === 'paused') && (
            <>
              <Button
                variant="outline"
                onClick={() => {
                  if (phase === 'paused') engineRef.current?.resume();
                  else engineRef.current?.pause();
                }}
              >
                {phase === 'paused' ? (
                  <>
                    <Play className="mr-2 h-4 w-4" />
                    Resume
                  </>
                ) : (
                  <>
                    <Pause className="mr-2 h-4 w-4" />
                    Pause
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  void engineRef.current?.cancel();
                  onOpenChange(false);
                }}
              >
                <X className="mr-2 h-4 w-4" />
                Cancel
              </Button>
            </>
          )}

          {phase === 'reconnecting' && (
            <span className="inline-flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Reconnecting
            </span>
          )}

          {phase === 'verifying' && (
            <span className="inline-flex h-10 items-center gap-2 rounded-md border border-border px-4 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Verifying
            </span>
          )}

          {phase === 'completed' && (
            <>
              {savedBlob && (
                <Button variant="outline" onClick={download}>
                  <Download className="mr-2 h-4 w-4" />
                  Save file
                </Button>
              )}
              {index + 1 < total ? (
                <Button onClick={advance}>Next file ({index + 2} of {total})</Button>
              ) : (
                <Button onClick={() => onOpenChange(false)}>Done</Button>
              )}
            </>
          )}

          {phase === 'failed' && (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button
                onClick={() => {
                  setPhase('consent');
                  setError(null);
                  setProgress(null);
                }}
              >
                Retry
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
