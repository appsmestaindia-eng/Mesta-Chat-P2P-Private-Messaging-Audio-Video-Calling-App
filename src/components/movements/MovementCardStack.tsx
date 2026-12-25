import { useBackCloses } from '@/hooks/useBackCloses';
import {
  ChevronDown,
  ChevronUp,
  Heart,
  Maximize2,
  MessageCircle,
  Mic,
  Minimize2,
  Loader2,
  Pause,
  Play,
  Plus,
  Volume2,
  VolumeX,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { normalizeDoc, OverlayLayer } from '@/components/movements/editor/core';
import { cn } from '@/lib/utils';

export interface CardEntry {
  id: string;
  authorId: string;
  mediaUrl: string | null;
  kind: 'image' | 'video' | 'audio' | 'text';
  caption: string;
  locked: boolean;
  hasMedia: boolean;
  /** Set when the media exists but could not be fetched or decrypted. */
  mediaError?: string | null;
  authorName: string;
  authorAvatar: string | null;
  postedLabel: string;
  segmentIndex: number;
  segmentCount: number;
  isMine: boolean;
  /** Editor composition stored with the Movement, rendered over the media. */
  overlay: ReturnType<typeof normalizeDoc> | null;
}

interface Props {
  entries: CardEntry[];
  index: number;
  onIndexChange: (next: number) => void;
  onOpen: (entry: CardEntry) => void;
  onCompose: () => void;
  onLike: (entry: CardEntry) => void;
  onReply: (entry: CardEntry) => void;
  onDelete: (entry: CardEntry) => void;
  onRetryMedia?: (id: string) => void;
  likedIds: Set<string>;
  likeBusyId: string | null;
  suspended?: boolean;
  photoDurationMs?: number;
}

const GAP = 16;
const AVATAR_SPACE = 28;
const FOOTER_H = 56;
const SLIDE_MS = 300;

/** A flick faster than this (px/ms) counts as a completed swipe. */
export const FLICK_VELOCITY = 0.55;
/** A flick still needs this much travel, so a fast tap never navigates. */
export const MIN_FLICK_DISTANCE = 28;

/**
 * One gesture, one card. Distance and velocity are both considered: a slow drag
 * must pass the distance threshold, a quick flick only needs a short travel.
 * The result is always a single step, never a jump.
 */
export function swipeDecision(input: {
  dy: number;
  velocity: number;
  threshold: number;
  canNext: boolean;
  canPrev: boolean;
}): 1 | -1 | 0 {
  const { dy, velocity, threshold, canNext, canPrev } = input;
  const distance = Math.abs(dy);
  const flick = Math.abs(velocity) >= FLICK_VELOCITY && distance >= MIN_FLICK_DISTANCE;
  const wantsNext = dy < 0 || (flick && velocity < 0);
  const wantsPrev = dy > 0 || (flick && velocity > 0);

  if (wantsNext && (dy <= -threshold || flick) && canNext) return 1;
  if (wantsPrev && (dy >= threshold || flick) && canPrev) return -1;
  return 0;
}
const MAX_CARD_W = 420;
const MAX_FULL_W = 560;
const DOUBLE_TAP_MS = 300;
const SINGLE_TAP_MS = 250;

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function progressRatio(currentTime: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  if (!Number.isFinite(currentTime) || currentTime <= 0) return 0;
  return Math.min(1, currentTime / duration);
}

/**
 * One frame for every Movement. The media box is a fixed 4:5 area derived from
 * the available width, so text, portrait, landscape and square cards are all
 * exactly the same size at the same viewport. Media is contained inside it and
 * never resizes the card.
 */
export const FRAME_ASPECT = 4 / 5;

export function cardMetrics(boxWidth: number, viewportHeight: number) {
  const cardW = Math.min(boxWidth || 360, MAX_CARD_W);
  const maxMediaH = Math.min((viewportHeight || 720) * 0.52, 520);
  const mediaH = Math.max(180, Math.min(cardW / FRAME_ASPECT, maxMediaH));
  return { cardW, mediaH, cardH: mediaH + FOOTER_H };
}

export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function movementLabel(index: number): string {
  return `Movement ${String(index + 1).padStart(2, '0')}`;
}

/**
 * Wheel geometry for one card at a given drag offset.
 * Only the active card is ever visible at rest; the neighbour in the drag
 * direction fades in as it approaches the centre.
 */
export function wheelStyle(offset: number, dy: number, step: number) {
  const progress = step > 0 ? Math.min(1, Math.abs(dy) / step) : 0;
  const incoming = dy < 0 ? 1 : -1;

  if (offset === 0) {
    return {
      y: dy,
      opacity: 1 - 0.85 * progress,
      scale: 1 - 0.05 * progress,
    };
  }
  if (offset === incoming) {
    return {
      y: offset * step + dy,
      opacity: progress,
      scale: 0.95 + 0.05 * progress,
    };
  }
  return { y: offset * step, opacity: 0, scale: 0.94 };
}

export default function MovementCardStack({
  entries,
  index,
  onIndexChange,
  onOpen,
  onCompose,
  onLike,
  onReply,
  onDelete,
  onRetryMedia,
  likedIds,
  likeBusyId,
  suspended = false,
  photoDurationMs = 5000,
}: Props) {
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [muted, setMuted] = useState(false);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [duration, setDuration] = useState(0);
  const [boxW, setBoxW] = useState(0);
  const [viewportH, setViewportH] = useState(0);
  const [viewportW, setViewportW] = useState(0);
  const [burst, setBurst] = useState(0);
  const [fullView, setFullView] = useState(false);
  useBackCloses(fullView, () => setFullView(false));

  const boxRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cardEls = useRef<Record<number, HTMLDivElement | null>>({});
  const dragStart = useRef<number | null>(null);
  const dragActive = useRef(false);
  const dragYRef = useRef(0);
  // Last pointer sample, used to derive velocity without touching React state.
  const lastMoveRef = useRef({ y: 0, t: 0, v: 0 });
  // A committed swipe must not also fire the tap handler that follows pointerup.
  const suppressTapRef = useRef(false);
  const progressRef = useRef(0);
  const pausedRef = useRef(false);
  const mutedRef = useRef(false);
  const busyRef = useRef(false);
  const wasPlayingRef = useRef(false);
  const lastTapRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);

  const indexRef = useRef(index);
  indexRef.current = index;
  const lengthRef = useRef(entries.length);
  lengthRef.current = entries.length;
  const changeRef = useRef(onIndexChange);
  changeRef.current = onIndexChange;

  // A pending single-tap timer belongs to the card that was tapped. Clearing it
  // on every card change and on every control tap is what stops a stray
  // play/pause or a cross-card double-tap like.
  const cancelPendingTap = () => {
    lastTapRef.current = 0;
    if (tapTimerRef.current) {
      window.clearTimeout(tapTimerRef.current);
      tapTimerRef.current = null;
    }
  };

  const active = entries[index] ?? null;
  const next = entries[index + 1] ?? null;
  const prev = entries[index - 1] ?? null;


  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => setBoxW(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const measure = () => {
      setViewportH(window.innerHeight);
      setViewportW(window.innerWidth);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  useEffect(() => {
    if (!fullView) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [fullView]);

  const base = cardMetrics(boxW, viewportH);
  const cardW = fullView ? Math.min(viewportW || 360, MAX_FULL_W) : base.cardW;
  const mediaH = fullView ? Math.max(220, (viewportH || 720) - 96 - FOOTER_H) : base.mediaH;
  const cardH = mediaH + FOOTER_H;
  const cardTop = fullView ? Math.max(0, ((viewportH || 720) - cardH) / 2) : AVATAR_SPACE;
  const step = cardH + GAP;
  const stepRef = useRef(step);
  stepRef.current = step;

  // Every visual change during a gesture is written straight to the DOM. React
  // state is never touched while the finger is down.
  const applyCardStyle = useCallback(
    (el: HTMLDivElement, offset: number, dy: number, animate: boolean) => {
      const { y, opacity, scale } = wheelStyle(offset, dy, stepRef.current);
      el.style.transition = animate
        ? `transform ${SLIDE_MS}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${SLIDE_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
        : 'none';
      el.style.transform = `translate3d(0, ${y}px, 0) scale(${scale})`;
      el.style.opacity = String(opacity);
      el.style.visibility = opacity > 0.01 ? 'visible' : 'hidden';
      // Keep the card on its own compositor layer so the slide never triggers
      // layout or paint work on the rest of the page.
      el.style.willChange = animate ? 'transform, opacity' : 'auto';
      el.style.backfaceVisibility = 'hidden';
    },
    [],
  );

  const applyTransforms = useCallback(
    (dy: number, animate: boolean) => {
      for (const offset of [-1, 0, 1]) {
        const el = cardEls.current[offset];
        if (el) applyCardStyle(el, offset, dy, animate);
      }
    },
    [applyCardStyle],
  );

  const attachCard = useCallback(
    (offset: number) => (el: HTMLDivElement | null) => {
      cardEls.current[offset] = el;
      if (el) applyCardStyle(el, offset, dragYRef.current, false);
    },
    [applyCardStyle],
  );

  useEffect(() => {
    applyTransforms(dragYRef.current, false);
  }, [step, applyTransforms]);

  // Reset per-card values only when the card actually changes.
  useEffect(() => {
    progressRef.current = 0;
    pausedRef.current = false;
    setProgress(0);
    setPaused(false);
    setBuffering(false);
    setDuration(0);
    cancelPendingTap();
  }, [index]);

  // Progress reads the real element clock for video and the configured duration
  // for photos. Nothing advances the card — navigation is manual only.
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = now - last;
      last = now;

      if (active.kind === 'video') {
        const el = videoRef.current;
        if (el && Number.isFinite(el.duration) && el.duration > 0) {
          const ratio = progressRatio(el.currentTime, el.duration);
          if (Math.abs(ratio - progressRef.current) > 0.01) {
            progressRef.current = ratio;
            setProgress(ratio);
          }
        }
      } else if (!pausedRef.current && progressRef.current < 1) {
        progressRef.current = Math.min(1, progressRef.current + dt / photoDurationMs);
        setProgress(progressRef.current);
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active?.id, active?.kind, photoDurationMs]);

  // Start the active video once. The element is keyed by story id and its src
  // never changes while mounted, so unrelated renders cannot restart playback.
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    let cancelled = false;

    const start = () => {
      if (cancelled) return;
      el.muted = mutedRef.current;
      const attempt = el.play();
      if (attempt && typeof attempt.catch === 'function') {
        attempt.catch((error: unknown) => {
          const name = error instanceof Error ? error.name : '';
          if (name === 'NotAllowedError' && !el.muted) {
            el.muted = true;
            mutedRef.current = true;
            setMuted(true);
            setSoundBlocked(true);
            const retry = el.play();
            if (retry && typeof retry.catch === 'function') {
              retry.catch(() => {
                pausedRef.current = true;
                setPaused(true);
              });
            }
            return;
          }
          pausedRef.current = true;
          setPaused(true);
        });
      }
    };

    if (el.readyState >= 2) start();
    else el.addEventListener('canplay', start, { once: true });

    return () => {
      cancelled = true;
      el.removeEventListener('canplay', start);
      el.pause();
    };
  }, [index, active?.mediaUrl]);

  // The owner management sheet suspends playback but keeps the element and its
  // currentTime alive.
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (suspended) {
      wasPlayingRef.current = !el.paused;
      el.pause();
      return;
    }
    if (wasPlayingRef.current) {
      wasPlayingRef.current = false;
      const attempt = el.play();
      if (attempt && typeof attempt.catch === 'function') attempt.catch(() => undefined);
    }
  }, [suspended]);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
    };
  }, []);

  const togglePlay = () => {
    if (!active) return;
    if (active.kind === 'video') {
      const el = videoRef.current;
      if (!el) return;
      if (el.paused) {
        const attempt = el.play();
        if (attempt && typeof attempt.catch === 'function') attempt.catch(() => undefined);
      } else {
        el.pause();
      }
      return;
    }
    const nextPaused = !pausedRef.current;
    pausedRef.current = nextPaused;
    setPaused(nextPaused);
  };

  const toggleSound = () => {
    const el = videoRef.current;
    if (!el) return;
    const nextMuted = !el.muted;
    el.muted = nextMuted;
    mutedRef.current = nextMuted;
    setMuted(nextMuted);
    if (!nextMuted) setSoundBlocked(false);
  };

  const handleTap = (entry: CardEntry) => {
    if (suppressTapRef.current) {
      suppressTapRef.current = false;
      return;
    }
    const now = Date.now();
    if (now - lastTapRef.current < DOUBLE_TAP_MS) {
      lastTapRef.current = 0;
      if (tapTimerRef.current) {
        window.clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
      }
      setBurst((value) => value + 1);
      if (!entry.isMine && !likedIds.has(entry.id)) onLike(entry);
      return;
    }
    lastTapRef.current = now;
    tapTimerRef.current = window.setTimeout(() => {
      tapTimerRef.current = null;
      togglePlay();
    }, SINGLE_TAP_MS);
  };

  /**
   * Exactly one index change per completed gesture. The lock is held for the
   * whole transition, so a second gesture cannot stack on top of it.
   */
  const commit = (dir: 1 | -1) => {
    if (busyRef.current) return;
    const target = indexRef.current + dir;
    if (target < 0 || target >= lengthRef.current) return;

    busyRef.current = true;
    suppressTapRef.current = true;
    const el = videoRef.current;
    if (el && !el.paused) el.pause();

    applyTransforms(-dir * stepRef.current, true);

    window.setTimeout(() => {
      dragYRef.current = 0;
      changeRef.current(target);
      requestAnimationFrame(() => {
        busyRef.current = false;
        suppressTapRef.current = false;
      });
    }, SLIDE_MS);
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (busyRef.current) return;
    const target = event.target as HTMLElement;
    if (target.closest('button') && !target.closest('[data-swipe-allow]')) return;
    dragStart.current = event.clientY;
    dragActive.current = true;
    lastMoveRef.current = { y: event.clientY, t: performance.now(), v: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragActive.current || dragStart.current === null) return;
    const raw = event.clientY - dragStart.current;
    const canNext = indexRef.current < lengthRef.current - 1;
    const canPrev = indexRef.current > 0;

    let dy = raw;
    if (dy < 0 && !canNext) dy = 0;
    if (dy > 0 && !canPrev) dy = 0;

    const limit = stepRef.current * 1.05;
    dy = Math.max(-limit, Math.min(limit, dy));
    dragYRef.current = dy;

    // Velocity in px/ms, smoothed so one jittery sample cannot decide the
    // gesture. A pause decays it towards zero because dt grows.
    const now = performance.now();
    const sample = lastMoveRef.current;
    const dt = now - sample.t;
    if (dt > 0) {
      const instant = (event.clientY - sample.y) / dt;
      sample.v = sample.v * 0.4 + instant * 0.6;
      sample.y = event.clientY;
      sample.t = now;
    }

    applyTransforms(dy, false);
  };

  const onPointerUp = (cancelled = false) => {
    if (!dragActive.current) return;
    dragActive.current = false;
    dragStart.current = null;
    const dy = dragYRef.current;
    const threshold = Math.max(64, stepRef.current * 0.18);

    if (cancelled) {
      dragYRef.current = 0;
      applyTransforms(0, true);
      return;
    }

    const step = swipeDecision({
      dy,
      velocity: lastMoveRef.current.v,
      threshold,
      canNext: indexRef.current < lengthRef.current - 1,
      canPrev: indexRef.current > 0,
    });

    if (step !== 0) {
      commit(step);
      return;
    }
    dragYRef.current = 0;
    applyTransforms(0, true);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowDown' && index < entries.length - 1) {
      event.preventDefault();
      commit(1);
    } else if (event.key === 'ArrowUp' && index > 0) {
      event.preventDefault();
      commit(-1);
    } else if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      togglePlay();
    } else if (event.key === 'Escape' && fullView) {
      event.preventDefault();
      setFullView(false);
    }
  };

  const visible = useMemo(() => {
    const list: { entry: CardEntry; offset: number }[] = [];
    if (prev) list.push({ entry: prev, offset: -1 });
    if (active) list.push({ entry: active, offset: 0 });
    if (next) list.push({ entry: next, offset: 1 });
    return list;
  }, [prev, active, next]);

  if (!active) {
    return (
      <div className="px-4 pb-6 md:px-6">
        <div className="mx-auto flex max-w-sm flex-col items-center justify-center rounded-[28px] border border-dashed border-border bg-card px-6 py-14 text-center">
          <p className="font-serif text-xl font-bold">No movements yet</p>
          <p className="mt-2 max-w-xs text-sm text-muted-foreground">
            Movements disappear after 24 hours. Share the first one with the people you talk to.
          </p>
          <button
            type="button"
            onClick={onCompose}
            className="mt-5 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            <Plus className="h-4 w-4" />
            New movement
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={fullView ? 'fixed inset-0 z-50 bg-background' : 'px-4 pb-4 md:px-6'}>
      <div
        ref={boxRef}
        role="group"
        aria-roledescription="carousel"
        aria-label="Movements"
        tabIndex={0}
        onKeyDown={onKeyDown}
        className={cn(
          'relative mx-auto w-full overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          fullView ? 'h-full' : 'max-w-[420px]',
        )}
        style={fullView ? undefined : { height: AVATAR_SPACE + cardH + 8 }}
      >
        {visible.map(({ entry, offset }) => {
          const isActive = offset === 0;
          const liked = likedIds.has(entry.id);
          const busy = likeBusyId === entry.id;

          return (
            <div
              key={entry.id}
              ref={attachCard(offset)}
              aria-hidden={!isActive}
              className="absolute left-1/2 will-change-transform"
              style={{
                top: cardTop,
                width: cardW,
                height: cardH,
                marginLeft: -cardW / 2,
                zIndex: isActive ? 30 : 10,
                pointerEvents: isActive ? 'auto' : 'none',
                touchAction: isActive ? 'none' : 'auto',
              }}
              onPointerDown={isActive ? onPointerDown : undefined}
              onPointerMove={isActive ? onPointerMove : undefined}
              onPointerUp={isActive ? () => onPointerUp() : undefined}
              onPointerCancel={isActive ? () => onPointerUp(true) : undefined}
            >
              <div className="relative h-full w-full">
                <div className="absolute inset-0 flex flex-col overflow-hidden rounded-[26px] border border-border/60 bg-card shadow-[0_16px_40px_-20px_rgba(0,0,0,0.45)]">
                  <div
                    className="relative w-full overflow-hidden bg-foreground/90"
                    style={{ height: mediaH }}
                  >
                    {entry.mediaUrl && entry.kind === 'image' && (
                      <>
                        <img
                          src={entry.mediaUrl}
                          alt=""
                          aria-hidden
                          draggable={false}
                          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-2xl"
                        />
                        <img
                          src={entry.mediaUrl}
                          alt={entry.caption || `${entry.authorName}'s movement`}
                          className="relative h-full w-full object-contain"
                          draggable={false}
                          onError={() => {
                            if (onRetryMedia) {
                              onRetryMedia(entry.id);
                            }
                          }}
                        />
                      </>
                    )}

                    {entry.mediaUrl && entry.kind === 'video' && isActive && (
                      <video
                        key={entry.id}
                        ref={videoRef}
                        src={entry.mediaUrl}
                        className="h-full w-full object-contain"
                        playsInline
                        loop
                        muted={muted}
                        preload="auto"
                        onLoadedMetadata={(event) => {
                          const el = event.currentTarget;
                          setDuration(Number.isFinite(el.duration) ? el.duration : 0);
                        }}
                        onEnded={(event) => {
                          // Native `loop` normally prevents this. Never navigate.
                          const el = event.currentTarget;
                          el.currentTime = 0;
                          const attempt = el.play();
                          if (attempt && typeof attempt.catch === 'function') {
                            attempt.catch(() => undefined);
                          }
                        }}
                        onWaiting={() => setBuffering(true)}
                        onPlaying={() => setBuffering(false)}
                        onPause={() => setPaused(true)}
                        onPlay={() => setPaused(false)}
                        onVolumeChange={(event) => {
                          const el = event.currentTarget;
                          mutedRef.current = el.muted;
                          setMuted(el.muted);
                        }}
                      />
                    )}

                    {entry.mediaUrl && entry.kind === 'audio' && (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-foreground/90 px-6">
                        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/20">
                          <Mic className="h-7 w-7 text-primary-foreground" />
                        </div>
                        <audio
                          src={entry.mediaUrl}
                          controls
                          preload="metadata"
                          className="w-full max-w-xs"
                        />
                      </div>
                    )}

                    {entry.mediaUrl && entry.kind === 'video' && !isActive && (
                      <div className="flex h-full w-full items-center justify-center bg-foreground/80">
                        <Play className="h-8 w-8 text-white/70" />
                      </div>
                    )}

                    {!entry.mediaUrl &&
                      (entry.hasMedia ? (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-foreground/90 px-5 text-center">
                          {entry.mediaError ? (
                            <>
                              <p className="text-sm font-semibold text-white/90">
                                Photo could not be loaded
                              </p>
                              <p className="max-w-full break-words text-xs text-white/60">
                                {entry.mediaError}
                              </p>
                              <button
                                type="button"
                                onClick={() => onRetryMedia?.(entry.id)}
                                className="rounded-full border border-white/40 px-4 py-1.5 text-xs font-semibold text-white"
                              >
                                Retry
                              </button>
                            </>
                          ) : (
                            <>
                              <Loader2 className="h-6 w-6 animate-spin text-white/70" />
                              <p className="text-xs text-white/70">Loading photo…</p>
                            </>
                          )}
                        </div>
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/70 via-primary/40 to-foreground/80 px-5">
                          <p className="max-w-full text-balance text-center font-serif text-lg font-bold leading-snug text-white">
                            {entry.locked
                              ? 'This movement is locked'
                              : entry.caption || 'Text movement'}
                          </p>
                        </div>
                      ))}

                    {entry.overlay && (
                      <div className="pointer-events-none absolute inset-0">
                        <OverlayLayer doc={entry.overlay} />
                      </div>
                    )}

                    {isActive && (
                      <button
                        type="button"
                        data-swipe-allow
                        onClick={() => handleTap(entry)}
                        aria-label={paused ? 'Play movement' : 'Pause movement'}
                        className="absolute inset-0 h-full w-full"
                      />
                    )}

                    <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/70 to-transparent" />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/60 to-transparent" />

                    <div className="absolute inset-x-0 top-0 px-3 pt-3">
                      <span className="block h-[3px] w-full overflow-hidden rounded-full bg-white/30">
                        <span
                          className="block h-full rounded-full bg-white"
                          style={{ width: `${Math.round(progress * 100)}%` }}
                        />
                      </span>

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          {fullView && (
                            <Avatar className="h-7 w-7 shrink-0 ring-2 ring-white/40">
                              <AvatarImage src={entry.authorAvatar ?? undefined} alt="" />
                              <AvatarFallback className="bg-primary/30 text-[10px] font-semibold text-white">
                                {initials(entry.authorName)}
                              </AvatarFallback>
                            </Avatar>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-white drop-shadow">
                              {entry.authorName}
                            </p>
                            <p className="truncate text-[11px] text-white/80">
                              {entry.postedLabel} · {movementLabel(entry.segmentIndex)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {isActive && entry.kind === 'video' && (
                            <button
                              type="button"
                              onClick={() => {
                                cancelPendingTap();
                                toggleSound();
                              }}
                              aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
                              aria-pressed={!muted}
                              className={cn(
                                'flex h-8 items-center gap-1 rounded-full px-2 text-[11px] font-medium backdrop-blur',
                                muted ? 'bg-black/45 text-white' : 'bg-white text-foreground',
                              )}
                            >
                              {muted ? (
                                <VolumeX className="h-3.5 w-3.5" />
                              ) : (
                                <Volume2 className="h-3.5 w-3.5" />
                              )}
                              {muted ? 'OFF' : 'ON'}
                            </button>
                          )}
                          {fullView && (
                            <button
                              type="button"
                              onClick={() => setFullView(false)}
                              aria-label="Exit full view"
                              className="flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <AnimatePresence>
                      {isActive && burst > 0 && (
                        <motion.div
                          key={burst}
                          initial={{ scale: 0.4, opacity: 0 }}
                          animate={{ scale: 1.1, opacity: 1 }}
                          exit={{ scale: 1.7, opacity: 0 }}
                          transition={{ duration: 0.45, ease: 'easeOut' }}
                          className="pointer-events-none absolute inset-0 flex items-center justify-center"
                        >
                          <Heart className="h-24 w-24 fill-current text-white drop-shadow-lg" />
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {isActive && soundBlocked && (
                      <button
                        type="button"
                        onClick={() => {
                                cancelPendingTap();
                                toggleSound();
                              }}
                        className="absolute inset-x-0 bottom-3 mx-auto flex w-fit items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-foreground shadow"
                      >
                        <VolumeX className="h-3.5 w-3.5" />
                        Tap to unmute
                      </button>
                    )}

                    {isActive && buffering && (
                      <div className="absolute inset-x-0 bottom-3 flex justify-center">
                        <span className="rounded-full bg-black/55 px-3 py-1 text-[11px] text-white backdrop-blur">
                          Buffering…
                        </span>
                      </div>
                    )}

                    {isActive && !buffering && !soundBlocked && (
                      <div className="pointer-events-none absolute inset-x-0 bottom-2 flex flex-col items-center gap-0.5 text-[11px] font-medium text-white/85">
                        {index < entries.length - 1 && (
                          <span className="flex items-center gap-1">
                            <ChevronUp className="h-3 w-3" />
                            Swipe up for next Movement
                          </span>
                        )}
                        {index > 0 && (
                          <span className="flex items-center gap-1">
                            <ChevronDown className="h-3 w-3" />
                            Swipe down for previous Movement
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex h-14 shrink-0 items-center justify-between gap-1 px-2">
                    <button
                      type="button"
                      onClick={() => {
                        cancelPendingTap();
                        onLike(entry);
                      }}
                      disabled={entry.isMine || busy}
                      aria-pressed={liked}
                      aria-label={liked ? 'Remove like' : 'Like movement'}
                      className={cn(
                        'inline-flex h-9 items-center gap-1 rounded-full px-2 text-xs font-medium transition-colors',
                        liked ? 'text-like' : 'text-muted-foreground hover:text-foreground',
                        (entry.isMine || busy) && 'opacity-50',
                      )}
                    >
                      <Heart className={cn('h-4 w-4', liked && 'fill-current')} />
                      {liked ? 'Liked' : 'Like'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        cancelPendingTap();
                        onReply(entry);
                      }}
                      disabled={entry.isMine}
                      aria-label="Reply privately"
                      className={cn(
                        'inline-flex h-9 items-center gap-1 rounded-full px-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground',
                        entry.isMine && 'opacity-50',
                      )}
                    >
                      <MessageCircle className="h-4 w-4" />
                      Reply
                    </button>

                    <div className="flex items-center gap-1">
                      {entry.isMine && (
                        <button
                          type="button"
                          onClick={() => {
                            cancelPendingTap();
                            onDelete(entry);
                          }}
                          aria-label="Delete movement"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                      {isActive && entry.kind === 'video' && duration > 0 && (
                        <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
                          {formatClock(duration)}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          cancelPendingTap();
                          setFullView(!fullView);
                        }}
                        aria-label={fullView ? 'Exit full view' : 'Open full view'}
                        className="inline-flex h-9 items-center gap-1 rounded-full border border-border px-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                      >
                        {fullView ? (
                          <Minimize2 className="h-4 w-4" />
                        ) : (
                          <Maximize2 className="h-4 w-4" />
                        )}
                        {fullView ? 'Close' : 'Full view'}
                      </button>
                    </div>
                  </div>
                </div>

                {!fullView && (
                  <div className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2">
                    <Avatar
                      className={cn(
                        'h-14 w-14 ring-4 ring-background',
                        entry.isMine && 'ring-primary/40',
                      )}
                    >
                      <AvatarImage src={entry.authorAvatar ?? undefined} alt="" />
                      <AvatarFallback className="bg-primary/20 text-sm font-semibold text-primary">
                        {initials(entry.authorName)}
                      </AvatarFallback>
                    </Avatar>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {!fullView && (
        <div className="mt-2 flex items-center justify-center gap-2 text-[11px] text-muted-foreground">
          <span>
            {active.authorName} · {movementLabel(active.segmentIndex)} of {active.segmentCount}
          </span>
          {active.isMine && (
            <button
              type="button"
              onClick={() => onOpen(active)}
              className="rounded-full border border-border px-2 py-0.5 font-medium text-foreground"
            >
              Viewers
            </button>
          )}
        </div>
      )}
    </div>
  );
}
