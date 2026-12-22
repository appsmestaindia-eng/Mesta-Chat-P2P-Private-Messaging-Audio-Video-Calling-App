import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Loader2, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { encryptMessage } from '@/lib/e2ee';
import { createStory } from '@/services/api';
import { downloadEncryptedMedia, uploadEncryptedMedia } from '@/services/storage';
import type { Message } from '@/types/types';

interface ShareToMovementsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  message: Message | null;
  /** Decrypted text of the message, when it has any. */
  body: string;
  conversationId: string;
  userId: string;
}

type MediaKind = 'image' | 'video' | null;

function mediaKindOf(message: Message | null): MediaKind {
  if (!message) return null;
  if (message.msg_type === 'image' || message.msg_type === 'gif') return 'image';
  if (message.msg_type === 'video') return 'video';
  return null;
}

export function ShareToMovementsDialog({
  open,
  onOpenChange,
  message,
  body,
  conversationId,
  userId,
}: ShareToMovementsDialogProps) {
  const [caption, setCaption] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const publishingRef = useRef(false);

  const kind = mediaKindOf(message);
  const mediaPath = message?.media_path ?? null;
  const mediaIv = (message?.media_meta as { iv?: string } | null)?.iv ?? null;

  useEffect(() => {
    if (!open) {
      setCaption('');
      setProgress(0);
      setPreviewError(null);
      return;
    }
    if (!kind || !mediaPath || !mediaIv) return;
    let cancelled = false;
    let url: string | null = null;
    downloadEncryptedMedia(conversationId, mediaPath, mediaIv)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setPreviewUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPreviewError('This media could not be loaded for preview.');
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
      setPreviewUrl(null);
    };
  }, [open, kind, mediaPath, mediaIv, conversationId]);

  const publish = async () => {
    if (!message || publishingRef.current) return;
    publishingRef.current = true;
    setPublishing(true);
    setProgress(10);
    try {
      const text = caption.trim() || body.trim();
      const { ciphertext, iv } = await encryptMessage(conversationId, text);
      let uploadedPath: string | null = null;
      let mediaMeta: Record<string, unknown> = { conversation_id: conversationId };

      if (kind && mediaPath && mediaIv) {
        setProgress(30);
        const blob = await downloadEncryptedMedia(conversationId, mediaPath, mediaIv);
        const ext = kind === 'video' ? 'webm' : 'jpg';
        const file = new File([blob], `movement-${Date.now()}.${ext}`, {
          type: blob.type || (kind === 'video' ? 'video/webm' : 'image/jpeg'),
        });
        const uploaded = await uploadEncryptedMedia(conversationId, userId, file, {});
        uploadedPath = uploaded.path;
        mediaMeta = { ...uploaded.meta, conversation_id: conversationId, kind };
        setProgress(75);
      }

      await createStory({
        ciphertext,
        iv,
        media_path: uploadedPath,
        media_meta: mediaMeta as never,
      });
      setProgress(100);
      toast.success('Shared to Movements. It expires in 24 hours.');
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not share to Movements.');
    } finally {
      publishingRef.current = false;
      setPublishing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !publishing && onOpenChange(next)}>
      <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-balance">Share to Movements</DialogTitle>
          <DialogDescription className="text-pretty">
            Your movement is visible for 24 hours. The original chat and sender are not shown.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-muted/40 p-3">
            {kind === 'image' ? (
              previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Movement preview"
                  className="mx-auto max-h-64 w-auto rounded-md object-contain"
                />
              ) : (
                <div className="flex h-40 items-center justify-center">
                  {previewError ? (
                    <p className="text-sm text-destructive">{previewError}</p>
                  ) : (
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  )}
                </div>
              )
            ) : kind === 'video' ? (
              previewUrl ? (
                <video
                  src={previewUrl}
                  controls
                  className="mx-auto max-h-64 w-full rounded-md bg-black object-contain"
                />
              ) : (
                <div className="flex h-40 items-center justify-center">
                  {previewError ? (
                    <p className="text-sm text-destructive">{previewError}</p>
                  ) : (
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  )}
                </div>
              )
            ) : (
              <p className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words text-sm">
                {body || 'No text'}
              </p>
            )}
          </div>

          <Textarea
            value={caption}
            onChange={(event) => setCaption(event.target.value)}
            placeholder="Add a caption (optional)"
            rows={3}
            maxLength={500}
            disabled={publishing}
            className="px-2"
          />

          {publishing ? <Progress value={progress} /> : null}

          <div className="flex flex-col gap-2 md:flex-row md:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={publishing}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Button>
            <Button type="button" onClick={() => void publish()} disabled={publishing}>
              {publishing ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Send className="mr-2 h-4 w-4" />
              )}
              Share to Movements
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
