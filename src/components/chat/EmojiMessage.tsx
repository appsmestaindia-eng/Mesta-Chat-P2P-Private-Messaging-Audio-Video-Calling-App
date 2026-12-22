import { ANIMATION_CLASS, animationForEmoji, hasHeartParticles } from '@/lib/emojiAnimation';
import { cn } from '@/lib/utils';

interface Props {
  emojis: string[];
  isOwn: boolean;
  /** False for messages already animated in this tab session. */
  animate: boolean;
}

const PARTICLE_COUNT = 4;

/**
 * Renders a message that is nothing but emoji at display size.
 *
 * Every emoji gets its own kind from the universal registry, staggered so a
 * pair or triple reads as a sequence rather than a single blob. The cap of
 * three emoji lives in `emojiOnly`, so this never animates a wall of emoji.
 */
export function EmojiMessage({ emojis, isOwn, animate }: Props) {
  const particles = animate && emojis.some(hasHeartParticles);

  return (
    <div
      className={cn(
        'relative flex flex-wrap items-center gap-1',
        emojis.length === 1 ? 'text-4xl md:text-5xl' : 'text-3xl md:text-4xl',
        isOwn ? 'justify-end' : 'justify-start',
      )}
    >
      {emojis.map((emoji, index) => (
        <span
          // Index is part of the key because a message may repeat the same emoji.
          key={`${emoji}-${index}`}
          className={cn(
            'inline-block leading-none',
            animate && ANIMATION_CLASS[animationForEmoji(emoji)],
          )}
          style={animate ? { animationDelay: `${index * 90}ms` } : undefined}
        >
          {emoji}
        </span>
      ))}

      {particles &&
        Array.from({ length: PARTICLE_COUNT }, (_, i) => (
          <span
            key={`particle-${i}`}
            aria-hidden
            className="mesta-emoji-particle pointer-events-none absolute bottom-1 text-base"
            style={{ left: `${16 + i * 22}%`, animationDelay: `${i * 140}ms` }}
          >
            ❤️
          </span>
        ))}
    </div>
  );
}
