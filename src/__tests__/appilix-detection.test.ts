import { describe, expect, it } from 'vitest';
import { detectPlatform, type PlatformProbe } from '@/lib/platform';

const APPILIX_UA =
  'Mozilla/5.0 (Linux; Android 13; SM-A536B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36';

function probe(overrides: Partial<PlatformProbe> = {}): PlatformProbe {
  return {
    navigator: { userAgent: APPILIX_UA },
    matchMedia: () => ({ matches: false }),
    ...overrides,
  };
}

describe('Appilix native detection', () => {
  it('detects the Appilix interface even without a platform flag', () => {
    expect(detectPlatform(probe({ Appilix: {} }))).toBe('native-android');
  });

  it('detects the AppilixInterface global', () => {
    expect(detectPlatform(probe({ AppilixInterface: {} }))).toBe('native-android');
  });

  it('detects a generic Android interface', () => {
    expect(detectPlatform(probe({ Android: {} }))).toBe('native-android');
  });

  it('detects Appilix from the user agent alone', () => {
    expect(
      detectPlatform(
        probe({ navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 13) Appilix/1.0' } }),
      ),
    ).toBe('native-android');
  });

  it('still treats a plain desktop browser as a browser', () => {
    expect(
      detectPlatform(
        probe({
          navigator: {
            userAgent:
              'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          },
        }),
      ),
    ).toBe('browser');
  });

  it('keeps an installed PWA out of the native branch', () => {
    expect(
      detectPlatform(
        probe({
          matchMedia: (q: string) => ({ matches: q.includes('standalone') }),
        }),
      ),
    ).toBe('pwa-standalone');
  });
});
