import { useSyncExternalStore } from 'react';
import { DESKTOP_MIN_WIDTH } from '@/lib/callStage';

const QUERY = `(min-width: ${DESKTOP_MIN_WIDTH}px)`;

let query: MediaQueryList | null = null;

function mediaQuery(): MediaQueryList | null {
  if (typeof window === 'undefined') return null;
  if (!query) query = window.matchMedia(QUERY);
  return query;
}

function subscribe(onChange: () => void): () => void {
  const list = mediaQuery();
  if (!list) return () => {};
  list.addEventListener('change', onChange);
  return () => list.removeEventListener('change', onChange);
}

function getSnapshot(): boolean {
  return mediaQuery()?.matches ?? true;
}

/**
 * True at desktop widths only, using the same 1280px boundary as the call
 * layout so "desktop" means one thing across the app.
 *
 * One shared MediaQueryList backs every caller: a message list with hundreds of
 * bubbles still registers a single resize listener rather than one per bubble.
 */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => true);
}
