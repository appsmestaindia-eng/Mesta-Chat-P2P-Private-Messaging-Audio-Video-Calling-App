/**
 * Screen capture constraints shared by 1:1 and group calls.
 *
 * `displaySurface: 'monitor'` asks the browser to preselect "Entire screen"
 * instead of a window or tab. It is a hint, not a command — the picker is owned
 * by the browser and the user can still choose otherwise.
 *
 * `surfaceSwitching` and `selfBrowserSurface` are Chrome-only switches that
 * remove the "share this tab instead" button and hide the current tab from the
 * list. There is no API switch that removes the window (per-app) option; only
 * the browser's own picker decides what it offers.
 */
export const SCREEN_SHARE_CONSTRAINTS: DisplayMediaStreamOptions = {
  video: { displaySurface: 'monitor' } as MediaTrackConstraints,
  audio: false,
  surfaceSwitching: 'exclude',
  selfBrowserSurface: 'exclude',
} as DisplayMediaStreamOptions;
