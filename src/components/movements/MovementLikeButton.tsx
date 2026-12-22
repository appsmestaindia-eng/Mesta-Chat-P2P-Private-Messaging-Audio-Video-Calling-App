import { Heart } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

interface Props {
  liked: boolean;
  count: number;
  busy?: boolean;
  onToggle: () => void;
  className?: string;
}

/** Six evenly spaced sparks thrown out of the heart on a fresh like. */
const SPARKS = Array.from({ length: 6 }, (_, index) => (index * 360) / 6);

/**
 * The Movement like control.
 *
 * A like is a small event worth celebrating: the heart springs, a ring expands
 * and sparks fly out. Un-liking is deliberately quiet — the heart simply
 * empties, so removing a like never feels like a reward.
 */
export function MovementLikeButton({ liked, count, busy = false, onToggle, className }: Props) {
  const [burst, setBurst] = useState(0);

  return (
    <button
      type="button"
      disabled={busy}
      aria-pressed={liked}
      aria-label={liked ? 'Remove your like' : 'Like this movement'}
      onClick={() => {
        if (!liked) setBurst((value) => value + 1);
        onToggle();
      }}
      className={cn(
        'relative flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors disabled:opacity-60',
        liked
          ? 'border-like/60 bg-like/20 text-white'
          : 'border-white/25 text-white hover:bg-white/10',
        className,
      )}
    >
      <span className="relative flex h-5 w-5 items-center justify-center">
        <motion.span
          key={liked ? 'liked' : 'idle'}
          initial={liked ? { scale: 0.55 } : false}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 520, damping: 15 }}
          className="flex items-center justify-center"
        >
          <Heart
            className={cn(
              'h-5 w-5 transition-colors',
              liked ? 'fill-like text-like drop-shadow-[0_0_6px_hsl(var(--like)/0.55)]' : 'text-white',
            )}
            strokeWidth={liked ? 0 : 2}
          />
        </motion.span>

        <AnimatePresence>
          {burst > 0 && (
            <motion.span
              key={burst}
              className="pointer-events-none absolute inset-0"
              initial={{ opacity: 1 }}
              animate={{ opacity: 0 }}
              transition={{ duration: 0.6 }}
            >
              <motion.span
                className="absolute inset-0 rounded-full border-2 border-like"
                initial={{ scale: 0.4, opacity: 0.9 }}
                animate={{ scale: 2.8, opacity: 0 }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
              />
              {SPARKS.map((angle) => (
                <motion.span
                  key={angle}
                  className="absolute left-1/2 top-1/2 h-1 w-1 rounded-full bg-like"
                  initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                  animate={{
                    x: Math.cos((angle * Math.PI) / 180) * 22,
                    y: Math.sin((angle * Math.PI) / 180) * 22,
                    opacity: 0,
                    scale: 0.4,
                  }}
                  transition={{ duration: 0.55, ease: 'easeOut' }}
                />
              ))}
            </motion.span>
          )}
        </AnimatePresence>
      </span>

      <span className="tabular-nums">{count > 0 ? count : 'Like'}</span>
    </button>
  );
}
