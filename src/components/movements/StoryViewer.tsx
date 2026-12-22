import { ChevronUp, Eye, Lock, Pause, Play, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { cropRatio, normalizeDoc, OverlayLayer } from '@/components/movements/editor/core';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { preloadNeighbourhood } from '@/lib/mediaPreload';
import { cn } from '@/lib/utils';
import { guardVideoContextMenu } from '@/lib/videoContextMenu';
import type { StoryViewer as StoryViewerType } from '@/services/api';
import { avatarUrl } from '@/services/storage';
import type { Story } from '@/types/types';
import { StoryViewerSheet } from './StoryViewerSheet';

export interface ViewerItem {
  story: Story;
  caption: string;
  mediaUrl: string | null;
  kind: 'image' | 'video';
  locked: boolean;
}

interface Props {
  items: ViewerItem[];
  index: number;
  authorName: string;
  authorAvatar: string | null;
  postedLabel: string;
  isOwner?: boolean;
  viewers?: StoryViewerType[];
  loadingViewers?: boolean;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  onViewed: (storyId: string) => void;
  /** Owner only: opens the delete confirmation in the parent. */
  onDelete?: () => void;
  /** The viewer's saved preference: start clips with sound. */
  soundDefault?: boolean;
  footer?: React.ReactNode;
}

/** How long a still image stays on screen before advancing. */
const IMAGE_MS = 5000;
/** Progress repaint interval. Keeps the bar smooth without re-rendering every frame. */
const PAINT_MS = 60;
/** Press-and-hold longer than this pauses playback instead of navigating. */
const HOLD_MS = 200;
/** Movement beyond this many pixels means the gesture was a swipe, not a tap. */
const TAP_SLOP = 12;

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export default function StoryViewer({
  items,
  index,
  authorName,
  authorAvatar,
  postedLabel,
  isOwner = false,
  viewers = [],
  loadingViewers = false,
  onIndexChange,
  onClose,
  onViewed,
  onDelete,
  soundDefault = true,
  footer,
}: Props) {
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [mediaReady, setMediaReady] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [needsGesture, setNeedsGesture] = useState(false);
  const [showViewersSheet, setShowViewersSheet] = useState(false);
  // Sound follows the saved preference. If the browser refuses audible
  // autoplay we fall back to muted playback and say so in the control.
  const [muted, setMuted] = useState(!soundDefault);
  const soundTouched = useRef(false);

  useEffect(() => {
    if (!soundTouched.current) setMuted(!soundDefault);
  }, [soundDefault]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const progressRef = useRef(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const holdTimer = useRef<number | null>(null);
  const holdingRef = useRef(false);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);

  const item = items[index];
  const rawOverlay = (item?.story.media_meta as { overlay?: unknown } | null)?.overlay;
  const overlayDoc = rawOverlay ? normalizeDoc(rawOverlay) : null;
  const cropFit = overlayDoc && cropRatio(overlayDoc.crop) ? 'cover' : 'contain';

  const goNext = useCallback(() => {
    if (index < items.length - 1) onIndexChange(index + 1);
    else onClose();
  }, [index, items.length, onIndexChange, onClose]);

  const goPrev = useCallback(() => {
    if (index > 0) {
      onIndexChange(index - 1);
    } else {
      // Already on the first movement: restart it instead of doing nothing.
      progressRef.current = 0;
      setProgress(0);
      const video = videoRef.current;
      if (video) video.currentTime = 0;
    }
  }, [index, onIndexChange]);

  // Uploaded Movement video only. The guard is scoped to this element so no
  // other <video> in the app loses its native menu.
  useEffect(() => {
    const element = videoRef.current;
    if (!element || item?.kind !== 'video') return;
    return guardVideoContextMenu(element);
  }, [index, item?.kind]);

  // Every movement starts from a clean slate: no carried-over progress, no
  // stale pause, no leftover error from the previous clip.
  useEffect(() => {
    progressRef.current = 0;
    setProgress(0);
    setPaused(false);
    setMediaReady(false);
    setVideoError(false);
    setNeedsGesture(false);
  }, [index]);

  useEffect(() => {
    if (!item) return;
    onViewed(item.story.id);
  }, [item, onViewed]);

  // Progress is driven by the real media clock: images use a wall-clock timer,
  // videos read currentTime/duration so the bar always matches the clip.
  useEffect(() => {
    if (!item) return;
    let raf = 0;
    let last = performance.now();
    let lastPaint = 0;

    const tick = (now: number) => {
      const delta = now - last;
      last = now;

      if (!paused) {
        if (item.kind === 'video') {
          const video = videoRef.current;
          if (video && Number.isFinite(video.duration) && video.duration > 0) {
            progressRef.current = Math.min(1, video.currentTime / video.duration);
          }
        } else {
          // A still only starts counting down once its pixels are on screen, so
          // a slow network can never eat into the viewing time or skip ahead.
          if (mediaReady) {
            progressRef.current = Math.min(1, progressRef.current + delta / IMAGE_MS);
            if (progressRef.current >= 1) {
              setProgress(1);
              goNext();
              return;
            }
          }
        }

        if (now - lastPaint >= PAINT_MS) {
          lastPaint = now;
          setProgress(progressRef.current);
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [item, paused, goNext, mediaReady]);

  // Warm the next Movement while this one is on screen. The cache is keyed by
  // URL, so a clip that is revisited is never downloaded twice.
  useEffect(() => {
    preloadNeighbourhood(items, index);
  }, [items, index]);

  // Keep the element in sync with the paused flag. Autoplay can be refused on
  // Android when the gesture is not trusted, so surface a tap-to-play control.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || item?.kind !== 'video') return;
    if (paused) {
      video.pause();
      return;
    }
    const attempt = video.play();
    if (attempt && typeof attempt.catch === 'function') {
      attempt.catch((error: unknown) => {
        const name = (error as { name?: string } | null)?.name;
        if (name !== 'NotAllowedError') return;
        // Audible autoplay was refused. Play muted instead of showing a black
        // frame, and flip the control so it never claims sound is on.
        if (!video.muted) {
          video.muted = true;
          setMuted(true);
          void video.play().catch(() => setNeedsGesture(true));
        } else {
          setNeedsGesture(true);
        }
      });
    }
  }, [paused, index, item?.kind]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight') goNext();
      if (event.key === 'ArrowLeft') goPrev();
      if (event.key === ' ') {
        event.preventDefault();
        setPaused((value) => !value);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goNext, goPrev, onClose]);

  useEffect(
    () => () => {
      if (holdTimer.current) window.clearTimeout(holdTimer.current);
    },
    [],
  );

  const clearHold = () => {
    if (holdTimer.current) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  };

  const onZoneDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    pointerStart.current = { x: event.clientX, y: event.clientY };
    holdingRef.current = false;
    clearHold();
    holdTimer.current = window.setTimeout(() => {
      holdingRef.current = true;
      setPaused(true);
    }, HOLD_MS);
  };

  const onZoneUp = (event: React.PointerEvent<HTMLButtonElement>, direction: 'prev' | 'next') => {
    clearHold();
    const start = pointerStart.current;
    pointerStart.current = null;

    if (holdingRef.current) {
      holdingRef.current = false;
      setPaused(false);
      return;
    }
    if (!start) return;
    if (Math.abs(event.clientX - start.x) > TAP_SLOP) return;
    if (Math.abs(event.clientY - start.y) > TAP_SLOP) return;

    if (direction === 'prev') goPrev();
    else goNext();
  };

  const onZoneCancel = () => {
    clearHold();
    pointerStart.current = null;
    if (holdingRef.current) {
      holdingRef.current = false;
      setPaused(false);
    }
  };

  const resumePlayback = () => {
    setNeedsGesture(false);
    setPaused(false);
    const video = videoRef.current;
    if (video) void video.play().catch(() => undefined);
  };

  if (!item) return null;

  const hasMedia = Boolean(item.mediaUrl);

  return (
    <div
      className="fixed inset-0 z-50 select-none overflow-hidden bg-black text-white touch-manipulation"
      role="dialog"
      aria-modal="true"
      aria-label={`${authorName}'s movement`}
      onTouchStart={(event) => {
        const touch = event.touches[0];
        touchStart.current = { x: touch.clientX, y: touch.clientY };
      }}
      onTouchEnd={(event) => {
        const start = touchStart.current;
        touchStart.current = null;
        if (!start) return;
        const touch = event.changedTouches[0];
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;

        // Swipe up on your own movement opens the private audience sheet.
        if (isOwner && dy < -50 && Math.abs(dy) > Math.abs(dx)) {
          setShowViewersSheet(true);
          setPaused(true);
          return;
        }

        // Swipe down closes the sheet first, then the viewer.
        if (dy > 50 && Math.abs(dy) > Math.abs(dx)) {
          if (showViewersSheet) {
            setShowViewersSheet(false);
            setPaused(false);
          } else {
            onClose();
          }
          return;
        }

        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) {
          if (dx < 0) goNext();
          else goPrev();
        }
      }}
    >
      {/* Ambient backdrop: fills the letterbox with the media's own colours so
          the frame never reads as an empty gap. */}
      <div className="absolute inset-0 z-0" aria-hidden>
        {hasMedia && item.kind === 'image' && (
          <>
            <img
              src={item.mediaUrl ?? undefined}
              alt=""
              className="h-full w-full scale-125 object-cover opacity-40 blur-2xl"
            />
            <div className="absolute inset-0 bg-black/45" />
          </>
        )}
        {(!hasMedia || item.kind === 'video') && (
          <div className="absolute inset-0 bg-gradient-to-b from-zinc-900 via-black to-zinc-900" />
        )}
      </div>

      {/* Media stage */}
      <div className="absolute inset-0 z-10 flex items-center justify-center md:px-6 md:py-6">
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden md:h-full md:w-auto md:aspect-[9/16] md:rounded-2xl md:ring-1 md:ring-white/10">
          {hasMedia && item.kind === 'video' && (
            <video
              ref={videoRef}
              key={item.story.id}
              src={item.mediaUrl ?? undefined}
              className={cn(
                'h-full w-full transition-opacity duration-300',
                cropFit === 'cover' ? 'object-cover' : 'object-contain',
                mediaReady ? 'opacity-100' : 'opacity-0',
              )}
              playsInline
              autoPlay
              muted={muted}
              preload="auto"
              controlsList="nodownload noremoteplayback"
              disableRemotePlayback
              onContextMenu={(event) => event.preventDefault()}
              onLoadedData={() => setMediaReady(true)}
              onCanPlay={() => setMediaReady(true)}
              onError={() => {
                setVideoError(true);
                setMediaReady(true);
              }}
              onEnded={goNext}
            />
          )}

          {hasMedia && item.kind === 'image' && (
            <img
              key={item.story.id}
              src={item.mediaUrl ?? undefined}
              alt={item.caption || 'Movement'}
              className={cn(
                'h-full w-full transition-opacity duration-300',
                cropFit === 'cover' ? 'object-cover' : 'object-contain',
                mediaReady ? 'opacity-100' : 'opacity-0',
              )}
              onLoad={() => setMediaReady(true)}
              onError={() => setMediaReady(true)}
            />
          )}

          {!hasMedia && (
            <div className="flex h-full w-full items-center justify-center px-8">
              {item.locked ? (
                <div className="flex items-start gap-2 text-sm text-white/80">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>This movement is locked on this device.</span>
                </div>
              ) : (
                <p className="whitespace-pre-wrap text-balance text-center font-serif text-2xl leading-snug text-white md:text-3xl">
                  {item.caption}
                </p>
              )}
            </div>
          )}

          {videoError && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/75 px-8 text-center">
              <p className="text-sm text-white/80">This video could not be played.</p>
              <Button
                type="button"
                variant="ghost"
                className="border border-white/40 text-white hover:bg-white/10"
                onClick={goNext}
              >
                Next movement
              </Button>
            </div>
          )}

          {hasMedia && overlayDoc && <OverlayLayer doc={overlayDoc} />}

          {needsGesture && !videoError && (
            <button
              type="button"
              onClick={resumePlayback}
              aria-label="Play video"
              className="absolute inset-0 z-20 flex items-center justify-center bg-black/40"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
                <Play className="ml-0.5 h-7 w-7 text-white" />
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Tap zones: left third goes back, the rest advances. */}
      <div className="absolute inset-0 z-20 flex">
        <button
          type="button"
          aria-label="Previous movement"
          className="h-full w-[35%] focus-visible:outline-none"
          onPointerDown={onZoneDown}
          onPointerUp={(event) => onZoneUp(event, 'prev')}
          onPointerCancel={onZoneCancel}
          onPointerLeave={onZoneCancel}
        />
        <button
          type="button"
          aria-label="Next movement"
          className="h-full w-[65%] focus-visible:outline-none"
          onPointerDown={onZoneDown}
          onPointerUp={(event) => onZoneUp(event, 'next')}
          onPointerCancel={onZoneCancel}
          onPointerLeave={onZoneCancel}
        />
      </div>

      {/* Top chrome: progress + author identity */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 bg-gradient-to-b from-black/85 via-black/45 to-transparent pb-10">
        <div className="px-3 pt-[max(0.5rem,env(safe-area-inset-top))]">
          <div className="flex gap-1">
            {items.map((entry, position) => (
              <div
                key={entry.story.id}
                className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25"
              >
                <div
                  className="h-full rounded-full bg-white transition-[width] duration-100 ease-linear"
                  style={{
                    width:
                      position < index
                        ? '100%'
                        : position === index
                          ? `${Math.min(100, progress * 100)}%`
                          : '0%',
                  }}
                />
              </div>
            ))}
          </div>

          <div className="mt-3 flex items-center gap-2.5">
            <Avatar className="h-9 w-9 shrink-0 ring-2 ring-white/30">
              <AvatarImage src={avatarUrl(authorAvatar, 72) ?? undefined} alt="" />
              <AvatarFallback className="bg-white/15 text-[11px] text-white">
                {initials(authorName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold leading-tight text-white">{authorName}</p>
              <p className="truncate text-[11px] leading-tight text-white/70">{postedLabel}</p>
            </div>

            {item.kind === 'video' && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="pointer-events-auto h-10 w-10 shrink-0 text-white hover:bg-white/15"
                onClick={() => {
                  soundTouched.current = true;
                  setMuted((value) => {
                    const next = !value;
                    const video = videoRef.current;
                    if (video) {
                      video.muted = next;
                      if (!next) void video.play().catch(() => undefined);
                    }
                    return next;
                  });
                }}
                aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
                aria-pressed={!muted}
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="pointer-events-auto h-10 w-10 shrink-0 text-white hover:bg-white/15"
              onClick={() => setPaused((value) => !value)}
              aria-label={paused ? 'Resume' : 'Pause'}
            >
              {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </Button>
            {isOwner && onDelete && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="pointer-events-auto h-10 w-10 shrink-0 text-white hover:bg-white/15"
                onClick={onDelete}
                aria-label="Delete movement"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="pointer-events-auto h-10 w-10 shrink-0 text-white hover:bg-white/15"
              onClick={onClose}
              aria-label="Close movement"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </div>

      {/* Bottom chrome: caption, owner audience, reactions */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/90 via-black/55 to-transparent pt-14">
        <div className="px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {item.caption && hasMedia && (
            <p className="mb-2 max-h-24 overflow-y-auto whitespace-pre-wrap text-pretty text-center text-sm leading-relaxed text-white/95">
              {item.caption}
            </p>
          )}

          {isOwner && (
            <div className="mb-2 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setShowViewersSheet(true);
                  setPaused(true);
                }}
                className="pointer-events-auto flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                aria-label={`${viewers.length} views — open your private audience`}
              >
                <span className="flex items-center gap-1">
                  <Eye className="h-3.5 w-3.5 text-primary" />
                  <span>
                    {viewers.length} {viewers.length === 1 ? 'view' : 'views'}
                  </span>
                </span>
                <ChevronUp className="h-3.5 w-3.5 opacity-60" />
              </button>
            </div>
          )}

          {footer && <div className="pointer-events-auto">{footer}</div>}
        </div>
      </div>

      {/* Private audience sheet — owner only */}
      {isOwner && (
        <StoryViewerSheet
          open={showViewersSheet}
          onClose={() => {
            setShowViewersSheet(false);
            setPaused(false);
          }}
          viewers={viewers}
          loading={loadingViewers}
        />
      )}
    </div>
  );
}
