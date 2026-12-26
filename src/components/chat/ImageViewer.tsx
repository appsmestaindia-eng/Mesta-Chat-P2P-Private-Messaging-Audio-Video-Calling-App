import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, ChevronLeft, ChevronRight, Download, Loader2, Share2, X } from 'lucide-react';
import { saveLocalBlob } from '@/lib/nativeBridge';
import { shareItems } from '@/lib/shareItems';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export interface ViewerImage {
  src: string;
  name: string;
  mime?: string | null;
  /** The decrypted bytes, when the caller already holds them. */
  blob?: Blob | null;
}

interface Props {
  open: boolean;
  images: ViewerImage[];
  initialIndex?: number;
  onClose: () => void;
}

const MIN_SCALE = 1;
const MAX_SCALE = 5;
const SWIPE_DISTANCE = 60;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function extensionFor(mime: string | null | undefined, name: string): string {
  if (/\.[a-z0-9]{2,5}$/i.test(name)) return '';
  if (!mime) return '.jpg';
  if (mime.includes('png')) return '.png';
  if (mime.includes('webp')) return '.webp';
  if (mime.includes('gif')) return '.gif';
  if (mime.includes('heic')) return '.heic';
  return '.jpg';
}

/**
 * Full-screen viewer for decrypted images.
 *
 * The caller owns the object URL — this component never revokes it, because the
 * message bubble still needs it after the viewer closes. Only the blob it is
 * handed is used for downloads, so nothing is re-fetched or re-decrypted.
 */
export function ImageViewer({ open, images, initialIndex = 0, onClose }: Props) {
  const [index, setIndex] = useState(initialIndex);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [sharing, setSharing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadPct, setDownloadPct] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({
    startDistance: 0,
    startScale: 1,
    startX: 0,
    startY: 0,
    startOffsetX: 0,
    startOffsetY: 0,
    swiping: false,
  });
  const lastTap = useRef(0);

  const current = images[index] ?? null;
  const multiple = images.length > 1;

  const reset = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (!open) return;
    setIndex(clamp(initialIndex, 0, Math.max(0, images.length - 1)));
    reset();
    setError(null);
  }, [open, initialIndex, images.length, reset]);

  useEffect(() => {
    reset();
    setError(null);
  }, [index, reset]);

  // Screenshot and screen-recording protection for this viewer only.
  //
  // The Android shell exposes `setProfilePictureOpen`, which toggles
  // FLAG_SECURE on the window. It is switched on while the full-screen photo
  // viewer is open and off again on close, so the rest of the app keeps
  // behaving normally — a global FLAG_SECURE would black out every screen.
  useEffect(() => {
    if (!open) return;
    const bridge = (window as unknown as {
      AndroidApp?: { setProfilePictureOpen?: (open: boolean) => void };
    }).AndroidApp;
    try {
      bridge?.setProfilePictureOpen?.(true);
    } catch (err) {
      console.warn('[viewer] could not enable screenshot protection', err);
    }
    return () => {
      try {
        bridge?.setProfilePictureOpen?.(false);
      } catch (err) {
        console.warn('[viewer] could not disable screenshot protection', err);
      }
    };
  }, [open]);

  const go = useCallback(
    (delta: number) => {
      if (!multiple) return;
      setIndex((value) => clamp(value + delta, 0, images.length - 1));
    },
    [images.length, multiple],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight') go(1);
      if (event.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, go]);

  const distance = () => {
    const [a, b] = [...pointers.current.values()];
    if (!a || !b) return 0;
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  const onPointerDown = (event: React.PointerEvent) => {
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.current.size === 2) {
      gesture.current.startDistance = distance();
      gesture.current.startScale = scale;
      gesture.current.swiping = false;
      return;
    }

    gesture.current.startX = event.clientX;
    gesture.current.startY = event.clientY;
    gesture.current.startOffsetX = offset.x;
    gesture.current.startOffsetY = offset.y;
    gesture.current.swiping = scale === 1;
  };

  const onPointerMove = (event: React.PointerEvent) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.current.size === 2) {
      const start = gesture.current.startDistance;
      if (start > 0) {
        const next = clamp((distance() / start) * gesture.current.startScale, MIN_SCALE, MAX_SCALE);
        setScale(next);
        if (next === MIN_SCALE) setOffset({ x: 0, y: 0 });
      }
      return;
    }

    if (scale > 1) {
      const stage = stageRef.current;
      const limitX = stage ? (stage.clientWidth * (scale - 1)) / 2 : 0;
      const limitY = stage ? (stage.clientHeight * (scale - 1)) / 2 : 0;
      setOffset({
        x: clamp(gesture.current.startOffsetX + (event.clientX - gesture.current.startX), -limitX, limitX),
        y: clamp(gesture.current.startOffsetY + (event.clientY - gesture.current.startY), -limitY, limitY),
      });
    }
  };

  const onPointerUp = (event: React.PointerEvent) => {
    const start = pointers.current.get(event.pointerId);
    pointers.current.delete(event.pointerId);

    if (pointers.current.size === 0 && gesture.current.swiping && start) {
      const dx = event.clientX - gesture.current.startX;
      const dy = event.clientY - gesture.current.startY;
      if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dy) < 80) {
        go(dx < 0 ? 1 : -1);
      }
    }

    if (pointers.current.size === 0) {
      gesture.current.swiping = false;
      if (scale <= MIN_SCALE) setOffset({ x: 0, y: 0 });
    }
  };

  const onDoubleTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      setScale((value) => (value > 1 ? 1 : 2.5));
      setOffset({ x: 0, y: 0 });
      lastTap.current = 0;
      return;
    }
    lastTap.current = now;
  };

  const onWheel = (event: React.WheelEvent) => {
    event.preventDefault();
    setScale((value) => {
      const next = clamp(value - event.deltaY * 0.002, MIN_SCALE, MAX_SCALE);
      if (next === MIN_SCALE) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  const share = async () => {
    if (!current) return;
    setSharing(true);
    try {
      const ok = await shareItems([
        { url: current.src, name: current.name, mime: current.mime ?? undefined },
      ]);
      if (ok) return;
      // Neither the Android bridge nor the Web Share API is available. Copying
      // the link is the only remaining way to hand it on.
      await navigator.clipboard.writeText(current.src);
      toast.success('Link copied.');
    } catch {
      toast.error('Sharing is not available on this device.');
    } finally {
      setSharing(false);
    }
  };

  const download = async () => {
    if (!current) return;
    setDownloading(true);
    setDownloadPct(0);
    setError(null);
    try {
      let blob = current.blob ?? null;
      if (!blob) {
        const response = await fetch(current.src);
        if (!response.ok) throw new Error('The image could not be read.');
        blob = await response.blob();
      }
      const mime = current.mime || blob.type || 'image/jpeg';
      const name = current.name || `photo${extensionFor(mime, '')}`;
      const outcome = await saveLocalBlob(blob, name, mime, (sent, total) => {
        setDownloadPct(total > 0 ? Math.round((sent / total) * 100) : 0);
      });
      if (outcome.kind === 'failed') setError(outcome.message);
      if (outcome.kind === 'native') toast.success(`Saved to ${outcome.location}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The download failed.');
    } finally {
      setDownloading(false);
      setDownloadPct(0);
    }
  };

  if (!open || !current) return null;

  // Portalled to <body>: a message bubble can carry a transform or an
  // overflow clip, either of which would trap a fixed overlay inside it.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={current.name || 'Photo'}
      className="fixed inset-0 z-[100] flex flex-col bg-black"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 px-3 pt-[max(0.75rem,var(--inset-top))]">
        <p className="min-w-0 flex-1 truncate text-sm font-medium text-white/90">
          {current.name || 'Photo'}
          {multiple && (
            <span className="ml-2 text-xs font-normal text-white/60">
              {index + 1} / {images.length}
            </span>
          )}
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10"
        >
          <X className="h-6 w-6" />
        </button>
      </div>

      <div
        ref={stageRef}
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden touch-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
        onClick={onDoubleTap}
      >
        <img
          src={current.src}
          alt={current.name || 'Photo'}
          draggable={false}
          className="max-h-full max-w-full select-none object-contain transition-transform duration-75"
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
            touchAction: 'none',
          }}
        />

        {multiple && scale === 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={index === 0}
              aria-label="Previous image"
              className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white transition-opacity disabled:opacity-0"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              disabled={index === images.length - 1}
              aria-label="Next image"
              className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white transition-opacity disabled:opacity-0"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}
      </div>

      <div className="shrink-0 space-y-2 px-4 pb-[max(1rem,var(--inset-bottom))] pt-3">
        {error && (
          <div className="flex items-start gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs text-white/90">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="text-pretty">{error}</p>
          </div>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void download()}
            disabled={downloading}
            className={cn(
              'flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-black transition-opacity',
              downloading && 'opacity-70',
            )}
          >
            {downloading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {downloading ? `Saving ${downloadPct}%` : 'Download'}
          </button>
          <button
            type="button"
            onClick={() => void share()}
            disabled={sharing || !current}
            aria-label="Share"
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition-opacity',
              (sharing || !current) && 'opacity-70',
            )}
          >
            {sharing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default ImageViewer;
