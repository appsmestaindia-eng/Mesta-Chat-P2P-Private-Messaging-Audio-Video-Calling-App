/**
 * WebToApp's push API.
 *
 * webtoapp.design does not register a bridge object. It injects global
 * functions into the page after load, so every call has to wait for
 * `executeWhenAppReady` and every function has to be feature-detected — calling
 * one in a browser throws a ReferenceError.
 *
 * The token is a credential. It is never logged, never rendered in full, and
 * never placed in a URL. Only `maskToken` output may reach the UI.
 */

import { supabase } from '@/db/supabase';

type WebToAppWindow = {
  getAppPlatform?: () => string | null;
  executeWhenAppReady?: (fn: () => void | Promise<void>) => void;
  getNotificationToken?: () => Promise<{ token?: string }>;
  notificationPermissionsGranted?: () => Promise<{ granted?: boolean }>;
  requestNotificationPermissions?: (openSettingsIfNecessary: boolean) => Promise<void>;
};

function api(): WebToAppWindow {
  return window as unknown as WebToAppWindow;
}

export function webtoappPlatform(): 'android' | 'ios' | null {
  const fn = api().getAppPlatform;
  if (typeof fn !== 'function') return null;
  try {
    const value = fn();
    return value === 'android' || value === 'ios' ? value : null;
  } catch {
    return null;
  }
}

export function isWebToApp(): boolean {
  return webtoappPlatform() !== null;
}

/**
 * Runs `fn` only inside the app, after WebToApp has injected its functions.
 * In a browser the callback never runs, which is the documented behaviour.
 */
export function whenAppReady(fn: () => void | Promise<void>): void {
  const run = api().executeWhenAppReady;
  if (typeof run !== 'function') return;
  try {
    run(fn);
  } catch {
    /* a broken helper must not break the page */
  }
}

export async function notificationPermissionGranted(): Promise<boolean | null> {
  const fn = api().notificationPermissionsGranted;
  if (typeof fn !== 'function') return null;
  try {
    const result = await fn();
    return result?.granted === true;
  } catch {
    return null;
  }
}

export async function requestNotificationPermission(openSettings = false): Promise<boolean> {
  const fn = api().requestNotificationPermissions;
  if (typeof fn !== 'function') return false;
  try {
    await fn(openSettings);
    return true;
  } catch {
    return false;
  }
}

export type WebToAppTokenResult = { ok: true; token: string } | { ok: false; error: string };

/** Reads the token. Callers must never log or render the returned value. */
export async function getWebToAppToken(): Promise<WebToAppTokenResult> {
  const fn = api().getNotificationToken;
  if (typeof fn !== 'function') {
    return { ok: false, error: 'getNotificationToken is not available in this build.' };
  }
  try {
    const result = await fn();
    const token = typeof result?.token === 'string' ? result.token : '';
    if (!token) return { ok: false, error: 'The app returned no push token.' };
    return { ok: true, token };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/** The only representation of a token that may reach the UI. */
export function maskToken(token: string): string {
  if (token.length <= 16) return '••••';
  return `${token.slice(0, 6)}…${token.slice(-4)} (${token.length} chars)`;
}

export type WebToAppRegistration =
  | { ok: true; created: boolean }
  | { ok: false; error: string };

/**
 * Registers this install's WebToApp token against the signed-in user.
 *
 * The token goes straight to `push-register`; it is never written to
 * `fcm_tokens`, because that table feeds an FCM sender that cannot deliver to a
 * WebToApp token.
 */
export async function registerWebToAppDevice(): Promise<WebToAppRegistration> {
  const platform = webtoappPlatform();
  if (!platform) return { ok: false, error: 'Not running inside the WebToApp shell.' };

  const granted = await notificationPermissionGranted();
  if (granted === false) {
    return { ok: false, error: 'Notifications are not allowed for this app.' };
  }

  const result = await getWebToAppToken();
  if (!result.ok) return { ok: false, error: result.error };

  const { data, error } = await supabase.functions.invoke('push-register', {
    body: {
      action: 'register',
      provider: 'webtoapp',
      token: result.token,
      platform,
      appVersion: navigator.userAgent.slice(0, 64),
    },
  });

  if (error) return { ok: false, error: error.message };
  const payload = data as { ok?: boolean; created?: boolean; error?: string } | null;
  if (!payload?.ok) return { ok: false, error: payload?.error ?? 'Registration failed.' };
  return { ok: true, created: payload.created === true };
}

export async function unregisterWebToAppDevice(): Promise<void> {
  if (!isWebToApp()) return;
  const result = await getWebToAppToken();
  if (!result.ok) return;
  await supabase.functions.invoke('push-register', {
    body: { action: 'unregister', provider: 'webtoapp', token: result.token },
  });
}

export type WebToAppStatus =
  | { kind: 'not-app' }
  | { kind: 'no-api' }
  | { kind: 'no-token'; error: string }
  | { kind: 'unregistered' }
  | { kind: 'active' }
  | { kind: 'error'; error: string };

/** Whether this install's token is registered to the signed-in account. */
export async function webtoappStatus(): Promise<WebToAppStatus> {
  if (!isWebToApp()) return { kind: 'not-app' };
  if (typeof api().getNotificationToken !== 'function') return { kind: 'no-api' };

  const result = await getWebToAppToken();
  if (!result.ok) return { kind: 'no-token', error: result.error };

  try {
    const { data, error } = await supabase.functions.invoke('push-register', {
      body: { action: 'check', provider: 'webtoapp', token: result.token },
    });
    if (error) return { kind: 'error', error: error.message };
    const payload = data as { registered?: boolean } | null;
    return payload?.registered === true ? { kind: 'active' } : { kind: 'unregistered' };
  } catch (err) {
    return { kind: 'error', error: err instanceof Error ? err.message : String(err) };
  }
}
