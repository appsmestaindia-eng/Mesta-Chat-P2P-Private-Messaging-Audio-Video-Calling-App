/**
 * FCM registration for the Android APK.
 *
 * The WebView cannot talk to Firebase directly — there is no Firebase JS SDK in
 * this bundle and no service worker in the APK. The native wrapper owns the
 * token and exposes it through `MestaNative`; this module only moves that token
 * into Supabase so the server can address the device.
 *
 * Registration goes through the `fcm-register` Edge Function rather than a
 * direct table write. The function derives the user from the JWT, so the client
 * cannot name an account — RLS on `fcm_tokens` says the same thing, and both
 * are kept because the service role bypasses RLS.
 *
 * Web Push is untouched: a user can hold both a browser subscription and an FCM
 * token, and `push-send` fans out to whichever exist.
 */

import { supabase } from '@/db/supabase';

export interface FcmBridge {
  /** The current registration token, or null before Firebase has one. */
  getFcmToken?: () => string | null;
  /** Deletes the token on the device. Called on sign-out. */
  deleteFcmToken?: () => boolean;
  /** Fires when Firebase rotates the token. */
  onTokenRefresh?: (callback: (token: string) => void) => void;
  /** Asks for POST_NOTIFICATIONS on Android 13+. Returns false if denied. */
  requestNotificationPermission?: () => boolean;
  /** Stable per-install identifier. */
  getDeviceId?: () => string | null;
  /** Firebase Android app id or package name. */
  getAppId?: () => string | null;
  getAppVersion?: () => string | null;
}

export type FcmFailure = 'no-bridge' | 'no-token' | 'permission' | 'server';

export type FcmResult =
  | { ok: true; created: boolean }
  | { ok: false; reason: FcmFailure; error: string };

export function getFcmBridge(): FcmBridge | null {
  if (typeof window === 'undefined') return null;
  const bridge = (window as unknown as { MestaNative?: FcmBridge }).MestaNative;
  return bridge ?? null;
}

/** True only when the wrapper actually exposes a token. */
export function fcmSupported(): boolean {
  return typeof getFcmBridge()?.getFcmToken === 'function';
}

function read<T>(fn: (() => T) | undefined): T | null {
  if (typeof fn !== 'function') return null;
  try {
    return fn();
  } catch {
    return null;
  }
}

async function callRegister(body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const { data, error } = await supabase.functions.invoke('fcm-register', { body });
  if (error) {
    // supabase-js collapses every non-2xx into one generic message; the reason
    // the server gave is in the response body.
    let message = error.message;
    const response = (error as { context?: Response }).context;
    if (response && typeof response.clone === 'function') {
      try {
        const payload = (await response.clone().json()) as { error?: unknown };
        if (typeof payload?.error === 'string' && payload.error) message = payload.error;
      } catch {
        // Body was not JSON — keep the transport message.
      }
    }
    throw new Error(message);
  }
  if (data?.error) throw new Error(String(data.error));
  return data as Record<string, unknown>;
}

export type FcmStatus =
  | { kind: 'no-bridge' }
  | { kind: 'no-token'; error: string }
  | { kind: 'unregistered'; error: string }
  | { kind: 'active' }
  | { kind: 'error'; error: string };

/**
 * Whether *this* device's token is registered to the signed-in account.
 *
 * Deliberately does not request permission — a status check must never open a
 * dialog. `registerFcmToken` is the only place that asks.
 */
export async function fcmStatus(): Promise<FcmStatus> {
  const bridge = getFcmBridge();
  if (!bridge?.getFcmToken) return { kind: 'no-bridge' };

  const token = read(bridge.getFcmToken);
  if (!token) {
    return {
      kind: 'no-token',
      error:
        'Firebase has not issued a token yet. Check that google-services.json is in the APK, that notifications are allowed for Mesta Chat, and that the device has Google Play services.',
    };
  }

  try {
    const data = await callRegister({ action: 'check', token });
    if (data.registered === true) return { kind: 'active' };
    return {
      kind: 'unregistered',
      error: 'This device has a Firebase token, but it is not registered to your account.',
    };
  } catch (err) {
    return {
      kind: 'error',
      error: err instanceof Error ? err.message : 'The registration status could not be read.',
    };
  }
}

/**
 * Reads the device token and registers it against the signed-in user.
 * Safe to call repeatedly — the server upserts on the token.
 */
export async function registerFcmToken(): Promise<FcmResult> {
  const bridge = getFcmBridge();
  if (!bridge?.getFcmToken) {
    return {
      ok: false,
      reason: 'no-bridge',
      error:
        'This build exposes no FCM token method, so Android push cannot register. Web Push is not available inside an Android WebView either — open Settings → Native diagnostics for the exact missing capability.',
    };
  }

  if (bridge.requestNotificationPermission) {
    const granted = read(bridge.requestNotificationPermission);
    if (granted === false) {
      return {
        ok: false,
        reason: 'permission',
        error:
          'Notification permission was denied. Enable notifications for Mesta Chat in Android settings, then reopen the app.',
      };
    }
  }

  const token = read(bridge.getFcmToken);
  if (!token) {
    return {
      ok: false,
      reason: 'no-token',
      error:
        'Firebase has not issued a token yet. Check that google-services.json is in the APK and that the device has Google Play services.',
    };
  }

  try {
    const data = await callRegister({
      action: 'register',
      token,
      platform: 'android',
      deviceId: read(bridge.getDeviceId),
      appId: read(bridge.getAppId),
      appVersion: read(bridge.getAppVersion),
      deviceLabel: typeof navigator === 'undefined' ? null : navigator.userAgent.slice(0, 120),
    });
    return { ok: true, created: data.created === true };
  } catch (err) {
    return {
      ok: false,
      reason: 'server',
      error: err instanceof Error ? err.message : 'The device could not be registered.',
    };
  }
}

/**
 * Retires this device's token. Called on sign-out so the next account on the
 * same phone does not inherit the previous user's notifications.
 */
export async function unregisterFcmToken(): Promise<void> {
  const bridge = getFcmBridge();
  const token = read(bridge?.getFcmToken);

  if (token) {
    try {
      await callRegister({ action: 'unregister', token });
    } catch {
      /* the server-side revoke is best effort; the device delete below still runs */
    }
  }

  try {
    bridge?.deleteFcmToken?.();
  } catch {
    /* the device-side delete is best effort */
  }
}

/**
 * Keeps the stored token current for the whole session: registers on mount,
 * follows Firebase's refresh callback, and re-checks when the app returns to
 * the foreground — a token can rotate while the app is backgrounded.
 */
export function startFcmTokenSync(): () => void {
  if (!fcmSupported()) return () => undefined;

  let cancelled = false;
  const sync = () => {
    if (cancelled) return;
    void registerFcmToken();
  };

  sync();

  // The Android bridge cannot hand a JS callback to Kotlin, so a rotated token
  // arrives as a DOM event. `onTokenRefresh` stays supported for wrappers that
  // can call back directly.
  const onNativeToken = (event: Event) => {
    const token = (event as CustomEvent<{ token?: string }>).detail?.token;
    if (cancelled || !token) return;
    void callRegister({ action: 'register', token, platform: 'android' }).catch(() => undefined);
  };
  window.addEventListener('mesta:fcm-token', onNativeToken);

  const bridge = getFcmBridge();
  try {
    bridge?.onTokenRefresh?.((token) => {
      if (cancelled || !token) return;
      void callRegister({ action: 'register', token, platform: 'android' }).catch(() => undefined);
    });
  } catch {
    /* a broken refresh hook must not stop the initial registration */
  }

  const onVisible = () => {
    if (document.visibilityState === 'visible') sync();
  };
  window.addEventListener('pageshow', sync);
  window.addEventListener('mesta:native-ready', sync);
  document.addEventListener('visibilitychange', onVisible);

  return () => {
    cancelled = true;
    window.removeEventListener('pageshow', sync);
    window.removeEventListener('mesta:native-ready', sync);
    window.removeEventListener('mesta:fcm-token', onNativeToken);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
