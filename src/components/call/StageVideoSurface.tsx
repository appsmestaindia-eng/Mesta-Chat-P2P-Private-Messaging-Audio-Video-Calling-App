import { Loader2, VideoOff, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { disableAutoPip, enableAutoPip } from '@/lib/callPip';
import { cn } from '@/lib/utils';

export interface StageVideoItem {
  id: string;
  name: string;
  avatarUrl: string | null;
  stream: MediaStream | null;
  cameraOff: boolean;
  muted?: boolean;
  speaking?: boolean;
  reconnecting?: boolean;
  isSelf?: boolean;
  /** A shared screen: shown whole, never cropped. */
  isScreen?: boolean;
}

function initials(name: string): string {
  return (name ?? '')
    .split(' ')
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

/**
 * A persistent video renderer that attaches its stream via an effect.
 *
 * It never remounts when swapping regions; only its container changes size.
 * Keeping the <video> element stable avoids the flicker, black frame, and track
 * pause that happen when an element is torn down and re-created.
 */
export function StageVideoSurface({
  item,
  muted = false,
  compact = false,
  autoPip = false,
  fit,
  className,
}: {
  item: StageVideoItem;
  muted?: boolean;
  compact?: boolean;
  /** Ask the browser to promote this video when the page hides. */
  autoPip?: boolean;
  /**
   * Override the object-fit. The desktop portrait stage contains, so a
   * landscape camera feed is letterboxed instead of losing the top of a head.
   * Left undefined, the compact rule below applies unchanged.
   */
  fit?: 'cover' | 'contain';
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.srcObject !== item.stream) {
      el.srcObject = item.stream;
    }
    if (item.stream) {
      el.play().catch(() => {});
    }
  }, [item.stream]);

  // Auto-PiP is a request to the browser, not a guarantee. It only applies to a
  // remote video track; the local self-view is never promoted.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (autoPip) enableAutoPip(el);
    else disableAutoPip(el);
  }, [autoPip]);

  const [ready, setReady] = useState(false);

  // Readiness is polled from videoWidth instead of trusted from loadeddata.
  // On Android WebView loadeddata often fires before the listener is attached,
  // which left `ready` false forever and hid every remote tile behind an avatar.
  useEffect(() => {
    const el = ref.current;
    setReady(false);
    if (!el || !item.stream) return;
    const check = () => {
      if (el.videoWidth > 0 && el.videoHeight > 0) {
        setReady(true);
      } else {
        el.play().catch(() => {});
      }
    };
    check();
    const timer = window.setInterval(check, 400);
    return () => window.clearInterval(timer);
  }, [item.stream]);

  const showAvatar = item.cameraOff || !item.stream || !ready;

  return (
    <div className={cn('relative h-full w-full overflow-hidden bg-call', className)}>
      <video
        ref={ref}
        autoPlay
        playsInline
        muted={muted || item.isSelf}
        onLoadedData={() => setReady(true)}
        onEmptied={() => setReady(false)}
        className={cn(
          // The primary stage fills the screen, so it covers rather than
          // letterboxes. Compact tiles keep contain: a 100px thumbnail cropped
          // to fill is worse than a small letterboxed one.
          fit === 'contain' || item.isScreen
            ? 'object-contain'
            : fit === 'cover'
              ? 'object-cover'
              : compact
                ? 'object-contain'
                : 'object-cover',
          'h-full w-full transition-opacity duration-200',
          showAvatar ? 'opacity-0' : 'opacity-100',
          item.isSelf && 'scale-x-[-1]',
        )}
      />

      {showAvatar && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-call p-2 text-center select-none text-call-foreground">
          {item.avatarUrl ? (
            <img
              src={item.avatarUrl}
              alt={item.name}
              className={cn(
                'rounded-full object-cover border border-call-foreground/20',
                compact ? 'h-10 w-10' : 'h-20 w-20 md:h-28 md:w-28',
              )}
            />
          ) : (
            <span
              className={cn(
                'flex items-center justify-center rounded-full bg-call-foreground/15 font-bold text-call-foreground',
                compact ? 'h-10 w-10 text-xs' : 'h-20 w-20 text-2xl md:h-28 md:w-28 md:text-3xl',
              )}
            >
              {initials(item.name) || 'M'}
            </span>
          )}
          <p
            className={cn(
              'max-w-full truncate font-medium text-call-foreground',
              compact ? 'text-[11px]' : 'text-sm md:text-base',
            )}
          >
            {item.name}
            {item.isSelf && <span className="text-call-foreground/70"> (you)</span>}
          </p>
          {!compact && (
            <span className="flex items-center gap-1.5 text-xs text-call-foreground/70">
              {item.cameraOff ? (
                <>
                  <VideoOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Camera is off
                </>
              ) : !ready ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                  Starting camera…
                </>
              ) : (
                'Connecting video…'
              )}
            </span>
          )}
        </div>
      )}

      {item.reconnecting && (
        <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full border border-call-foreground/20 bg-call/90 px-2 py-0.5 text-[10px] font-medium text-call-foreground">
          <WifiOff className="h-3 w-3" />
          Reconnecting
        </span>
      )}
    </div>
  );
}
