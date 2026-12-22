/**
 * Ring state for a Movement author's circle.
 *
 * Derived purely from story IDs plus the backend-confirmed viewed set, so a
 * movement that has been opened can never show an unread ring again, and a
 * freshly published movement always gets a fresh one.
 */
export type MovementRing = 'empty' | 'unseen' | 'seen';

export function movementRing(
  storyIds: readonly string[],
  viewed: ReadonlySet<string>,
): MovementRing {
  if (storyIds.length === 0) return 'empty';
  return storyIds.some((id) => !viewed.has(id)) ? 'unseen' : 'seen';
}
