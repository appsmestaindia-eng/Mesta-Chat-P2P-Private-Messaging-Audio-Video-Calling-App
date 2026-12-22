/**
 * Native screenshot / screen-recording guard.
 *
 * The Android shell exposes `window.MestaSecure.set(boolean)`. A normal browser
 * has no such object, so every call is feature-detected and skipped — the web
 * build behaves exactly as before, with no visual change.
 */
type SecureBridge = { set?: (on: boolean) => void };

function bridge(): SecureBridge | null {
  if (typeof window === 'undefined') return null;
  const candidate = (window as unknown as { MestaSecure?: SecureBridge }).MestaSecure;
  return candidate && typeof candidate.set === 'function' ? candidate : null;
}

/** Turns the native capture block on or off. Safe to call on every render path. */
export function setSecureMode(on: boolean): void {
  try {
    bridge()?.set?.(on);
  } catch {
    // A native bridge that throws must never break navigation.
  }
}

export function secureModeSupported(): boolean {
  return bridge() !== null;
}
