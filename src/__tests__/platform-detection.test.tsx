import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { detectPlatform } from '@/lib/platform';
import type { PlatformProbe } from '@/lib/platform';

const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const ANDROID_WEBVIEW =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36';
const DESKTOP_CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

function probe(overrides: Partial<PlatformProbe> = {}): PlatformProbe {
  return {
    navigator: { userAgent: DESKTOP_CHROME },
    matchMedia: () => ({ matches: false }),
    ...overrides,
  };
}

describe('detectPlatform', () => {
  it('detects Capacitor on Android', () => {
    expect(
      detectPlatform(
        probe({
          Capacitor: { isNativePlatform: () => true, getPlatform: () => 'android' },
          navigator: { userAgent: ANDROID_CHROME },
        }),
      ),
    ).toBe('native-android');
  });

  it('detects Capacitor on iOS', () => {
    expect(
      detectPlatform(
        probe({ Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' } }),
      ),
    ).toBe('native-ios');
  });

  it('detects a custom MestaNative bridge', () => {
    expect(
      detectPlatform(probe({ MestaNative: { isNativeApp: true, platform: 'android' } })),
    ).toBe('native-android');
  });

  it('detects a React Native WebView', () => {
    expect(detectPlatform(probe({ ReactNativeWebView: {} }))).toBe('native-android');
  });

  it('detects a plain AndroidBridge', () => {
    expect(detectPlatform(probe({ AndroidBridge: {} }))).toBe('native-android');
  });

  it('survives a Capacitor bridge that throws', () => {
    expect(
      detectPlatform(
        probe({
          Capacitor: {
            isNativePlatform: () => {
              throw new Error('bridge gone');
            },
          },
        }),
      ),
    ).toBe('browser');
  });

  it('detects an installed PWA by display-mode', () => {
    expect(
      detectPlatform(
        probe({
          navigator: { userAgent: ANDROID_CHROME },
          matchMedia: (q) => ({ matches: q.includes('standalone') }),
        }),
      ),
    ).toBe('pwa-standalone');
  });

  it('detects an installed iOS PWA', () => {
    expect(
      detectPlatform(probe({ navigator: { userAgent: 'iPhone', standalone: true } })),
    ).toBe('pwa-standalone');
  });

  it('treats a Trusted Web Activity as an installed PWA, not a WebView', () => {
    // A TWA carries the same `; wv)` marker as a WebView. Display-mode wins.
    expect(
      detectPlatform(
        probe({
          navigator: { userAgent: ANDROID_WEBVIEW },
          matchMedia: (q) => ({ matches: q.includes('standalone') }),
        }),
      ),
    ).toBe('pwa-standalone');
  });

  it('falls back to the WebView UA when no bridge exists', () => {
    expect(detectPlatform(probe({ navigator: { userAgent: ANDROID_WEBVIEW } }))).toBe(
      'native-android',
    );
  });

  it('treats normal Android Chrome as a browser', () => {
    expect(detectPlatform(probe({ navigator: { userAgent: ANDROID_CHROME } }))).toBe('browser');
  });

  it('treats desktop Chrome as a browser', () => {
    expect(detectPlatform(probe())).toBe('browser');
  });
});

describe('InstallAppButton', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('renders nothing inside the native wrapper', async () => {
    vi.doMock('@/lib/platform', () => ({
      getPlatform: () => 'native-android',
      isNativeApp: () => true,
      isInstalledPwa: () => false,
      shouldOfferInstall: () => false,
    }));
    const { InstallAppButton } = await import('@/components/pwa/InstallAppButton');
    const { container } = render(<InstallAppButton />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText('Install app')).toBeNull();
  });

  it('renders nothing inside an installed PWA', async () => {
    vi.doMock('@/lib/platform', () => ({
      getPlatform: () => 'pwa-standalone',
      isNativeApp: () => false,
      isInstalledPwa: () => true,
      shouldOfferInstall: () => false,
    }));
    const { InstallAppButton } = await import('@/components/pwa/InstallAppButton');
    const { container } = render(<InstallAppButton />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders in a normal browser', async () => {
    vi.doMock('@/lib/platform', () => ({
      getPlatform: () => 'browser',
      isNativeApp: () => false,
      isInstalledPwa: () => false,
      shouldOfferInstall: () => true,
    }));
    const { InstallAppButton } = await import('@/components/pwa/InstallAppButton');
    render(<InstallAppButton />);
    expect(screen.getByText('Install app')).toBeTruthy();
  });
});

describe('detectPlatform with a Java bridge', () => {
  it('treats a callable isNativeApp as native', () => {
    expect(
      detectPlatform(probe({ MestaNative: { isNativeApp: () => true, platform: () => 'android' } })),
    ).toBe('native-android');
  });

  it('treats a callable isNativeApp returning false as not native', () => {
    expect(detectPlatform(probe({ MestaNative: { isNativeApp: () => false } }))).toBe('browser');
  });

  it('survives a bridge method that throws', () => {
    expect(
      detectPlatform(
        probe({
          MestaNative: {
            isNativeApp: () => {
              throw new Error('bridge gone');
            },
          },
        }),
      ),
    ).toBe('browser');
  });
});
