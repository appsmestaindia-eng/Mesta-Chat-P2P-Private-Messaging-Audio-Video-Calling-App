// Device capability detection for call features that are not universally
// available. Screen sharing is a desktop-only capability: mobile and tablet
// browsers either omit getDisplayMedia entirely or expose a stub that throws.

import { hasNativeScreenShare } from '@/lib/androidApp';

export function canShareScreen(): boolean {
  // The Android app captures the screen natively.
  if (hasNativeScreenShare()) return true;
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false;
  if (typeof navigator.mediaDevices?.getDisplayMedia !== 'function') return false;
  // Touch-only devices report a coarse pointer with no hover. A desktop with a
  // touchscreen still reports hover, so it keeps the capability.
  const touchOnly = window.matchMedia?.('(hover: none) and (pointer: coarse)').matches ?? false;
  return !touchOnly;
}

export function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768;
}
