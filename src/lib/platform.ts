/**
 * Where is this build actually running?
 *
 * The install affordance must never appear inside the Android wrapper or an
 * already-installed PWA. User-agent sniffing alone is not enough — a WebView
 * and a Trusted Web Activity share the `; wv)` marker — so the order below
 * matters: explicit native bridges first, display-mode second, UA last.
 */

export type Platform = 'native-android' | 'native-ios' | 'pwa-standalone' | 'browser';

interface CapacitorLike {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
}

interface MestaNativeLike {
  /** A property in some wrappers, a `@JavascriptInterface` method in ours. */
  isNativeApp?: boolean | (() => boolean);
  platform?: string | (() => string);
}

export interface PlatformProbe {
  Capacitor?: CapacitorLike;
  MestaNative?: MestaNativeLike;
  /** Appilix injects its own interface; it exposes no platform flag. */
  Appilix?: unknown;
  AppilixInterface?: unknown;
  Android?: unknown;
  AndroidApp?: unknown;
  AndroidBridge?: unknown;
  ReactNativeWebView?: unknown;
  navigator: { userAgent: string; standalone?: boolean };
  matchMedia?: (query: string) => { matches: boolean };
}

function matches(probe: PlatformProbe, query: string): boolean {
  try {
    return probe.matchMedia?.(query)?.matches === true;
  } catch {
    return false;
  }
}

/**
 * Reads a bridge flag that may be a plain property or a Java method.
 *
 * `@JavascriptInterface fun isNativeApp(): Boolean` arrives in JavaScript as a
 * function, not a boolean, so a strict `=== true` check silently fails against
 * our own bridge and drops detection to the user-agent heuristic.
 */
function bridgeFlag(value: unknown): boolean {
  if (value === true) return true;
  if (typeof value === 'function') {
    try {
      return (value as () => unknown)() === true;
    } catch {
      return false;
    }
  }
  return false;
}

function bridgeString(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (typeof value === 'function') {
    try {
      const result = (value as () => unknown)();
      return typeof result === 'string' ? result : undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/** The Android WebView signature. Only used when no bridge and no display-mode. */
function looksLikeAndroidWebView(userAgent: string): boolean {
  if (/Appilix/i.test(userAgent)) return true;
  return /;\s*wv\)/.test(userAgent) && /Version\/\d/.test(userAgent);
}

export function detectPlatform(probe: PlatformProbe): Platform {
  // 1. Capacitor, if the wrapper is built on it.
  try {
    if (probe.Capacitor?.isNativePlatform?.() === true) {
      return probe.Capacitor.getPlatform?.() === 'ios' ? 'native-ios' : 'native-android';
    }
  } catch {
    /* a broken bridge must not break detection */
  }

  // 2. An explicit bridge flag from a custom WebView wrapper.
  if (bridgeFlag(probe.MestaNative?.isNativeApp)) {
    return bridgeString(probe.MestaNative?.platform) === 'ios' ? 'native-ios' : 'native-android';
  }

  // 3. Any other known wrapper bridge. Appilix exposes no platform flag, so
  //    the presence of its interface is the signal.
  if (
    probe.Appilix ||
    probe.AppilixInterface ||
    probe.Android ||
    probe.AndroidApp ||
    probe.ReactNativeWebView ||
    probe.AndroidBridge
  ) {
    return 'native-android';
  }

  // 4. Installed PWA. Checked before the UA heuristic because a Trusted Web
  //    Activity carries the same `; wv)` marker as a plain WebView.
  if (matches(probe, '(display-mode: standalone)') || matches(probe, '(display-mode: fullscreen)')) {
    return 'pwa-standalone';
  }
  if (probe.navigator.standalone === true) return 'pwa-standalone';

  // 5. Last resort: the WebView UA signature.
  if (looksLikeAndroidWebView(probe.navigator.userAgent)) return 'native-android';

  return 'browser';
}

function currentProbe(): PlatformProbe | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as PlatformProbe & { matchMedia?: (q: string) => MediaQueryList };
  return {
    Capacitor: win.Capacitor,
    MestaNative: win.MestaNative,
    Appilix: win.Appilix,
    AppilixInterface: win.AppilixInterface,
    Android: win.Android,
    AndroidApp: win.AndroidApp,
    AndroidBridge: win.AndroidBridge,
    ReactNativeWebView: win.ReactNativeWebView,
    navigator: window.navigator,
    matchMedia: win.matchMedia ? (q: string) => win.matchMedia!(q) : undefined,
  };
}

export function getPlatform(): Platform {
  const probe = currentProbe();
  return probe ? detectPlatform(probe) : 'browser';
}

export function isNativeApp(): boolean {
  const platform = getPlatform();
  return platform === 'native-android' || platform === 'native-ios';
}

export function isInstalledPwa(): boolean {
  return getPlatform() === 'pwa-standalone';
}

/**
 * The single decision the install UI is allowed to make. Anything other than a
 * plain browser tab is a no.
 */
export function shouldOfferInstall(): boolean {
  return getPlatform() === 'browser';
}
