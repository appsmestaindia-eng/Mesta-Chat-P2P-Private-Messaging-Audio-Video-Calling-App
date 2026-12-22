import { cn } from '@/lib/utils';

/**
 * The active-speaker treatment.
 *
 * A ring that breathes rather than a hard border swap: the tile keeps its size
 * and position, so a speaker change never reflows the grid. Both pieces are
 * opacity-driven, which the compositor can handle without layout work.
 */
export function SpeakerRing({ active }: { active: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300 motion-reduce:transition-none',
        active ? 'opacity-100' : 'opacity-0',
      )}
    >
      <span className="mesta-speaker-ring absolute inset-0 rounded-[inherit]" />
    </span>
  );
}

/** Three bars next to the name, so the indicator is not colour-only. */
export function SpeakingBars({ active }: { active: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex h-3 shrink-0 items-end gap-[2px] transition-opacity duration-200 motion-reduce:transition-none',
        active ? 'opacity-100' : 'opacity-0',
      )}
    >
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className="mesta-speaking-bar w-[2px] rounded-full bg-current"
          style={{ animationDelay: `${index * 130}ms` }}
        />
      ))}
    </span>
  );
}
