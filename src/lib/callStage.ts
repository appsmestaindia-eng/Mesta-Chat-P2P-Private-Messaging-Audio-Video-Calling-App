/**
 * Pure view-mapping for the two-person call stage.
 *
 * A swap must never touch WebRTC. The peer connection, the MediaStream and its
 * tracks stay exactly as they are; only the mapping from participant to screen
 * region changes. Everything here is therefore a pure function over ids.
 */

export type StageLayout = 'mobile' | 'tablet' | 'desktop';

export const TABLET_MIN_WIDTH = 768;
export const DESKTOP_MIN_WIDTH = 1280;

export function stageLayout(width: number): StageLayout {
  if (width >= DESKTOP_MIN_WIDTH) return 'desktop';
  if (width >= TABLET_MIN_WIDTH) return 'tablet';
  return 'mobile';
}

export interface StageParticipant {
  id: string;
}

export interface StageView<T> {
  primary: T;
  secondary: T;
}

/**
 * Maps two participants onto the primary and floating regions.
 *
 * `primaryId` is a preference, not a requirement: if it names a participant who
 * is no longer in the call, the first participant takes the primary region. That
 * keeps the stage valid when someone leaves mid-swap.
 */
export function resolveStage<T extends StageParticipant>(
  participants: T[],
  primaryId: string | null,
): StageView<T> | null {
  if (participants.length !== 2) return null;
  const [first, second] = participants;
  const primary = primaryId === second.id ? second : first;
  const secondary = primary === first ? second : first;
  return { primary, secondary };
}

/** Returns the id that should occupy the primary region after a swap. */
export function swapPrimary(
  current: string | null,
  participants: StageParticipant[],
): string | null {
  if (participants.length !== 2) return current;
  const [first, second] = participants;
  const resolved = current === second.id ? second.id : first.id;
  return resolved === first.id ? second.id : first.id;
}

/** The participant that should start in the primary region. */
export function defaultPrimaryId<T extends StageParticipant & { isSelf?: boolean }>(
  participants: T[],
): string | null {
  if (participants.length !== 2) return null;
  const remote = participants.find((p) => !p.isSelf);
  return (remote ?? participants[0]).id;
}

export const TAP_MAX_DISTANCE = 8;
export const TAP_MAX_DURATION_MS = 350;

/**
 * Distinguishes a tap from a drag on the floating preview.
 *
 * The preview is both draggable and tappable, so a pointer sequence that barely
 * moved and ended quickly is a swap request; anything else is a reposition.
 */
export function isTapGesture(dx: number, dy: number, durationMs: number): boolean {
  return Math.hypot(dx, dy) <= TAP_MAX_DISTANCE && durationMs <= TAP_MAX_DURATION_MS;
}

export interface StageMetrics {
  /** Floating preview size in CSS pixels. */
  previewWidth: number;
  previewHeight: number;
  /** Corner radius of the primary video surface. */
  radius: number;
  /** Space reserved below the stage for the control bar. */
  controlsInset: number;
  /** Space reserved above the stage for the header. */
  headerInset: number;
  /** Horizontal breathing room around the primary video. */
  gutter: number;
}

export function stageMetrics(layout: StageLayout): StageMetrics {
  if (layout === 'desktop') {
    return {
      previewWidth: 176,
      previewHeight: 240,
      radius: 20,
      controlsInset: 128,
      headerInset: 96,
      gutter: 48,
    };
  }
  if (layout === 'tablet') {
    return {
      previewWidth: 148,
      previewHeight: 200,
      radius: 18,
      controlsInset: 120,
      headerInset: 88,
      gutter: 24,
    };
  }
  return {
    previewWidth: 104,
    previewHeight: 148,
    radius: 16,
    controlsInset: 116,
    headerInset: 76,
    gutter: 8,
  };
}
