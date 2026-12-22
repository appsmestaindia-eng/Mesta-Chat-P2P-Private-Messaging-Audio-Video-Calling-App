/**
 * FreeWebToApk (com.webtoapk.template) native bridge.
 *
 * Verified by parsing `classes2.dex` from the shipped APK: the JavaScript
 * interface is `com.webtoapk.template.WebViewActivity$x`, registered as
 * `window.WebToApk`, with 297 methods. `window.AppMint` is a JS namespace the
 * template builds on top of it, and it emits `appmint:<name>` CustomEvents.
 *
 * What the bridge does NOT have is any method that returns a push token. The
 * only token methods are `getFacebookAccessToken` and `requestIntegrityToken`.
 * `getPushToken` exists in the APK but belongs to OneSignal's internal
 * `PushTokenManager`, not to the bridge, so it is unreachable from JavaScript.
 *
 * The template's `AppMintMessagingService extends FirebaseMessagingService`
 * receives FCM messages natively and renders them itself. The registration
 * token never crosses into the WebView. That is why `pushToken()` below always
 * reports `not-exposed` instead of inventing a value.
 */

import { supabase } from '@/db/supabase';

type Bridge = Record<string, unknown>;

function bridge(): Bridge | null {
  const w = window as unknown as { WebToApk?: Bridge };
  return w.WebToApk && typeof w.WebToApk === 'object' ? w.WebToApk : null;
}

/** Methods confirmed present on `WebViewActivity$x` in the shipped APK. */
export const BRIDGE_PUSH_METHODS = [
  'requestNotificationPermission',
  'getNotificationPermission',
  'getNotificationState',
  'openNotificationSettings',
  'enableNotifications',
  'setPushUser',
  'getPushUser',
  'setPushTags',
  'getPushTags',
  'getPushInbox',
  'markPushRead',
  'clearPushInbox',
] as const;

export type BridgePushMethod = (typeof BRIDGE_PUSH_METHODS)[number];

export function isFreeWebToApk(): boolean {
  const b = bridge();
  if (!b) return false;
  return BRIDGE_PUSH_METHODS.some((name) => typeof b[name] === 'function');
}

export function bridgeMethodReport(): Record<BridgePushMethod, boolean> {
  const b = bridge();
  const out = {} as Record<BridgePushMethod, boolean>;
  for (const name of BRIDGE_PUSH_METHODS) {
    out[name] = typeof b?.[name] === 'function';
  }
  return out;
}

function call<T>(name: string, ...args: unknown[]): T | null {
  const b = bridge();
  const fn = b?.[name];
  if (typeof fn !== 'function') return null;
  try {
    return (fn as (...a: unknown[]) => T).apply(b, args);
  } catch {
    return null;
  }
}

/** `getNotificationPermission()` returns a status string, not a boolean. */
export function notificationPermission(): string | null {
  const value = call<unknown>('getNotificationPermission');
  if (typeof value === 'string') return value;
  if (typeof value === 'boolean') return value ? 'granted' : 'denied';
  return null;
}

export function notificationState(): string | null {
  const value = call<unknown>('getNotificationState');
  return typeof value === 'string' ? value : null;
}

export function requestNotificationPermission(): boolean {
  const b = bridge();
  if (typeof b?.requestNotificationPermission !== 'function') return false;
  try {
    (b.requestNotificationPermission as () => unknown)();
    return true;
  } catch {
    return false;
  }
}

export function openNotificationSettings(): boolean {
  const b = bridge();
  if (typeof b?.openNotificationSettings !== 'function') return false;
  try {
    (b.openNotificationSettings as () => unknown)();
    return true;
  } catch {
    return false;
  }
}

export type PushTokenResult =
  | { ok: true; token: string }
  | { ok: false; reason: 'not-native' | 'not-exposed' | 'error'; detail: string };

/** True once the builder ships a `getPushToken` method on the bridge. */
export function hasPushTokenMethod(): boolean {
  return typeof bridge()?.getPushToken === 'function';
}

/** Accepts a bare token string or a JSON envelope `{ token }`. */
function parseToken(raw: unknown): string | null {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed) as { token?: unknown };
        return typeof parsed.token === 'string' && parsed.token ? parsed.token : null;
      } catch {
        return null;
      }
    }
    return trimmed;
  }
  if (raw && typeof raw === 'object') {
    const token = (raw as { token?: unknown }).token;
    return typeof token === 'string' && token ? token : null;
  }
  return null;
}

/**
 * Always fails on this APK, by design of the template.
 *
 * Returning a fabricated token here would register a device that can never
 * receive a message, so the failure is reported instead of hidden.
 */
export function pushToken(): PushTokenResult {
  if (!isFreeWebToApk()) {
    return {
      ok: false,
      reason: 'not-native',
      detail: 'Not running inside the FreeWebToApk shell.',
    };
  }
  const b = bridge();
  const fn = b?.getPushToken;
  if (typeof fn !== 'function') {
    return {
      ok: false,
      reason: 'not-exposed',
      detail:
        'The bridge exposes no getPushToken method. AppMintMessagingService holds the FCM token natively and never passes it to JavaScript.',
    };
  }
  try {
    const token = parseToken((fn as () => unknown).call(b));
    if (!token) {
      return { ok: false, reason: 'error', detail: 'getPushToken() returned no token.' };
    }
    return { ok: true, token };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Subscribes to native token refreshes.
 *
 * The native side dispatches `appmint:push` with `{ token }` in `detail` after
 * Firebase rotates the registration token. Returns an unsubscribe function.
 */
export function onPushToken(handler: (token: string) => void): () => void {
  const listener = (event: Event) => {
    const detail = (event as CustomEvent<unknown>).detail;
    const token = parseToken(detail);
    if (token) handler(token);
  };
  window.addEventListener('appmint:push', listener);
  return () => window.removeEventListener('appmint:push', listener);
}

/** The only representation of a token that may reach the UI. */
export function maskToken(token: string): string {
  if (token.length <= 16) return '••••';
  return `${token.slice(0, 6)}…${token.slice(-4)} (${token.length} chars)`;
}

export type NativeRegistration = { ok: true } | { ok: false; error: string };

/**
 * Registers this install's FCM token against the signed-in user.
 *
 * Provider is `fcm` because the token is a real Firebase registration token
 * from the app's own project (`mesta-chat-a0225`), so the existing FCM HTTP v1
 * sender can deliver to it. It is never written to `push_devices` as
 * `webtoapp`, and never to `fcm_tokens` under a different provider.
 */
export async function registerFreeWebToApkDevice(): Promise<NativeRegistration> {
  const result = pushToken();
  if (!result.ok) return { ok: false, error: result.detail };

  const { data, error } = await supabase.functions.invoke('push-register', {
    body: {
      action: 'register',
      provider: 'fcm',
      token: result.token,
      platform: 'android',
      appId: 'com.mestachat.mestatech',
    },
  });
  if (error) return { ok: false, error: error.message };
  const payload = data as { ok?: boolean; error?: string } | null;
  if (!payload?.ok) return { ok: false, error: payload?.error ?? 'Registration failed.' };
  return { ok: true };
}

export async function unregisterFreeWebToApkDevice(): Promise<void> {
  const result = pushToken();
  if (!result.ok) return;
  await supabase.functions.invoke('push-register', {
    body: { action: 'unregister', provider: 'fcm', token: result.token },
  });
}
