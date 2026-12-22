/**
 * Call layout arithmetic, kept pure so it can be tested without a browser.
 *
 * The participant count decides the mode; the viewport width only decides how
 * many columns a grid gets. Splitting it that way means a resize or rotation
 * never changes the mode, so the layout does not flip between "duo" and "grid"
 * while someone is mid-sentence.
 */

export type CallLayoutMode = 'solo' | 'duo' | 'grid' | 'dense';

/** Below this width a tile stops being readable, so we scroll instead. */
export const MIN_TILE_WIDTH = 132;
export const MIN_TILE_HEIGHT = 96;

export function layoutMode(count: number): CallLayoutMode {
  if (count <= 1) return 'solo';
  if (count === 2) return 'duo';
  if (count <= 9) return 'grid';
  return 'dense';
}

/**
 * Column count for a grid. Width-aware so a tablet does not get the phone
 * layout and a desktop does not get postage stamps.
 */
export function gridColumns(count: number, width: number): number {
  const mode = layoutMode(count);
  if (mode === 'solo' || mode === 'duo') return 1;

  const tablet = width >= 768;
  const desktop = width >= 1024;

  if (count <= 4) return 2;
  if (count <= 9) return tablet ? 3 : 2;
  return desktop ? 4 : tablet ? 3 : 2;
}

/**
 * True when the grid should scroll rather than shrink further. Ten or more
 * tiles on a phone cannot all fit at a legible size.
 */
export function shouldScroll(count: number, width: number): boolean {
  if (layoutMode(count) !== 'dense') return false;
  const cols = gridColumns(count, width);
  const rows = Math.ceil(count / cols);
  return rows * MIN_TILE_HEIGHT > 450;
}

/**
 * Whether the local self-view should be a floating tile rather than a grid
 * cell. In duo mode the local preview floats; in a grid it is a normal tile,
 * which is what stops it appearing twice.
 */
export function usesFloatingSelfView(count: number): boolean {
  return layoutMode(count) === 'duo';
}

/** The remote participant in a duo call, or null when there is not exactly one. */
export function duoRemote<T extends { isSelf: boolean }>(participants: T[]): T | null {
  if (participants.length !== 2) return null;
  return participants.find((p) => !p.isSelf) ?? null;
}

/** The local participant, or null. */
export function localParticipant<T extends { isSelf: boolean }>(participants: T[]): T | null {
  return participants.find((p) => p.isSelf) ?? null;
}
