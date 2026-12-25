/**
 * Featured-tile selection for the desktop group stage.
 *
 * The grid on tablet and mobile is deliberately not speaker-driven: promoting
 * whoever talks would reflow every tile each time someone clears their throat.
 * A single large stage is different — there the whole point is that the person
 * talking is the one you are looking at.
 *
 * The rule below keeps that from thrashing. A manual pin wins outright. Failing
 * that, the current featured tile keeps the stage for as long as it is speaking,
 * so a person mid-sentence is never displaced by a cough from across the room.
 * Only when the featured tile falls silent does another speaker take over.
 */

export interface FeaturedCandidate {
  id: string;
  speaking: boolean;
  isSelf: boolean;
}

/**
 * Returns the id that should lead the stage.
 *
 * `currentId` is the previously featured participant, which is what makes the
 * choice sticky. Pass `null` on the first render.
 */
export function resolveFeatured(
  candidates: FeaturedCandidate[],
  pinnedId: string | null,
  currentId: string | null,
): string | null {
  if (candidates.length === 0) return null;

  // A pin is an explicit instruction from the user; nothing overrides it.
  if (pinnedId && candidates.some((c) => c.id === pinnedId)) return pinnedId;

  const current = currentId ? candidates.find((c) => c.id === currentId) : undefined;

  // Hold the stage while the featured participant is still talking.
  if (current?.speaking) return current.id;

  // Otherwise hand it to whoever is speaking now.
  const speaker = candidates.find((c) => c.speaking);
  if (speaker) return speaker.id;

  // Silence: leave the stage where it is rather than snapping back.
  if (current) return current.id;

  // First render with nobody talking: lead with a remote peer, not yourself.
  return (candidates.find((c) => !c.isSelf) ?? candidates[0]).id;
}
