/**
 * Universal emoji → animation registry.
 *
 * Classification is by Unicode block and semantic range, not by a hand-picked
 * list. Every emoji in every block resolves to a kind, and anything the ranges
 * do not claim falls through to `pop`. There is deliberately no "no animation"
 * outcome — a static emoji is the bug this module exists to remove.
 *
 * Faces are the one block where meaning varies per code point, so they carry an
 * explicit table. Everything else (animals, food, travel, objects, symbols) is
 * uniform within its block and is classified by range.
 */

export type EmojiAnimationKind =
  | 'heart'
  | 'love'
  | 'laugh'
  | 'cry'
  | 'angry'
  | 'surprise'
  | 'like'
  | 'clap'
  | 'wave'
  | 'fire'
  | 'celebrate'
  | 'bounce'
  | 'spin'
  | 'pulse'
  | 'pop';

/** Static map so every class name stays visible to the CSS build. */
export const ANIMATION_CLASS: Record<EmojiAnimationKind, string> = {
  heart: 'mesta-emoji-heart',
  love: 'mesta-emoji-love',
  laugh: 'mesta-emoji-laugh',
  cry: 'mesta-emoji-cry',
  angry: 'mesta-emoji-angry',
  surprise: 'mesta-emoji-surprise',
  like: 'mesta-emoji-like',
  clap: 'mesta-emoji-clap',
  wave: 'mesta-emoji-wave',
  fire: 'mesta-emoji-fire',
  celebrate: 'mesta-emoji-celebrate',
  bounce: 'mesta-emoji-bounce',
  spin: 'mesta-emoji-spin',
  pulse: 'mesta-emoji-pulse',
  pop: 'mesta-emoji-pop',
};

const KEYCAP = /^[0-9#*]\uFE0F?\u20E3$/u;
const FLAG = /^\p{Regional_Indicator}{2}$/u;

/** Faces whose meaning is specific enough to deserve its own motion. */
const FACE: Record<number, EmojiAnimationKind> = {
  // laughing / smiling
  0x1f600: 'laugh',
  0x1f601: 'laugh',
  0x1f602: 'laugh',
  0x1f603: 'laugh',
  0x1f604: 'laugh',
  0x1f605: 'laugh',
  0x1f606: 'laugh',
  0x1f609: 'laugh',
  0x1f60a: 'laugh',
  0x1f60b: 'laugh',
  0x1f60c: 'laugh',
  0x1f642: 'laugh',
  0x1f643: 'laugh',
  0x1f923: 'laugh',
  0x1f92a: 'laugh',
  // love / affection
  0x1f60d: 'love',
  0x1f617: 'love',
  0x1f618: 'love',
  0x1f619: 'love',
  0x1f61a: 'love',
  0x1f63b: 'love',
  0x1f63d: 'love',
  0x1f929: 'love',
  0x1f970: 'love',
  // crying / sad
  0x1f622: 'cry',
  0x1f62d: 'cry',
  0x1f625: 'cry',
  0x1f62b: 'cry',
  0x1f613: 'cry',
  0x1f614: 'cry',
  0x1f61e: 'cry',
  0x1f61f: 'cry',
  0x1f623: 'cry',
  0x1f62a: 'cry',
  0x1f630: 'cry',
  0x1f641: 'cry',
  0x1f972: 'cry',
  0x1f97a: 'cry',
  0x1f63f: 'cry',
  // angry
  0x1f620: 'angry',
  0x1f621: 'angry',
  0x1f624: 'angry',
  0x1f92c: 'angry',
  0x1f47f: 'angry',
  0x1f608: 'angry',
  0x1f63e: 'angry',
  0x1f479: 'angry',
  0x1f47a: 'angry',
  // surprise / shock
  0x1f62e: 'surprise',
  0x1f62f: 'surprise',
  0x1f632: 'surprise',
  0x1f633: 'surprise',
  0x1f631: 'surprise',
  0x1f92f: 'surprise',
  0x1f628: 'surprise',
  0x1f626: 'surprise',
  0x1f627: 'surprise',
  0x1f62c: 'surprise',
  0x1f635: 'surprise',
};

/** Hand gestures, which read better with a hand-shaped motion than a bounce. */
const GESTURE: Record<number, EmojiAnimationKind> = {
  0x1f44d: 'like',
  0x1f44e: 'like',
  0x1f44c: 'like',
  0x1f44a: 'like',
  0x1f4aa: 'like',
  0x1f91d: 'like',
  0x1f64c: 'clap',
  0x1f44f: 'clap',
  0x1f64f: 'clap',
  0x1f932: 'clap',
  0x1f450: 'clap',
  0x1f44b: 'wave',
  0x1f91a: 'wave',
  0x1f590: 'wave',
};

const HEART = new Set([
  0x2764, 0x1f493, 0x1f494, 0x1f495, 0x1f496, 0x1f497, 0x1f498, 0x1f499, 0x1f49a, 0x1f49b,
  0x1f49c, 0x1f49d, 0x1f49e, 0x1f49f, 0x1f5a4, 0x1f90d, 0x1f90e, 0x1f9e1, 0x1f48b, 0x1f48c,
]);

const FIRE = new Set([0x1f525]);

const CELEBRATE = new Set([
  0x1f389, 0x1f38a, 0x1f388, 0x1f973, 0x1f382, 0x1f386, 0x1f387, 0x1f9e8, 0x1f37e, 0x1f942,
  0x1f4af,
]);

/**
 * Block-level fallback. Ordered from most specific to least, because several
 * blocks overlap (0x1F300–0x1F32F is weather, 0x1F330–0x1F343 is plants).
 */
function rangeKind(cp: number): EmojiAnimationKind | null {
  // Faces and people
  if (cp >= 0x1f600 && cp <= 0x1f64f) return 'bounce';
  if (cp >= 0x1f910 && cp <= 0x1f92f) return 'bounce';
  if (cp >= 0x1f970 && cp <= 0x1f976) return 'bounce';
  if (cp === 0x1f97a || cp === 0x1f9d0) return 'bounce';
  if (cp >= 0x1f440 && cp <= 0x1f450) return 'bounce';
  if (cp >= 0x1f464 && cp <= 0x1f4aa) return 'bounce';
  if (cp >= 0x1f930 && cp <= 0x1f93e) return 'bounce';
  if (cp >= 0x1f9b4 && cp <= 0x1f9bf) return 'bounce';
  if (cp >= 0x1f9d1 && cp <= 0x1f9df) return 'bounce';

  // Animals
  if (cp >= 0x1f400 && cp <= 0x1f43f) return 'bounce';
  if (cp >= 0x1f980 && cp <= 0x1f9ae) return 'bounce';

  // Plants and nature
  if (cp >= 0x1f330 && cp <= 0x1f343) return 'bounce';

  // Weather and sky
  if (cp >= 0x1f300 && cp <= 0x1f32f) return 'spin';

  // Food and drink
  if (cp >= 0x1f344 && cp <= 0x1f37f) return 'bounce';
  if (cp >= 0x1f950 && cp <= 0x1f96f) return 'bounce';
  if (cp >= 0x1f9c0 && cp <= 0x1f9c9) return 'bounce';

  // Travel and transport
  if (cp >= 0x1f680 && cp <= 0x1f6ff) return 'spin';

  // Celebration, sports and objects
  if (cp >= 0x1f380 && cp <= 0x1f3ff) return 'pulse';

  // Clothing and people
  if (cp >= 0x1f451 && cp <= 0x1f463) return 'pulse';

  // Landmarks
  if (cp >= 0x1f5fb && cp <= 0x1f5ff) return 'spin';

  // Objects
  if (cp >= 0x1f4a0 && cp <= 0x1f4ff) return 'pulse';
  if (cp >= 0x1f500 && cp <= 0x1f5ff) return 'pulse';
  if (cp >= 0x1f9e0 && cp <= 0x1f9ff) return 'pulse';

  // Colored shapes
  if (cp >= 0x1f7e0 && cp <= 0x1f7eb) return 'pulse';

  // Pinched fingers, pinching hand
  if (cp >= 0x1f90c && cp <= 0x1f90f) return 'like';

  // Objects and sports equipment
  if (cp >= 0x1f93f && cp <= 0x1f94f) return 'pulse';

  // Ninja, disguised face, face holding back tears, clothing
  if (cp >= 0x1f977 && cp <= 0x1f97f) return 'bounce';

  // White cane, hair styles
  if (cp >= 0x1f9af && cp <= 0x1f9b3) return 'bounce';

  // Ice cube, bubble tea, troll, standing/kneeling/deaf person
  if (cp >= 0x1f9ca && cp <= 0x1f9cf) return 'bounce';

  // Symbols & Pictographs Extended-A (newer emoji: melting face, goose, ...)
  if (cp >= 0x1fa70 && cp <= 0x1fa7f) return 'bounce';
  if (cp >= 0x1fa80 && cp <= 0x1fa8f) return 'bounce';
  if (cp >= 0x1fa90 && cp <= 0x1faaf) return 'pulse';
  if (cp >= 0x1fab0 && cp <= 0x1fabf) return 'bounce';
  if (cp >= 0x1fac0 && cp <= 0x1facf) return 'bounce';
  if (cp >= 0x1fad0 && cp <= 0x1fadf) return 'bounce';
  if (cp >= 0x1fae0 && cp <= 0x1faef) return 'bounce';
  if (cp >= 0x1faf0 && cp <= 0x1faff) return 'bounce';

  // Regional indicators (flag halves)
  if (cp >= 0x1f1e6 && cp <= 0x1f1ff) return 'wave';

  // Symbols, arrows, dingbats, geometric shapes
  if (cp >= 0x2600 && cp <= 0x27bf) return 'pulse';
  if (cp >= 0x2b00 && cp <= 0x2bff) return 'pulse';
  if (cp >= 0x2190 && cp <= 0x21ff) return 'pulse';
  if (cp >= 0x2300 && cp <= 0x23ff) return 'pulse';
  if (cp >= 0x25a0 && cp <= 0x25ff) return 'pulse';
  if (cp >= 0x2900 && cp <= 0x297f) return 'pulse';
  if (cp === 0x00a9 || cp === 0x00ae || cp === 0x203c || cp === 0x2049) return 'pulse';
  if (cp === 0x2122 || cp === 0x2139 || cp === 0x3030 || cp === 0x303d) return 'pulse';
  if (cp === 0x3297 || cp === 0x3299) return 'pulse';

  return null;
}

/**
 * Resolves any emoji cluster to an animation kind. Never returns null.
 *
 * Works on the base code point, so skin tones, variation selectors and ZWJ
 * tails do not change the result: 👍🏽 and 👍 both resolve to `like`.
 */
export function animationForEmoji(cluster: string): EmojiAnimationKind {
  if (!cluster) return 'pop';
  if (FLAG.test(cluster)) return 'wave';
  if (KEYCAP.test(cluster)) return 'pulse';

  const cp = cluster.codePointAt(0) ?? 0;

  if (HEART.has(cp)) return 'heart';
  if (FIRE.has(cp)) return 'fire';
  if (CELEBRATE.has(cp)) return 'celebrate';

  const face = FACE[cp];
  if (face) return face;

  const gesture = GESTURE[cp];
  if (gesture) return gesture;

  return rangeKind(cp) ?? 'pop';
}

/** True when the emoji gets the heart-particle treatment. */
export function hasHeartParticles(cluster: string): boolean {
  return animationForEmoji(cluster) === 'heart';
}
