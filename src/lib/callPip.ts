/**
 * Picture-in-Picture capability detection for active calls.
 *
 * What a PWA can and cannot do here is narrow, and the distinction matters:
 *
 * - `autoPictureInPicture` on a <video> asks the browser to move that video into
 *   the system PiP window when the page is hidden. Chrome honours this on
 *   Android and desktop for a playing video element. It is a request, not a
 *   guarantee, and it is video-only.
 * - `documentPictureInPicture` can host arbitrary DOM in a floating window, but
 *   only on desktop Chrome, and only from a user gesture while the page is
 *   visible. It can never fire because the user pressed Home.
 * - An audio call has no video element, so no PiP surface exists at all. A PWA
 *   cannot draw a floating panel over another Android app.
 *
 * Nothing here claims more than the platform offers.
 */

export interface PipCapabilities {
  /** <video> can request automatic PiP when the page hides. */
  autoPictureInPicture: boolean;
  /** Arbitrary DOM can be moved into a floating window (desktop Chrome). */
  documentPictureInPicture: boolean;
  /** The browser exposes any PiP at all. */
  pictureInPictureEnabled: boolean;
}

export function readPipCapabilities(): PipCapabilities {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return {
      autoPictureInPicture: false,
      documentPictureInPicture: false,
      pictureInPictureEnabled: false,
    };
  }
  const videoProto = typeof HTMLVideoElement !== 'undefined' ? HTMLVideoElement.prototype : null;
  return {
    autoPictureInPicture: Boolean(videoProto && 'autoPictureInPicture' in videoProto),
    documentPictureInPicture: 'documentPictureInPicture' in window,
    pictureInPictureEnabled:
      'pictureInPictureEnabled' in document && Boolean(document.pictureInPictureEnabled),
  };
}

export type PipMode = 'auto-video' | 'none';

export interface PipPlanInput {
  isVideo: boolean;
  hasVideoTrack: boolean;
  caps: PipCapabilities;
}

/**
 * Decides whether an automatic PiP attempt is worth making.
 *
 * Audio calls always resolve to `none`: there is no video surface to promote,
 * and pretending otherwise would be a false claim in the UI.
 */
export function planPip({ isVideo, hasVideoTrack, caps }: PipPlanInput): PipMode {
  if (!isVideo || !hasVideoTrack) return 'none';
  if (!caps.autoPictureInPicture) return 'none';
  return 'auto-video';
}

/** Asks the browser to promote this video when the page hides. */
export function enableAutoPip(video: HTMLVideoElement): boolean {
  if (!('autoPictureInPicture' in video)) return false;
  try {
    (video as HTMLVideoElement & { autoPictureInPicture: boolean }).autoPictureInPicture = true;
    return true;
  } catch {
    return false;
  }
}

export function disableAutoPip(video: HTMLVideoElement): void {
  if (!('autoPictureInPicture' in video)) return;
  try {
    (video as HTMLVideoElement & { autoPictureInPicture: boolean }).autoPictureInPicture = false;
  } catch {
    // ignore
  }
}

/** Leaves the system PiP window, if one is open. Safe to call at any time. */
export async function exitPipIfActive(): Promise<void> {
  if (typeof document === 'undefined') return;
  if (!document.pictureInPictureElement) return;
  try {
    await document.exitPictureInPicture();
  } catch {
    // The window may already be closing.
  }
}

export function isPipActive(): boolean {
  return typeof document !== 'undefined' && document.pictureInPictureElement !== null;
}

/**
 * Human-readable capability summary, used by the call UI to explain why a
 * floating window is or is not available instead of silently doing nothing.
 */
export function pipSupportLabel(caps: PipCapabilities, isVideo: boolean): string {
  if (!isVideo) return 'Audio calls stay in the app; Android does not allow a floating panel over other apps.';
  if (caps.autoPictureInPicture) return 'Video continues in a floating window when you leave the app.';
  if (caps.pictureInPictureEnabled) return 'Tap the video to open picture-in-picture.';
  return 'This browser does not support picture-in-picture.';
}
