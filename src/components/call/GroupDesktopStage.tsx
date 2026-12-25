import { Pin } from 'lucide-react';
import { useEffect, useState } from 'react';
import { GridTile, type GridParticipant } from '@/components/call/GroupVideoGrid';
import { resolveFeatured } from '@/lib/groupStage';
import { cn } from '@/lib/utils';

/**
 * Desktop group call surface: one featured participant on a large stage, with
 * everyone else in a vertical rail beside it.
 *
 * The featured tile follows the active speaker, which is the point of a single
 * large stage — the person talking is the one you are looking at. `resolveFeatured`
 * makes that sticky, so the stage only moves when the current occupant falls
 * silent, and a manual pin always wins.
 *
 * Every participant keeps a tile, so nobody is dropped from view when the room
 * grows; the rail scrolls instead of shrinking the tiles to stamps.
 */
export function GroupDesktopStage({
  participants,
  pinnedId,
}: {
  participants: GridParticipant[];
  pinnedId: string | null;
}) {
  const [featuredId, setFeaturedId] = useState<string | null>(null);
  const next = resolveFeatured(participants, pinnedId, featuredId);

  // The choice is sticky, so it has to survive renders; the effect keeps the
  // stored id in step with what the rule just decided.
  useEffect(() => {
    if (next !== featuredId) setFeaturedId(next);
  }, [next, featuredId]);

  const featured = participants.find((p) => p.id === next) ?? participants[0];
  if (!featured) return null;

  const rest = participants.filter((p) => p.id !== featured.id);

  return (
    <div className="relative flex h-full w-full gap-3">
      {/* Same wash as the 1:1 stage: the featured tile should read as lit, not
          as a rectangle pasted onto the call background. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 55% 55% at 38% 45%, hsl(var(--call-surface-foreground) / 0.08), transparent 72%)',
        }}
      />

      <div className="relative flex min-w-0 flex-1 items-center justify-center">
        <div
          className={cn(
            'relative h-full w-full rounded-xl transition-shadow duration-200',
            featured.speaking && 'ring-2 ring-primary ring-offset-2 ring-offset-background',
          )}
        >
          <GridTile participant={featured} featured />
          {pinnedId && (
            <span className="pointer-events-none absolute left-3 top-3 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white">
              <Pin className="h-3 w-3" aria-hidden="true" />
              Pinned
            </span>
          )}
        </div>
      </div>

      {rest.length > 0 && (
        <div className="relative flex w-48 shrink-0 flex-col gap-2 overflow-y-auto xl:w-64">
          {rest.map((participant) => (
            <div key={participant.id} className="aspect-video w-full shrink-0">
              <GridTile participant={participant} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
