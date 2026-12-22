import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  bridgeMethodReport,
  isFreeWebToApk,
  notificationPermission,
  notificationState,
  openNotificationSettings,
  pushToken,
  requestNotificationPermission,
} from '@/lib/freewebtoapk';

function installBridge(bridge: Record<string, unknown>) {
  (window as unknown as { WebToApk?: unknown }).WebToApk = bridge;
}

afterEach(() => {
  delete (window as unknown as { WebToApk?: unknown }).WebToApk;
  vi.restoreAllMocks();
});

describe('FreeWebToApk bridge detection', () => {
  it('reports absent when no bridge is injected', () => {
    expect(isFreeWebToApk()).toBe(false);
    expect(pushToken()).toMatchObject({ ok: false, reason: 'not-native' });
  });

  it('detects the bridge from a single known method', () => {
    installBridge({ requestNotificationPermission: () => undefined });
    expect(isFreeWebToApk()).toBe(true);
  });

  it('ignores an unrelated global', () => {
    installBridge({ somethingElse: () => undefined });
    expect(isFreeWebToApk()).toBe(false);
  });

  it('maps every known method to its presence', () => {
    installBridge({ getNotificationPermission: () => 'granted', setPushUser: () => undefined });
    const report = bridgeMethodReport();
    expect(report.getNotificationPermission).toBe(true);
    expect(report.setPushUser).toBe(true);
    expect(report.getPushInbox).toBe(false);
  });
});

describe('FreeWebToApk permission APIs', () => {
  it('reads a string permission status', () => {
    installBridge({ getNotificationPermission: () => 'granted' });
    expect(notificationPermission()).toBe('granted');
  });

  it('normalises a boolean permission status', () => {
    installBridge({ getNotificationPermission: () => true });
    expect(notificationPermission()).toBe('granted');
  });

  it('returns null when the method is missing', () => {
    installBridge({});
    expect(notificationPermission()).toBeNull();
    expect(notificationState()).toBeNull();
  });

  it('survives a throwing bridge method', () => {
    installBridge({
      getNotificationPermission: () => {
        throw new Error('bridge exploded');
      },
    });
    expect(notificationPermission()).toBeNull();
  });

  it('reports whether the request was dispatched', () => {
    const spy = vi.fn();
    installBridge({ requestNotificationPermission: spy });
    expect(requestNotificationPermission()).toBe(true);
    expect(spy).toHaveBeenCalled();
  });

  it('returns false when the request method is absent', () => {
    installBridge({});
    expect(requestNotificationPermission()).toBe(false);
    expect(openNotificationSettings()).toBe(false);
  });
});

describe('FreeWebToApk token retrieval', () => {
  it('never fabricates a token, even with a live bridge', () => {
    installBridge({
      requestNotificationPermission: () => undefined,
      getNotificationPermission: () => 'granted',
    });
    const result = pushToken();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('not-exposed');
      expect(result.detail).toContain('AppMintMessagingService');
    }
  });
});
