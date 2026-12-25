import { setCallActive } from '@/lib/androidApp';

const running = new Set<string>();

/**
 * Tells the Android app whether any call is running. It follows the calls
 * themselves, not the call screen, which also disappears when the app locks.
 * Once no call is left, Android stops sharing the screen.
 */
export function reportCall(kind: 'direct' | 'group', active: boolean): void {
  const before = running.size > 0;
  if (active) running.add(kind);
  else running.delete(kind);
  const now = running.size > 0;
  if (before !== now) setCallActive(now);
}
