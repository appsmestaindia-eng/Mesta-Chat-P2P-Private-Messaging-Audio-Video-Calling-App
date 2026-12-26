/** How long an unanswered call rings, the same as the phone's own call alert. */
export const RING_LIMIT_MS = 45_000;

/**
 * The called phone waits a little longer: normally the caller ends the call,
 * and this only helps when the caller's phone has died meanwhile.
 */
export const INCOMING_LIMIT_MS = 55_000;

export type RingResult = 'missed' | 'answered' | 'unknown';

/**
 * Closes a call nobody answered. `save` only changes a call that is still
 * ringing, so an answer in the last moment wins.
 */
export async function closeUnanswered(
  save: () => Promise<boolean>,
  status: () => Promise<string | null>,
): Promise<RingResult> {
  try {
    if (await save()) return 'missed';
    return (await status()) === 'active' ? 'answered' : 'missed';
  } catch {
    return 'unknown';
  }
}
