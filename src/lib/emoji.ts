/**
 * Emoji segmentation and classification.
 *
 * Counting emoji with `text.length` or `Array.from` is wrong: a family emoji is
 * seven code points, a flag is two, and a skin-toned wave is two. Everything
 * here works on grapheme clusters, so a ZWJ sequence counts as one emoji.
 */

const KEYCAP = /^[0-9#*]\uFE0F?\u20E3$/u;
const FLAG = /^\p{Regional_Indicator}{2}$/u;
const PICTOGRAPHIC = /\p{Extended_Pictographic}/u;
/** Every code point that may legally appear inside one emoji cluster. */
const EMOJI_PART =
  /^[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200D\uFE0F\u20E3\u{E0020}-\u{E007F}]+$/u;

/**
 * `Intl.Segmenter` is ES2022 and this project targets an older lib, so the shape
 * is declared here instead of widening tsconfig for one call site.
 */
interface GraphemeSegmenter {
  segment(input: string): Iterable<{ segment: string }>;
}

type SegmenterCtor = new (
  locales?: string | string[],
  options?: { granularity: 'grapheme' },
) => GraphemeSegmenter;

let segmenter: GraphemeSegmenter | null | undefined;

function getSegmenter(): GraphemeSegmenter | null {
  if (segmenter !== undefined) return segmenter;
  const ctor = (Intl as unknown as { Segmenter?: SegmenterCtor }).Segmenter;
  if (!ctor) {
    // Older engines: fall back to code points. Composite emoji then over-count,
    // which only means they render as text rather than animated.
    segmenter = null;
    return segmenter;
  }
  try {
    segmenter = new ctor(undefined, { granularity: 'grapheme' });
  } catch {
    segmenter = null;
  }
  return segmenter;
}

/** Splits text into user-perceived characters. */
export function graphemes(text: string): string[] {
  const seg = getSegmenter();
  if (!seg) return Array.from(text);
  return Array.from(seg.segment(text), (part) => part.segment);
}

/** True when one grapheme cluster is a complete emoji. */
export function isEmojiGrapheme(cluster: string): boolean {
  if (KEYCAP.test(cluster) || FLAG.test(cluster)) return true;
  if (!PICTOGRAPHIC.test(cluster)) return false;
  // Rejects mixed clusters such as "a❤️" — every code point must belong.
  return EMOJI_PART.test(cluster);
}

/**
 * Returns the emoji list when the message is nothing but emoji, otherwise null.
 *
 * `max` caps how many emoji still count as "emoji-only": a wall of forty emoji
 * is a wall, not a reaction, and should render as ordinary text.
 */
export function emojiOnly(text: string, max = 3): string[] | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const parts = graphemes(trimmed);
  if (parts.length === 0 || parts.length > max) return null;
  if (!parts.every(isEmojiGrapheme)) return null;
  return parts;
}

// --- replay guard ----------------------------------------------------------

const SEEN_KEY = 'mesta:emoji-animated';
const seen = new Set<string>();
let loaded = false;
let flushScheduled = false;

function loadSeen(): void {
  if (loaded) return;
  loaded = true;
  try {
    const raw = sessionStorage.getItem(SEEN_KEY);
    if (!raw) return;
    const ids = JSON.parse(raw) as unknown;
    if (Array.isArray(ids)) for (const id of ids) if (typeof id === 'string') seen.add(id);
  } catch {
    // Private mode or a corrupt entry: start clean rather than fail the render.
  }
}

function scheduleFlush(): void {
  if (flushScheduled) return;
  flushScheduled = true;
  // Batched so a burst of messages writes once, not once per bubble.
  queueMicrotask(() => {
    flushScheduled = false;
    try {
      sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
    } catch {
      // Storage full or blocked — the in-memory set still prevents replays.
    }
  });
}

/**
 * True the first time this key is seen in the tab session.
 *
 * Backed by sessionStorage so a page refresh does not replay every animation in
 * the conversation, while a new tab starts fresh.
 */
export function shouldAnimate(key: string): boolean {
  loadSeen();
  if (seen.has(key)) return false;
  seen.add(key);

  if (seen.size > 600) {
    // Bound the set so a long session cannot grow it without limit.
    const keep = [...seen].slice(-400);
    seen.clear();
    for (const id of keep) seen.add(id);
  }

  scheduleFlush();
  return true;
}
