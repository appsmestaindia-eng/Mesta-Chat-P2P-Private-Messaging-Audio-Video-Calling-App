import { afterEach, describe, expect, it, vi } from 'vitest';
import { probeWebPush } from '@/lib/webpushCapability';

const WEBVIEW_UA =
  'Mozilla/5.0 (Linux; Android 13; SM-A536B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36';
const CHROME_UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

function setUserAgent(ua: string) {
  Object.defineProperty(window.navigator, 'userAgent', { value: ua, configurable: true });
}

function setSecureContext(value: boolean) {
  Object.defineProperty(window, 'isSecureContext', { value, configurable: true });
}

function setServiceWorker(registration: unknown) {
  Object.defineProperty(window.navigator, 'serviceWorker', {
    value: { getRegistration: async () => registration },
    configurable: true,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('probeWebPush', () => {
  it('detects the Android WebView from the wv UA marker', async () => {
    setUserAgent(WEBVIEW_UA);
    const caps = await probeWebPush();
    expect(caps.isWebView).toBe(true);
  });

  it('does not mistake desktop Chrome for a WebView', async () => {
    setUserAgent(CHROME_UA);
    const caps = await probeWebPush();
    expect(caps.isWebView).toBe(false);
  });

  it('names PushManager as the missing capability inside a WebView', async () => {
    setUserAgent(WEBVIEW_UA);
    setSecureContext(true);
    setServiceWorker({ showNotification: () => undefined });
    vi.stubGlobal('Notification', { permission: 'granted' });

    const caps = await probeWebPush();

    expect(caps.pushManager).toBe(false);
    expect(caps.supported).toBe(false);
    expect(caps.missing).toContain('PushManager');
    expect(caps.reason).toMatch(/WebView/);
    expect(caps.reason).toMatch(/PushManager/);
  });

  it('reports full support when every capability is present', async () => {
    setUserAgent(CHROME_UA);
    setSecureContext(true);
    setServiceWorker({ showNotification: () => undefined });
    class FakePushManager {
      subscribe() {
        return Promise.resolve(null);
      }
    }
    vi.stubGlobal('PushManager', FakePushManager);
    vi.stubGlobal('Notification', { permission: 'granted' });

    const caps = await probeWebPush();

    expect(caps.missing).toEqual([]);
    expect(caps.supported).toBe(true);
    expect(caps.pushManagerSubscribe).toBe(true);
    expect(caps.serviceWorkerRegistration).toBe(true);
  });

  it('flags a missing subscribe method even when PushManager exists', async () => {
    setUserAgent(CHROME_UA);
    setSecureContext(true);
    setServiceWorker(null);
    class EmptyPushManager {}
    vi.stubGlobal('PushManager', EmptyPushManager);
    vi.stubGlobal('Notification', { permission: 'default' });

    const caps = await probeWebPush();

    expect(caps.pushManager).toBe(true);
    expect(caps.pushManagerSubscribe).toBe(false);
    expect(caps.missing).toContain('PushManager.subscribe');
    expect(caps.supported).toBe(false);
  });

  it('never requests notification permission', async () => {
    setUserAgent(WEBVIEW_UA);
    const requestPermission = vi.fn();
    vi.stubGlobal('Notification', { permission: 'default', requestPermission });

    await probeWebPush();

    expect(requestPermission).not.toHaveBeenCalled();
  });

  it('reports an insecure context as missing', async () => {
    setUserAgent(CHROME_UA);
    setSecureContext(false);
    setServiceWorker(null);
    vi.stubGlobal('Notification', { permission: 'granted' });

    const caps = await probeWebPush();

    expect(caps.secureContext).toBe(false);
    expect(caps.missing).toContain('Secure context (HTTPS)');
  });
});
