import { ArrowLeftRight, MicOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type StageVideoItem, StageVideoSurface } from '@/components/call/StageVideoSurface';
import {
  defaultPrimaryId,
  isTapGesture,
  resolveStage,
  type StageLayout,
  stageLayout,
  stageMetrics,
  swapPrimary,
} from '@/lib/callStage';
import { cn } from '@/lib/utils';

const EDGE = 12;

function useStageLayout(explicit?: StageLayout): StageLayout {
  const [layout, setLayout] = useState<StageLayout>(() =>
    explicit ?? (typeof window !== 'undefined' ? stageLayout(window.innerWidth) : 'mobile'),
  );
  useEffect(() => {
    if (explicit) {
      setLayout(explicit);
      return;
    }
    const onResize = () => setLayout(stageLayout(window.innerWidth));
    onResize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [explicit]);
  return layout;
}

/**
 * Name and mute state for a desktop stage surface.
 *
 * `StageVideoSurface` only prints a name while the avatar fallback is showing,
 * so a live video had no label at all. Desktop has the room for a permanent
 * chip; mobile and tablet keep the unlabelled surface they have today.
 */
function StageNameChip({ item, compact = false }: { item: StageVideoItem; compact?: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-gradient-to-t from-black/75 via-black/25 to-transparent px-3 pb-2 pt-10">
      <span
        className={cn(
          'min-w-0 flex-1 truncate font-medium text-white',
          compact ? 'text-[11px]' : 'text-sm',
        )}
      >
        {item.name}
        {item.isSelf && <span className="text-white/70"> (you)</span>}
      </span>
      {item.muted && (
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-black/50">
          <MicOff className="h-3 w-3 text-white" aria-hidden="true" />
        </span>
      )}
    </div>
  );
}

interface Props {
  participants: StageVideoItem[];
  primaryId?: string | null;
  onPrimaryChange?: (id: string) => void;
  layout?: StageLayout;
  className?: string;
  /**
   * Whether the stage sits underneath the call chrome and must reserve room for
   * it. The full-screen 1:1 overlay does; the group overlay already lays the
   * stage out between its own header and footer, so it passes false.
   */
  reserveChrome?: boolean;
}

/**
 * The two-person call stage: one large primary video plus one floating preview.
 *
 * Both participants own a <video> element for the entire call. A swap only
 * changes each tile's geometry — which one is full-bleed and which one is the
 * small floating card. Because no element is ever unmounted, keyed, or given a
 * new MediaStream, a swap cannot produce a black frame, a track restart, or an
 * audio gap. The peer connection is never involved.
 */
export function CallStage({
  participants,
  primaryId: controlledPrimaryId,
  onPrimaryChange,
  layout: explicitLayout,
  className,
  reserveChrome = true,
}: Props) {
  const [internalPrimaryId, setInternalPrimaryId] = useState<string | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [swapTick, setSwapTick] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    startTime: number;
    originX: number;
    originY: number;
    w: number;
    h: number;
  } | null>(null);

  const layout = useStageLayout(explicitLayout);
  const metrics = stageMetrics(layout);

  const primaryId = controlledPrimaryId !== undefined ? controlledPrimaryId : internalPrimaryId;
  const effectivePrimaryId = primaryId ?? defaultPrimaryId(participants);

  const setPrimary = useCallback(
    (id: string) => {
      if (controlledPrimaryId === undefined) setInternalPrimaryId(id);
      else onPrimaryChange?.(id);
    },
    [controlledPrimaryId, onPrimaryChange],
  );

  // If the primary participant leaves, hand the primary region to whoever is left.
  useEffect(() => {
    if (participants.length !== 2) return;
    if (participants.some((p) => p.id === effectivePrimaryId)) return;
    const next = defaultPrimaryId(participants);
    if (next) setPrimary(next);
  }, [participants, effectivePrimaryId, setPrimary]);

  // The preview lives inside the stage container, which already excludes the
  // header and the control bar. Clamping to the container is therefore what
  // keeps it off both, at every breakpoint and orientation.
  const clamp = useCallback((x: number, y: number, w: number, h: number) => {
    const container = containerRef.current;
    const cw = container?.clientWidth ?? window.innerWidth;
    const ch = container?.clientHeight ?? window.innerHeight;
    const maxX = Math.max(EDGE, cw - w - EDGE);
    // Keep preview clear of the bottom call controls bar (~110px from bottom)
    const bottomSafeMargin = 120;
    const maxY = Math.max(EDGE, ch - h - bottomSafeMargin);
    return {
      x: Math.min(maxX, Math.max(EDGE, x)),
      y: Math.min(maxY, Math.max(EDGE, y)),
    };
  }, []);

  // Rotation and resize must not strand the preview off-screen.
  useEffect(() => {
    if (!pos) return;
    const onResize = () => {
      const el = previewRef.current;
      if (!el) return;
      setPos((current) =>
        current ? clamp(current.x, current.y, el.offsetWidth, el.offsetHeight) : current,
      );
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [pos, clamp]);

  const handleSwap = useCallback(() => {
    const next = swapPrimary(effectivePrimaryId, participants);
    if (!next) return;
    setPrimary(next);
    setSwapTick((tick) => tick + 1);
  }, [effectivePrimaryId, participants, setPrimary]);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const element = previewRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const container = containerRef.current?.getBoundingClientRect();
    element.setPointerCapture(event.pointerId);
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      startTime: Date.now(),
      // Convert to container-relative space: `left`/`top` are applied inside
      // the stage, while getBoundingClientRect is viewport-relative.
      originX: rect.left - (container?.left ?? 0),
      originY: rect.top - (container?.top ?? 0),
      w: rect.width,
      h: rect.height,
    };
    setDragging(true);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    setPos(
      clamp(
        drag.originX + (event.clientX - drag.startX),
        drag.originY + (event.clientY - drag.startY),
        drag.w,
        drag.h,
      ),
    );
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const duration = Date.now() - drag.startTime;
    dragRef.current = null;
    setDragging(false);

    const element = previewRef.current;
    try {
      element?.releasePointerCapture?.(event.pointerId);
    } catch {
      // capture may already be gone
    }

    if (isTapGesture(dx, dy, duration)) {
      event.preventDefault();
      event.stopPropagation();
      handleSwap();
      return;
    }

    if (!element) return;
    const rect = element.getBoundingClientRect();
    const container = containerRef.current?.getBoundingClientRect();
    const cw = container?.width ?? window.innerWidth;
    const left = rect.left + rect.width / 2 < (container?.left ?? 0) + cw / 2;
    const targetX = left ? EDGE : Math.max(EDGE, cw - rect.width - EDGE);
    const targetY = rect.top - (container?.top ?? 0);
    setPos(clamp(targetX, targetY, rect.width, rect.height));
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      event.stopPropagation();
      handleSwap();
      return;
    }
    const element = previewRef.current;
    if (!element) return;
    const step = event.shiftKey ? 48 : 16;
    const rect = element.getBoundingClientRect();
    const container = containerRef.current?.getBoundingClientRect();
    const current = pos ?? {
      x: rect.left - (container?.left ?? 0),
      y: rect.top - (container?.top ?? 0),
    };
    let next: { x: number; y: number } | null = null;
    if (event.key === 'ArrowLeft') next = clamp(current.x - step, current.y, rect.width, rect.height);
    if (event.key === 'ArrowRight') next = clamp(current.x + step, current.y, rect.width, rect.height);
    if (event.key === 'ArrowUp') next = clamp(current.x, current.y - step, rect.width, rect.height);
    if (event.key === 'ArrowDown') next = clamp(current.x, current.y + step, rect.width, rect.height);
    if (!next) return;
    event.preventDefault();
    setPos(next);
  };

  if (participants.length !== 2) return null;

  // Desktop: a 9:16 portrait stage with the second participant docked beside it.
  // Both feeds stay mounted and visible; only the geometry differs from the
  // floating-preview layout, which tablet and mobile keep untouched below.
  if (layout === 'desktop') {
    const view = resolveStage(participants, effectivePrimaryId);
    if (!view) return null;
    const { primary, secondary } = view;

    return (
      <div ref={containerRef} className={cn('relative h-full w-full', className)}>
        {/* A soft wash behind the stage. Without it the portrait frame sits on a
            flat block of call background and reads as a pasted-in rectangle. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 58% 52% at 50% 44%, hsl(var(--call-surface-foreground) / 0.09), transparent 72%)',
          }}
        />

        <div
          data-testid="stage-row"
          className="relative flex h-full w-full items-end justify-center gap-5 overflow-hidden"
          style={{
            paddingTop: reserveChrome ? metrics.headerInset : 0,
            paddingBottom: reserveChrome ? metrics.controlsInset : 0,
            paddingLeft: metrics.gutter,
            paddingRight: metrics.gutter,
          }}
        >
          {/* Primary: the portrait stage. Contain, not cover, so a landscape
              camera feed is letterboxed rather than losing the top of a head. */}
          <div
            className="relative h-full shrink-0 overflow-hidden rounded-2xl bg-call shadow-2xl ring-1 ring-call-foreground/10"
            style={{ aspectRatio: '9 / 16', maxWidth: '100%' }}
          >
            <StageVideoSurface item={primary} muted fit="contain" autoPip={!primary.isSelf} />
            <StageNameChip item={primary} />
            <span
              key={swapTick}
              aria-hidden
              className={cn(
                'pointer-events-none absolute inset-0 rounded-[inherit]',
                swapTick > 0 && 'mesta-stage-swap',
              )}
            />
          </div>

          {/* Secondary: docked beside the stage and bottom-aligned with it, so
              the two share a baseline instead of the small panel floating in the
              middle of the row. Clicking it swaps the two, which is how the old
              draggable preview's tap-to-swap survives the move to a fixed panel. */}
          <button
            type="button"
            onClick={handleSwap}
            aria-label={`Show ${secondary.name} on the main stage`}
            className={cn(
              'group relative shrink-0 overflow-hidden rounded-xl border-2 bg-call shadow-xl transition-colors',
              secondary.speaking ? 'border-primary' : 'border-call-foreground/40',
              'hover:border-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
            )}
            style={{ height: '40%', aspectRatio: '9 / 16' }}
          >
            <StageVideoSurface
              item={secondary}
              muted
              compact
              fit="contain"
              autoPip={!secondary.isSelf}
            />
            <StageNameChip item={secondary} compact />
            <span className="pointer-events-none absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white transition-transform group-hover:scale-110">
              <ArrowLeftRight className="h-3 w-3" />
            </span>
          </button>
        </div>
      </div>
    );
  }

  const defaultPreviewClass =
    layout === 'tablet'
      ? 'right-4 top-24'
      : 'right-3 top-[max(6rem,calc(env(safe-area-inset-top)+4.5rem))]';

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative h-full w-full',
        className,
      )}
    >
      {participants.map((participant) => {
        const isPrimary = participant.id === effectivePrimaryId;
        const style: React.CSSProperties = isPrimary
          ? { left: 0, top: 0, width: '100%', height: '100%', borderRadius: 0 }
          : {
              ...(pos ? { left: pos.x, top: pos.y } : {}),
              width: metrics.previewWidth,
              height: metrics.previewHeight,
              borderRadius: 16,
            };

        return (
          <div
            key={participant.id}
            ref={isPrimary ? undefined : previewRef}
            role={isPrimary ? undefined : 'button'}
            aria-label={
              isPrimary
                ? undefined
                : `Floating preview of ${participant.name}. Tap to swap to the main video, or drag to move.`
            }
            tabIndex={isPrimary ? undefined : 0}
            onPointerDown={isPrimary ? undefined : onPointerDown}
            onPointerMove={isPrimary ? undefined : onPointerMove}
            onPointerUp={isPrimary ? undefined : onPointerUp}
            onPointerCancel={isPrimary ? undefined : onPointerUp}
            onKeyDown={isPrimary ? undefined : onKeyDown}
            style={{ ...style, touchAction: isPrimary ? undefined : 'none' }}
            className={cn(
              'absolute overflow-hidden bg-call',
              isPrimary
                ? 'z-10'
                : cn(
                    'z-30 border-2',
                    // The floating tile is the only place a participant is
                    // identified by a border, so it carries the speaking state.
                    participant.speaking ? 'border-primary' : 'border-call-foreground/40',
                    !pos && defaultPreviewClass,
                    dragging
                      ? 'cursor-grabbing ring-2 ring-primary'
                      : 'cursor-grab hover:border-primary/80',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  ),
              'transition-[left,top,width,height,border-radius] duration-200 ease-out motion-reduce:transition-none',
            )}
          >
            <StageVideoSurface
              item={participant}
              muted
              compact={!isPrimary}
              autoPip={!participant.isSelf}
            />

            {isPrimary ? (
              <>
                <span
                  key={swapTick}
                  aria-hidden
                  className={cn(
                    'pointer-events-none absolute inset-0 rounded-[inherit]',
                    swapTick > 0 && 'mesta-stage-swap',
                  )}
                />
              </>
            ) : (
              <>
                <span className="pointer-events-none absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white">
                  <ArrowLeftRight className="h-3 w-3" />
                </span>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
