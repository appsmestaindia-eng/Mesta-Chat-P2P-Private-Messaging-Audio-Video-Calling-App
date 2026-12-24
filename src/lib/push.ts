import { isNativeApp } from '@/lib/platform';
import { db } from '@/services/db';

const VAPID_PUBLIC_KEY = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) ?? '';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

function sameKey(a: ArrayBuffer | null, b: Uint8Array): boolean {
  if (!a) return false;
  const left = new Uint8Array(a);
  if (left.length !== b.length) return false;
  for (let i = 0; i < left.length; i += 1) if (left[i] !== b[i]) return false;
  return true;
}

export function pushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function notificationPermission(): NotificationPermission | 'unsupported' {
  if (!pushSupported()) return 'unsupported';
  return Notification.permission;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator) || isNativeApp()) return null;
  try {
    return await navigator.serviceWorker.register('/sw.js');
  } catch {
    return null;
  }
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) return null;
  return registration.pushManager.getSubscription();
}

async function saveSubscription(userId: string, subscription: PushSubscription): Promise<string | null> {
  const json = subscription.toJSON();
  const { error } = await db.from('push_subscriptions').upsert(
    {
      user_id: userId,
      endpoint: json.endpoint,
      p256dh: json.keys?.p256dh ?? '',
      auth: json.keys?.auth ?? '',
      user_agent: navigator.userAgent,
      platform: 'web',
      last_seen_at: new Date().toISOString(),
      revoked_at: null,
    },
    { onConflict: 'endpoint' },
  );
  return error ? error.message : null;
}

/**
 * Creates or repairs the push subscription.
 *
 * A subscription is bound to the VAPID public key that created it. If the key
 * was rotated, the browser keeps handing back the old subscription and every
 * send fails with 403 from the push service. Comparing the stored key and
 * re-subscribing is the only way to recover without the user clearing site data.
 */
export async function enablePush(userId: string): Promise<{ ok: boolean; error?: string }> {
  if (!pushSupported()) return { ok: false, error: 'Push notifications are not supported on this device.' };
  if (!VAPID_PUBLIC_KEY) return { ok: false, error: 'Push is not configured for this build.' };

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return { ok: false, error: 'Notification permission was not granted.' };

  const registration = (await navigator.serviceWorker.getRegistration()) ?? (await registerServiceWorker());
  if (!registration) return { ok: false, error: 'The service worker could not be registered.' };
  await navigator.serviceWorker.ready;

  const key = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
  let existing = await registration.pushManager.getSubscription();

  if (existing && !sameKey(existing.options?.applicationServerKey ?? null, key)) {
    await existing.unsubscribe().catch(() => undefined);
    existing = null;
  }

  const subscription =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: key as BufferSource,
    }));

  const error = await saveSubscription(userId, subscription);
  if (error) return { ok: false, error };
  return { ok: true };
}

/**
 * Silent repair pass, run on every app start. Never prompts for permission —
 * it only fixes a subscription that already exists but no longer matches the
 * current VAPID key, and refreshes the endpoint row in the database.
 */
export async function syncPushSubscription(userId: string): Promise<void> {
  if (!pushSupported() || !VAPID_PUBLIC_KEY) return;
  if (Notification.permission !== 'granted') return;

  try {
    const registration = (await navigator.serviceWorker.getRegistration()) ?? (await registerServiceWorker());
    if (!registration) return;
    await navigator.serviceWorker.ready;

    const key = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
    let existing = await registration.pushManager.getSubscription();

    if (existing && !sameKey(existing.options?.applicationServerKey ?? null, key)) {
      await existing.unsubscribe().catch(() => undefined);
      existing = null;
    }

    const subscription =
      existing ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key as BufferSource,
      }));

    await saveSubscription(userId, subscription);
  } catch (error) {
    console.warn('[push] subscription sync failed', error instanceof Error ? error.message : error);
  }
}

export async function disablePush(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await db
    .from('push_subscriptions')
    .update({ revoked_at: new Date().toISOString() })
    .eq('endpoint', subscription.endpoint);
  await subscription.unsubscribe();
}

export async function notifyNewMessage(messageId: string): Promise<void> {
  try {
    const { error } = await db.functions.invoke('push-send', { body: { message_id: messageId } });
    if (error) {
      console.warn('[push] delivery request failed', error.message);
    }
  } catch (error) {
    console.warn('[push] delivery request threw', error instanceof Error ? error.message : error);
  }
}

/**
 * Nudges one group member who has not joined the running call.
 * The Edge Function re-checks membership and that the call is still active.
 */
export async function pingMember(
  conversationId: string,
  userId: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { data, error } = await db.functions.invoke('push-send', {
      body: { category: 'ping', conversation_id: conversationId, user_id: userId },
    });
    if (error) return { ok: false, error: error.message };
    const summary = data as { sent?: number } | null;
    if (!summary || (summary.sent ?? 0) === 0) {
      return { ok: false, error: 'They have no active device subscription.' };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'The reminder could not be sent.',
    };
  }
}

/**
 * Sends a real push to the caller's own devices. Used by the settings screen so
 * the user can confirm the whole path — subscription, VAPID keys, service
 * worker — actually reaches them.
 */
export async function sendTestNotification(): Promise<{ ok: boolean; error?: string }> {
  try {
    const { data, error } = await db.functions.invoke('push-send', {
      body: { category: 'test' },
    });
    if (error) return { ok: false, error: error.message };
    const summary = data as { sent?: number; skipped?: number } | null;
    if (!summary || (summary.sent ?? 0) === 0) {
      return {
        ok: false,
        error: 'No active device subscription. Enable notifications on this device first.',
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'The test notification could not be sent.',
    };
  }
}

export async function notifyCategory(
  category: 'call' | 'group_call' | 'invite' | 'movement',
  payload: { conversationId?: string; userId?: string; storyId?: string; callId?: string },
): Promise<void> {
  try {
    await db.functions.invoke('push-send', {
      body: {
        category,
        conversation_id: payload.conversationId,
        user_id: payload.userId,
        story_id: payload.storyId,
        callId: payload.callId,
      },
    });
  } catch (error) {
    console.warn('[push] category delivery threw', error instanceof Error ? error.message : error);
  }
}

/**
 * Ask the service worker to close the notification for a message that was
 * deleted for everyone, so the original text does not linger on the lock
 * screen after the message itself is gone.
 */
export function closeMessageNotification(messageId: string): void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  const worker = navigator.serviceWorker.controller;
  if (!worker) return;
  worker.postMessage({ type: 'mesta:close-notification', messageId });
}
