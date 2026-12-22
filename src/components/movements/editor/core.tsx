import { useCallback, useEffect, useReducer, useRef } from 'react';
import { cn } from '@/lib/utils';

/* ------------------------------------------------------------------ model */

export type TextAlign = 'left' | 'center' | 'right';

export interface TextLayer {
  id: string;
  text: string;
  /** Position as a fraction of the media box, so it survives any screen size. */
  x: number;
  y: number;
  scale: number;
  rotation: number;
  fontFamily: string;
  fontSize: number;
  color: string;
  align: TextAlign;
  background: string | null;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  shadow: boolean;
  outline: boolean;
}

export interface StickerLayer {
  id: string;
  emoji: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export interface Stroke {
  id: string;
  color: string;
  width: number;
  points: { x: number; y: number }[];
}

export interface AudioTrack {
  name: string;
  volume: number;
  start: number;
  duration: number;
  url?: string;
  path?: string;
  iv?: string;
}

export interface Adjust {
  brightness: number;
  contrast: number;
  saturation: number;
}

export interface OverlayDoc {
  texts: TextLayer[];
  stickers: StickerLayer[];
  strokes: Stroke[];
  filter: string;
  /** Crop is an aspect-ratio framing, never a destructive pixel operation. */
  crop: string;
  adjust: Adjust;
  rotation: number;
  audio: AudioTrack | null;
  originalVolume: number;
}

export const EMPTY_DOC: OverlayDoc = {
  texts: [],
  stickers: [],
  strokes: [],
  filter: 'none',
  crop: 'original',
  adjust: { brightness: 1, contrast: 1, saturation: 1 },
  rotation: 0,
  audio: null,
  originalVolume: 1,
};

/**
 * Drafts and published overlays can come from an older build, a partial write
 * or a corrupt localStorage entry. Every consumer reads through this so a
 * missing array can never reach `.map()`.
 */
export function normalizeDoc(input: unknown): OverlayDoc {
  const raw = (input ?? {}) as Partial<OverlayDoc>;
  const num = (value: unknown, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return {
    texts: Array.isArray(raw.texts)
      ? raw.texts.filter((layer) => layer && typeof layer.id === 'string').map((layer) => ({
          ...layer,
          x: num(layer.x, 0.5),
          y: num(layer.y, 0.5),
          scale: num(layer.scale, 1),
          rotation: num(layer.rotation, 0),
          fontSize: num(layer.fontSize, 64),
        }))
      : [],
    stickers: Array.isArray(raw.stickers)
      ? raw.stickers.filter((layer) => layer && typeof layer.id === 'string').map((layer) => ({
          ...layer,
          x: num(layer.x, 0.5),
          y: num(layer.y, 0.5),
          scale: num(layer.scale, 1),
          rotation: num(layer.rotation, 0),
        }))
      : [],
    strokes: Array.isArray(raw.strokes)
      ? raw.strokes.filter((stroke) => stroke && Array.isArray(stroke.points))
      : [],
    filter: typeof raw.filter === 'string' ? raw.filter : 'none',
    crop: CROPS.some((item) => item.id === raw.crop) ? (raw.crop as string) : 'original',
    adjust: {
      brightness: clampRange(num(raw.adjust?.brightness, 1), 0.5, 1.6),
      contrast: clampRange(num(raw.adjust?.contrast, 1), 0.5, 1.6),
      saturation: clampRange(num(raw.adjust?.saturation, 1), 0, 2),
    },
    rotation: num(raw.rotation, 0),
    audio: raw.audio ?? null,
    originalVolume: num(raw.originalVolume, 1),
  };
}

export const FONT_STYLES: { id: string; label: string; stack: string }[] = [
  { id: 'modern', label: 'Modern', stack: "system-ui, -apple-system, 'Segoe UI', sans-serif" },
  { id: 'elegant', label: 'Elegant', stack: "Georgia, 'Times New Roman', serif" },
  { id: 'bold', label: 'Bold', stack: "'Arial Black', Impact, sans-serif" },
  { id: 'minimal', label: 'Minimal', stack: "'Helvetica Neue', Arial, sans-serif" },
  { id: 'handwritten', label: 'Handwritten', stack: "'Segoe Script', 'Bradley Hand', cursive" },
  { id: 'creative', label: 'Creative', stack: "'Trebuchet MS', 'Comic Sans MS', cursive" },
];

export const CROPS: { id: string; label: string; ratio: number | null }[] = [
  { id: 'original', label: 'Original', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
];

export function cropRatio(id: string): number | null {
  return CROPS.find((item) => item.id === id)?.ratio ?? null;
}

/** Filter and adjust are composed into one CSS string, applied by the GPU. */
export function composeFilter(doc: OverlayDoc): string {
  const base = FILTERS.find((item) => item.id === doc.filter)?.css ?? 'none';
  const { brightness, contrast, saturation } = doc.adjust;
  const adjust = `brightness(${brightness}) contrast(${contrast}) saturate(${saturation})`;
  return base === 'none' ? adjust : `${base} ${adjust}`;
}

export const FILTERS: { id: string; label: string; css: string }[] = [
  { id: 'none', label: 'Original', css: 'none' },
  { id: 'warm', label: 'Warm', css: 'saturate(1.15) sepia(0.18) contrast(1.05)' },
  { id: 'cool', label: 'Cool', css: 'saturate(1.1) hue-rotate(-12deg) brightness(1.03)' },
  { id: 'mono', label: 'Mono', css: 'grayscale(1) contrast(1.08)' },
  { id: 'fade', label: 'Fade', css: 'saturate(0.75) contrast(0.9) brightness(1.08)' },
  { id: 'vivid', label: 'Vivid', css: 'saturate(1.45) contrast(1.12)' },
  { id: 'noir', label: 'Noir', css: 'grayscale(1) contrast(1.35) brightness(0.92)' },
  { id: 'dream', label: 'Dream', css: 'saturate(1.2) brightness(1.1) blur(0.4px)' },
];

export const EMOJI_GROUPS: { label: string; items: string[] }[] = [
  {
    label: 'Faces',
    items: ['😀', '😁', '😂', '🤣', '😊', '😍', '🥰', '😘', '😎', '🤩', '🥳', '😇', '🙃', '😉', '😌', '🤗'],
  },
  {
    label: 'Gestures',
    items: ['👍', '👎', '👏', '🙌', '🤝', '🙏', '💪', '✌️', '🤞', '👋', '🫶', '👌'],
  },
  {
    label: 'Hearts',
    items: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '💖', '💘', '💝', '💫'],
  },
  {
    label: 'Life',
    items: ['🔥', '✨', '🌟', '⚡', '🎉', '🎊', '🎵', '🎶', '☀️', '🌙', '🌈', '☕'],
  },
  {
    label: 'Stickers',
    items: ['🏆', '🎯', '🚀', '💎', '👑', '🍕', '🍰', '🌸', '🌻', '🦋', '🐾', '📸'],
  },
];

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function defaultText(overrides: Partial<TextLayer> = {}): TextLayer {
  return {
    id: newId(),
    text: 'Your text',
    x: 0.5,
    y: 0.5,
    scale: 1,
    rotation: 0,
    fontFamily: FONT_STYLES[0].stack,
    fontSize: 64,
    color: '#ffffff',
    align: 'center',
    background: null,
    bold: true,
    italic: false,
    underline: false,
    shadow: true,
    outline: false,
    ...overrides,
  };
}

/* --------------------------------------------------------------- history */

export interface HistoryState<T> {
  stack: T[];
  cursor: number;
}

export type HistoryAction<T> =
  | { type: 'commit'; value: T | ((prev: T) => T) }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'reset'; value: T };

const HISTORY_LIMIT = 60;

/**
 * Stack and cursor live in ONE state object and are always updated together.
 * The previous implementation kept them in two `useState` calls, so a commit
 * that was deduplicated (identical document) still advanced the cursor and
 * left `stack[cursor]` undefined — which crashed the editor on the next read.
 */
export function historyReducer<T>(state: HistoryState<T>, action: HistoryAction<T>): HistoryState<T> {
  switch (action.type) {
    case 'commit': {
      const current = state.stack[state.cursor];
      const nextValue =
        typeof action.value === 'function'
          ? (action.value as (prev: T) => T)(current ?? state.stack[0])
          : action.value;
      if (current !== undefined && JSON.stringify(current) === JSON.stringify(nextValue)) {
        return state;
      }
      const trimmed = state.stack.slice(0, state.cursor + 1);
      trimmed.push(nextValue);
      if (trimmed.length > HISTORY_LIMIT) trimmed.shift();
      return { stack: trimmed, cursor: trimmed.length - 1 };
    }
    case 'undo':
      return state.cursor <= 0 ? state : { ...state, cursor: state.cursor - 1 };
    case 'redo':
      return state.cursor >= state.stack.length - 1 ? state : { ...state, cursor: state.cursor + 1 };
    case 'reset':
      return { stack: [action.value], cursor: 0 };
    default:
      return state;
  }
}

export function useHistory<T>(initial: T) {
  const [state, dispatch] = useReducer(historyReducer<T>, { stack: [initial], cursor: 0 });

  const present = state.stack[state.cursor] ?? state.stack[state.stack.length - 1] ?? initial;

  const commit = useCallback((next: T | ((prev: T) => T)) => {
    dispatch({ type: 'commit', value: next });
  }, []);

  const commitWith = useCallback((updater: (prev: T) => T) => {
    dispatch({ type: 'commit', value: updater });
  }, []);

  const undo = useCallback(() => dispatch({ type: 'undo' }), []);
  const redo = useCallback(() => dispatch({ type: 'redo' }), []);
  const reset = useCallback((next: T) => dispatch({ type: 'reset', value: next }), []);

  return {
    present,
    commit,
    commitWith,
    undo,
    redo,
    reset,
    canUndo: state.cursor > 0,
    canRedo: state.cursor < state.stack.length - 1,
  };
}

/* --------------------------------------------------------------- render */

function textStyle(layer: TextLayer): React.CSSProperties {
  return {
    fontFamily: layer.fontFamily,
    fontSize: `${layer.fontSize * layer.scale}px`,
    color: layer.color,
    textAlign: layer.align,
    fontWeight: layer.bold ? 800 : 400,
    fontStyle: layer.italic ? 'italic' : 'normal',
    textDecoration: layer.underline ? 'underline' : 'none',
    background: layer.background ?? 'transparent',
    padding: layer.background ? '0.12em 0.32em' : undefined,
    borderRadius: layer.background ? '0.18em' : undefined,
    textShadow: layer.shadow ? '0 2px 12px rgba(0,0,0,0.55)' : undefined,
    WebkitTextStroke: layer.outline ? '1.5px rgba(0,0,0,0.85)' : undefined,
    lineHeight: 1.15,
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
  };
}

type DragMode = 'move' | 'scale' | 'rotate';

interface DragState {
  id: string;
  mode: DragMode;
  kind: 'text' | 'sticker';
  baseFontSize: number;
  node: HTMLElement;
  rect: DOMRect;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  originScale: number;
  originRotation: number;
  centerX: number;
  centerY: number;
  startAngle: number;
  startDist: number;
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function clampRange(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function clampScale(value: number): number {
  return Math.min(4, Math.max(0.2, value));
}

/**
 * Draws the non-destructive overlay on top of the media. The same component is
 * used by the editor and the viewer, so what the author arranges is exactly
 * what every viewer sees.
 *
 * Dragging writes straight to the DOM node and commits a single history entry
 * on pointer release. That keeps a drag at 60fps with zero React renders and
 * exactly one undo step, instead of one render + one history entry per
 * pointermove.
 */
export function OverlayLayer({
  doc,
  className,
  interactive = false,
  selectedId,
  onSelect,
  onMove,
  onTransform,
  liveStroke,
}: {
  doc: OverlayDoc;
  className?: string;
  interactive?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onMove?: (id: string, x: number, y: number) => void;
  onTransform?: (id: string, patch: { scale?: number; rotation?: number }) => void;
  liveStroke?: Stroke | null;
}) {
  const dragRef = useRef<DragState | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  // Callbacks are read through refs so a listener created at pointerdown never
  // closes over a stale document or a stale parent callback.
  const moveRef = useRef(onMove);
  moveRef.current = onMove;
  const transformRef = useRef(onTransform);
  transformRef.current = onTransform;

  useEffect(() => () => cleanupRef.current?.(), []);

  const beginDrag = (
    event: React.PointerEvent,
    id: string,
    layer: { x: number; y: number; scale: number; rotation: number; fontSize?: number },
    mode: DragMode,
    node: HTMLElement,
    kind: 'text' | 'sticker',
  ) => {
    if (!interactive) return;
    event.stopPropagation();
    event.preventDefault();
    onSelect?.(id);

    const box = node.closest('[data-overlay-box]') as HTMLElement | null;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const nodeRect = node.getBoundingClientRect();
    const centerX = nodeRect.left + nodeRect.width / 2;
    const centerY = nodeRect.top + nodeRect.height / 2;

    dragRef.current = {
      id,
      mode,
      kind,
      baseFontSize: layer.fontSize ?? 64,
      node,
      rect,
      startX: event.clientX,
      startY: event.clientY,
      originX: layer.x,
      originY: layer.y,
      originScale: layer.scale || 1,
      originRotation: layer.rotation || 0,
      centerX,
      centerY,
      startAngle: Math.atan2(event.clientY - centerY, event.clientX - centerX),
      startDist: Math.max(1, Math.hypot(event.clientX - centerX, event.clientY - centerY)),
      x: layer.x,
      y: layer.y,
      scale: layer.scale || 1,
      rotation: layer.rotation || 0,
    };

    try {
      node.setPointerCapture(event.pointerId);
    } catch {
      /* capture is an optimisation; window listeners still work without it */
    }

    const apply = (drag: DragState) => {
      if (drag.mode === 'move') {
        drag.node.style.left = `${drag.x * 100}%`;
        drag.node.style.top = `${drag.y * 100}%`;
        return;
      }
      // Text bakes scale into font size, stickers into the transform. Each is
      // previewed the same way it is finally rendered, so releasing the handle
      // never makes the element jump.
      if (drag.kind === 'text') {
        drag.node.style.fontSize = `${drag.baseFontSize * drag.scale}px`;
        drag.node.style.transform = `translate(-50%, -50%) rotate(${drag.rotation}deg)`;
      } else {
        drag.node.style.transform = `translate(-50%, -50%) rotate(${drag.rotation}deg) scale(${drag.scale})`;
      }
    };

    const move = (moveEvent: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (drag.mode === 'move') {
        drag.x = clamp(drag.originX + (moveEvent.clientX - drag.startX) / drag.rect.width);
        drag.y = clamp(drag.originY + (moveEvent.clientY - drag.startY) / drag.rect.height);
      } else if (drag.mode === 'scale') {
        const dist = Math.hypot(moveEvent.clientX - drag.centerX, moveEvent.clientY - drag.centerY);
        drag.scale = clampScale(drag.originScale * (dist / drag.startDist));
      } else {
        const angle = Math.atan2(moveEvent.clientY - drag.centerY, moveEvent.clientX - drag.centerX);
        drag.rotation = drag.originRotation + ((angle - drag.startAngle) * 180) / Math.PI;
      }
      apply(drag);
    };

    const end = () => {
      const drag = dragRef.current;
      dragRef.current = null;
      cleanupRef.current = null;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if (!drag) return;
      if (drag.mode === 'move') {
        if (drag.x !== drag.originX || drag.y !== drag.originY) {
          moveRef.current?.(drag.id, drag.x, drag.y);
        }
      } else if (drag.scale !== drag.originScale || drag.rotation !== drag.originRotation) {
        transformRef.current?.(drag.id, { scale: drag.scale, rotation: drag.rotation });
      }
    };

    cleanupRef.current = end;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  const strokes = liveStroke ? [...doc.strokes, liveStroke] : doc.strokes;

  return (
    <div
      data-overlay-box
      className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}
    >
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden
      >
        {strokes.map((stroke) => (
          <polyline
            key={stroke.id}
            points={stroke.points.map((point) => `${point.x * 100},${point.y * 100}`).join(' ')}
            fill="none"
            stroke={stroke.color}
            strokeWidth={stroke.width}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>

      {doc.stickers.map((sticker) => (
        <div
          key={sticker.id}
          className={cn(
            'absolute select-none',
            interactive && 'pointer-events-auto cursor-grab touch-none',
            selectedId === sticker.id && 'outline outline-2 outline-primary',
          )}
          style={{
            left: `${sticker.x * 100}%`,
            top: `${sticker.y * 100}%`,
            transform: `translate(-50%, -50%) rotate(${sticker.rotation}deg) scale(${sticker.scale})`,
            fontSize: '56px',
            lineHeight: 1,
            touchAction: 'none',
          }}
          onPointerDown={(event) =>
            beginDrag(event, sticker.id, sticker, 'move', event.currentTarget, 'sticker')
          }
        >
          {sticker.emoji}
          {interactive && selectedId === sticker.id && (
            <Handles
              onScale={(event, parent) =>
                beginDrag(event, sticker.id, sticker, 'scale', parent, 'sticker')
              }
              onRotate={(event, parent) =>
                beginDrag(event, sticker.id, sticker, 'rotate', parent, 'sticker')
              }
            />
          )}
        </div>
      ))}

      {doc.texts.map((layer) => (
        <div
          key={layer.id}
          className={cn(
            'absolute max-w-[92%] select-none',
            interactive && 'pointer-events-auto cursor-grab touch-none',
            selectedId === layer.id && 'outline outline-2 outline-primary',
          )}
          style={{
            left: `${layer.x * 100}%`,
            top: `${layer.y * 100}%`,
            transform: `translate(-50%, -50%) rotate(${layer.rotation}deg)`,
            touchAction: 'none',
            ...textStyle(layer),
          }}
          onPointerDown={(event) => beginDrag(event, layer.id, layer, 'move', event.currentTarget, 'text')}
        >
          {layer.text}
          {interactive && selectedId === layer.id && (
            <Handles
              onScale={(event, parent) =>
                beginDrag(event, layer.id, layer, 'scale', parent, 'text')
              }
              onRotate={(event, parent) =>
                beginDrag(event, layer.id, layer, 'rotate', parent, 'text')
              }
            />
          )}
        </div>
      ))}
    </div>
  );
}

function Handles({
  onScale,
  onRotate,
}: {
  onScale: (event: React.PointerEvent, parent: HTMLElement) => void;
  onRotate: (event: React.PointerEvent, parent: HTMLElement) => void;
}) {
  const containerRef = useRef<HTMLSpanElement | null>(null);

  const getParent = (target: HTMLElement): HTMLElement => {
    return (containerRef.current?.parentElement as HTMLElement) ?? (target.parentElement as HTMLElement);
  };

  return (
    <span ref={containerRef} className="contents">
      <span
        role="presentation"
        onPointerDown={(e) => onRotate(e, getParent(e.currentTarget))}
        className="absolute -top-7 left-1/2 h-5 w-5 -translate-x-1/2 cursor-grab touch-none rounded-full border-2 border-primary bg-background"
        aria-label="Rotate"
      />
      <span
        role="presentation"
        onPointerDown={(e) => onScale(e, getParent(e.currentTarget))}
        className="absolute -bottom-3 -right-3 h-5 w-5 cursor-nwse-resize touch-none rounded-full border-2 border-primary bg-background"
        aria-label="Resize"
      />
    </span>
  );
}
