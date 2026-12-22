/**
 * Suppresses the browser's native video context menu on Movements playback.
 *
 * Long-pressing a <video> on Android Chrome opens a menu with "Copy video
 * frame", "Download video frame" and "Picture-in-Picture". Those are browser
 * affordances we do not want on someone else's Movement, and the frame-copy
 * items leak a still of media the viewer is only meant to watch.
 *
 * Scope is deliberately narrow: this attaches to one element and only cancels
 * `contextmenu`, `dragstart` and `copy`. Touch start/move/end are untouched, so
 * vertical scrolling, tap-to-pause and the story swipe zones keep working.
 * Picture-in-Picture is not disabled — it is re-exposed through our own button,
 * which is the only remaining way to reach it once the native menu is gone.
 */
export function guardVideoContextMenu(element: HTMLElement): () => void {
  const block = (event: Event) => {
    event.preventDefault();
  };

  // `contextmenu` covers the long-press menu and right-click. `dragstart` stops
  // a desktop drag-out of the video. `copy` stops the keyboard/selection path
  // to the same frame data.
  element.addEventListener('contextmenu', block);
  element.addEventListener('dragstart', block);
  element.addEventListener('copy', block);

  return () => {
    element.removeEventListener('contextmenu', block);
    element.removeEventListener('dragstart', block);
    element.removeEventListener('copy', block);
  };
}

/** True when the browser exposes the Picture-in-Picture API. */
export function canPictureInPicture(): boolean {
  return typeof document !== 'undefined' && 'pictureInPictureEnabled' in document
    ? document.pictureInPictureEnabled
    : false;
}

/**
 * Toggles PiP for one video element. Returns the new state, or null when the
 * browser refused (no API, or the element is not ready).
 */
export async function togglePictureInPicture(video: HTMLVideoElement): Promise<boolean | null> {
  if (!canPictureInPicture()) return null;
  try {
    if (document.pictureInPictureElement === video) {
      await document.exitPictureInPicture();
      return false;
    }
    await video.requestPictureInPicture();
    return true;
  } catch {
    return null;
  }
}
