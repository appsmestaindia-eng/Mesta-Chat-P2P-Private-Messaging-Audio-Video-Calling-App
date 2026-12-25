import { GridTile, type GridParticipant } from '@/components/call/GroupVideoGrid';

/**
 * Desktop group call surface: one featured participant on a large stage, with
 * everyone else in a vertical rail beside it.
 *
 * The featured tile is chosen by the caller — the pinned participant, else the
 * first remote peer — so the layout never reflows on its own while someone is
 * talking. The speaking ring still moves with the active speaker inside each
 * tile, which is what keeps the active-speaker behaviour intact.
 *
 * Every participant keeps a tile, so nobody is dropped from view when the room
 * grows; the rail scrolls instead of shrinking the tiles to stamps.
 */
export function GroupDesktopStage({
  participants,
  featuredId,
}: {
  participants: GridParticipant[];
  featuredId: string | null;
}) {
  const featured = participants.find((p) => p.id === featuredId) ?? participants[0];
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
