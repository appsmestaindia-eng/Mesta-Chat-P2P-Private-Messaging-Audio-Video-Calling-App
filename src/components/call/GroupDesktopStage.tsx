import { useEffect, useState } from 'react';
import { GridTile, type GridParticipant } from '@/components/call/GroupVideoGrid';
import { resolveFeatured } from '@/lib/groupStage';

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
    <div className="flex h-full w-full gap-3">
      <div className="min-w-0 flex-1">
        <GridTile participant={featured} />
      </div>

      {rest.length > 0 && (
        <div className="flex w-48 shrink-0 flex-col gap-2 overflow-y-auto xl:w-60">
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
