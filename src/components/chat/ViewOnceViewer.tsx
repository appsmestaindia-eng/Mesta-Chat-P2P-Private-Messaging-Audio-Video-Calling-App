import { useBackCloses } from '@/hooks/useBackCloses';
import { useEffect, useRef, useState } from 'react';
import { Download, FileText, Pause, Play, ShieldCheck, ShieldOff, X } from 'lucide-react';
import { setSecureMode, secureModeSupported } from '@/lib/mestaSecure';
import { peekTypeLabel, type PeekContent } from '@/services/peek';
import type { MessageType } from '@/types/types';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { saveWithStatus } from '@/lib/saveWithStatus';

interface ViewOnceViewerProps {
  content: PeekContent;
  msgType: MessageType;
  senderName: string;
  onClose: () => void;
}

function formatSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTime(total: number): string {
  if (!Number.isFinite(total) || total < 0) return '0:00';
  const minutes = Math.floor(total / 60);
  const seconds = Math.floor(total % 60);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function VoicePlayer({ url }: { url: string }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    void audio.play();
    setPlaying(true);
  };

  return (
    <div className="flex w-full max-w-sm items-center gap-3 rounded-2xl bg-white/10 px-4 py-3">
      <audio
        ref={audioRef}
        src={url}
        onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onEnded={() => {
          setPlaying(false);
          setCurrent(0);
        }}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? 'Pause voice message' : 'Play voice message'}
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-black transition-transform active:scale-95"
      >
        {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/25">
          <div
            className="h-full rounded-full bg-white transition-[width] duration-150"
            style={{ width: duration > 0 ? `${Math.min(100, (current / duration) * 100)}%` : '0%' }}
          />
        </div>
        <p className="mt-1.5 text-xs tabular-nums text-white/70">
          {formatTime(current)} / {formatTime(duration)}
        </p>
      </div>
    </div>
  );
}

/**
 * The one-time surface. Everything it shows lives in memory only: the object URL
 * is revoked and the blob dropped the moment the viewer closes, so nothing is
 * left behind for the history list to reopen.
 */
export function ViewOnceViewer({ content, msgType, senderName, onClose }: ViewOnceViewerProps) {
  useBackCloses(true, onClose);
  const [captureBlocked] = useState(() => secureModeSupported());

  // Native capture block for as long as the content is on screen.
  useEffect(() => {
    setSecureMode(true);
    return () => setSecureMode(false);
  }, []);

  // Escape closes, but only through the same path as the button so the caller
  // always learns the message is spent.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const meta = content.meta;
  const isDocument = msgType === 'document';

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-black">
      <div className="flex shrink-0 items-center gap-3 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">View Once</p>
          <p className="truncate text-xs text-white/60">
            {peekTypeLabel(msgType)} from {senderName}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close and finish viewing"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden px-4">
        {msgType === 'text' && (
          <p className="max-h-full w-full max-w-lg overflow-y-auto whitespace-pre-wrap break-words text-center text-lg leading-relaxed text-white">
            {content.text}
          </p>
        )}

        {msgType === 'voice' && content.url && <VoicePlayer url={content.url} />}

        {msgType === 'image' && content.url && (
          <img
            src={content.url}
            alt="View Once photo"
            className="max-h-full max-w-full rounded-lg object-contain"
          />
        )}

        {msgType === 'video' && content.url && (
          <video
            src={content.url}
            controls
            autoPlay
            playsInline
            className="max-h-full w-full max-w-3xl rounded-lg bg-black"
          />
        )}

        {isDocument && (
          <div className="w-full max-w-sm rounded-2xl bg-white/10 p-5 text-center">
            <FileText className="mx-auto h-10 w-10 text-white/80" />
            <p className="mt-3 truncate text-sm font-semibold text-white">
              {meta?.name ?? 'Attached file'}
            </p>
            <p className="mt-1 text-xs text-white/60">
              {[meta?.mime, formatSize(meta?.size)].filter(Boolean).join(' · ') || 'File'}
            </p>
            {content.url && (
              <button
                type="button"
                onClick={() => {
                  void fetch(content.url!)
                    .then((response) => response.blob())
                    .then((blob) =>
                      saveWithStatus(blob, meta?.name ?? 'view-once-file', meta?.mime ?? blob.type),
                    )
                    .catch(() => toast.error('The file could not be saved.'));
                }}
                className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-black transition-opacity hover:opacity-90"
              >
                <Download className="h-4 w-4" />
                Save file
              </button>
            )}
          </div>
        )}
      </div>

      <div className="shrink-0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto flex max-w-lg flex-col gap-3">
          <div className="flex items-start gap-2 rounded-lg bg-white/10 px-3 py-2">
            {captureBlocked ? (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-white/80" />
            ) : (
              <ShieldOff className="mt-0.5 h-4 w-4 shrink-0 text-white/80" />
            )}
            <p className="text-[11px] leading-relaxed text-white/70">
              {captureBlocked
                ? 'Screen capture is blocked while this View Once message is open. Recording with another camera is still possible.'
                : 'This browser cannot block screen capture. Avoid screenshots and screen recording — they are not prevented here.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={cn(
              'h-12 w-full rounded-full bg-white text-sm font-semibold text-black',
              'transition-transform active:scale-[0.99]',
            )}
          >
            Done — this View Once message is now used
          </button>
        </div>
      </div>
    </div>
  );
}
