/**
 * Runtime Web Push capability probe.
 *
 * Android WebView and Chrome are different engines with different feature sets,
 * so nothing here is inferred from the user agent alone. Every capability is
 * tested directly, and the probe never requests permission — it only reads.
 */

export interface WebPushCapabilities {
  /** True when the page runs inside an Android WebView (`; wv` UA marker). */
  isWebView: boolean;
  /** True when the FreeWebToApk shell is present. */
  isFreeWebToApk: boolean;
  secureContext: boolean;
  serviceWorker: boolean;
  pushManager: boolean;
  pushManagerSubscribe: boolean;
  notificationApi: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
  serviceWorkerRegistration: boolean;
  showNotification: boolean;
  /** Human-readable names of every missing capability. */
  missing: string[];
  /** True only when the complete subscribe → deliver flow can work. */
  supported: boolean;
  /** One sentence explaining the verdict. */
  reason: string;
}

function detectWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /;\s*wv\)/.test(navigator.userAgent);
}

function detectFreeWebToApk(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof (window as unknown as Record<string, unknown>).WebToApk === 'object';
}

/**
 * Reads every capability without side effects.
 *
 * `PushManager.prototype.subscribe` is checked on the constructor rather than on
 * a live registration, so the verdict is available before any service worker
 * has been registered.
 */
export async function probeWebPush(): Promise<WebPushCapabilities> {
  const isWebView = detectWebView();
  const isFreeWebToApk = detectFreeWebToApk();
  const secureContext = typeof window !== 'undefined' && window.isSecureContext === true;

  const serviceWorker = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  const pushManager = typeof window !== 'undefined' && 'PushManager' in window;
  const notificationApi = typeof window !== 'undefined' && 'Notification' in window;

  const pushManagerSubscribe =
    pushManager &&
    typeof (window as unknown as { PushManager?: { prototype?: { subscribe?: unknown } } })
      .PushManager?.prototype?.subscribe === 'function';

  const notificationPermission: NotificationPermission | 'unsupported' = notificationApi
    ? Notification.permission
    : 'unsupported';

  let serviceWorkerRegistration = false;
  let showNotification = false;

  if (serviceWorker) {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      serviceWorkerRegistration = Boolean(registration);
      showNotification = typeof registration?.showNotification === 'function';
    } catch {
      serviceWorkerRegistration = false;
    }
  }

  const missing: string[] = [];
  if (!secureContext) missing.push('Secure context (HTTPS)');
  if (!serviceWorker) missing.push('Service Worker API');
  if (!pushManager) missing.push('PushManager');
  if (pushManager && !pushManagerSubscribe) missing.push('PushManager.subscribe');
  if (!notificationApi) missing.push('Notification API');

  const supported = missing.length === 0;

  let reason: string;
  if (supported) {
    reason = 'Web Push is fully available in this runtime.';
  } else if (isWebView) {
    reason =
      `This Android WebView is missing ${missing.join(', ')}. ` +
      'WebView does not implement the Push API, so background push cannot work here ' +
      'regardless of the service worker. Native delivery (FCM) is required.';
  } else {
    reason = `This browser is missing ${missing.join(', ')}.`;
  }

  return {
    isWebView,
    isFreeWebToApk,
    secureContext,
    serviceWorker,
    pushManager,
    pushManagerSubscribe,
    notificationApi,
    notificationPermission,
    serviceWorkerRegistration,
    showNotification,
    missing,
    supported,
    reason,
  };
}

/** Short label for status banners. */
export function capabilityLabel(value: boolean): string {
  return value ? 'available' : 'missing';
}
