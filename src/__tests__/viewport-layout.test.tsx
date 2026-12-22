import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { applyNativeInsets, installViewportSync, measureViewportHeight } from '@/lib/viewport';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', display_name: 'Ada', is_super_admin: false },
    signOut: vi.fn(),
  }),
}));
vi.mock('@/hooks/use-presence', () => ({ usePresence: () => undefined }));
vi.mock('@/hooks/use-scheduled-dispatcher', () => ({ useScheduledDispatcher: () => undefined }));
vi.mock('@/hooks/useAlertSound', () => ({ useAlertSound: () => undefined }));
vi.mock('@/hooks/useUnreadNotifications', () => ({ useUnreadNotifications: () => 0 }));
vi.mock('@/hooks/useUnseenMovements', () => ({ useUnseenMovements: () => false }));
vi.mock('@/lib/avatarCache', () => ({
  subscribeAvatarCache: () => () => undefined,
  avatarCacheVersion: () => 0,
}));
vi.mock('@/lib/deliveryAck', () => ({ startDeliveryAck: () => () => undefined }));
vi.mock('@/lib/lastSeen', () => ({ startLastSeen: () => undefined, stopLastSeen: () => undefined }));
vi.mock('@/lib/push', () => ({ syncPushSubscription: () => Promise.resolve() }));
vi.mock('@/lib/secretChats', () => ({
  fetchSecretSettings: () => Promise.resolve({ tap_count: 3 }),
}));
vi.mock('@/lib/storyUnread', () => ({
  refreshUnreadStories: () => Promise.resolve(),
  useUnreadStories: () => 0,
}));
vi.mock('@/services/privacy', () => ({
  fetchSessions: () => Promise.resolve([]),
  registerSession: () => Promise.resolve(null),
}));
vi.mock('@/services/storage', () => ({ avatarUrl: () => '' }));
vi.mock('@/components/call/CallOverlay', () => ({ CallOverlay: () => null }));
vi.mock('@/components/call/GroupCallOverlay', () => ({ default: () => null }));
vi.mock('@/components/call/GroupCallIncomingBanner', () => ({ default: () => null }));
vi.mock('@/components/notifications/NotificationPrompt', () => ({ NotificationPrompt: () => null }));
vi.mock('@/components/feedback/DailyFeedbackDialog', () => ({ default: () => null }));
vi.mock('@/components/pwa/InstallAppButton', () => ({ InstallAppButton: () => null }));
vi.mock('@/components/chat/TransferDock', () => ({ TransferDock: () => null }));
vi.mock('@/components/common/Logo', () => ({ Logo: () => <span>Mesta</span> }));

import { AppLayout } from '@/components/layouts/AppLayout';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<div>chats page</div>} />
          <Route path="chats/:id" element={<div>chat room</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  delete (window as unknown as { MestaNative?: unknown }).MestaNative;
  document.documentElement.removeAttribute('data-platform');
  document.documentElement.style.removeProperty('--app-height');
  document.documentElement.style.removeProperty('--native-inset-bottom');
});

describe('viewport measurement', () => {
  it('falls back to innerHeight without a visual viewport', () => {
    expect(measureViewportHeight()).toBe(window.innerHeight);
  });

  it('prefers the visual viewport height', () => {
    const original = window.visualViewport;
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: { height: 512, addEventListener: vi.fn(), removeEventListener: vi.fn() },
    });
    expect(measureViewportHeight()).toBe(512);
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: original });
  });

  it('reads insets from the native bridge', () => {
    (window as unknown as { MestaNative: unknown }).MestaNative = {
      isNativeApp: true,
      getInsets: () => ({ top: 24, bottom: 48 }),
    };
    expect(applyNativeInsets()).toBe(true);
    expect(document.documentElement.style.getPropertyValue('--native-inset-bottom')).toBe('48px');
    expect(document.documentElement.style.getPropertyValue('--native-inset-top')).toBe('24px');
  });

  it('reports no insets without a bridge', () => {
    expect(applyNativeInsets()).toBe(false);
  });

  it('clamps negative insets to zero', () => {
    (window as unknown as { MestaNative: unknown }).MestaNative = {
      getInsets: () => ({ bottom: -12 }),
    };
    applyNativeInsets();
    expect(document.documentElement.style.getPropertyValue('--native-inset-bottom')).toBe('0px');
  });
});

describe('viewport sync', () => {
  it('marks the platform on the root element', () => {
    const stop = installViewportSync();
    expect(document.documentElement.dataset.platform).toBe('browser');
    stop();
  });

  it('leaves a browser tab on 100dvh', () => {
    const stop = installViewportSync();
    expect(document.documentElement.style.getPropertyValue('--app-height')).toBe('');
    stop();
  });

  it('marks the native wrapper without publishing a height', () => {
    (window as unknown as { MestaNative: unknown }).MestaNative = { isNativeApp: true };
    const stop = installViewportSync();
    expect(document.documentElement.dataset.platform).toBe('native-android');
    // `100dvh` already equals the full WebView area. Publishing an equal value
    // only risks a rounding gap at the bottom of the screen.
    expect(document.documentElement.style.getPropertyValue('--app-height')).toBe('');
    stop();
  });

  it('shrinks the shell when a keyboard reduces the visual viewport', () => {
    (window as unknown as { MestaNative: unknown }).MestaNative = { isNativeApp: true };
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: { height: 300, addEventListener: () => undefined, removeEventListener: () => undefined },
    });
    const stop = installViewportSync();
    expect(document.documentElement.style.getPropertyValue('--app-height')).toBe('300px');
    stop();
    delete (window as unknown as { visualViewport?: unknown }).visualViewport;
  });

  it('ignores a small visual-viewport delta instead of leaving a gap', () => {
    (window as unknown as { MestaNative: unknown }).MestaNative = { isNativeApp: true };
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
    Object.defineProperty(window, 'visualViewport', {
      configurable: true,
      value: { height: 780, addEventListener: () => undefined, removeEventListener: () => undefined },
    });
    const stop = installViewportSync();
    expect(document.documentElement.style.getPropertyValue('--app-height')).toBe('');
    stop();
    delete (window as unknown as { visualViewport?: unknown }).visualViewport;
  });
});

describe('app shell layout', () => {
  it('sizes the shell from the measured height', () => {
    const { container } = renderAt('/app');
    const shell = container.firstElementChild as HTMLElement;
    expect(shell.className).toContain('h-[var(--app-height,100dvh)]');
  });

  it('keeps the bottom navigation in the flex column, not fixed', () => {
    renderAt('/app');
    const bottom = document.querySelector('nav.md\\:hidden') as HTMLElement;
    expect(bottom).toBeTruthy();
    expect(bottom.className).not.toContain('fixed');
    expect(bottom.className).toContain('shrink-0');
    expect(bottom.className).toContain('pb-[var(--inset-bottom)]');
  });

  it('does not reserve a magic bottom padding on the scroll area', () => {
    const { container } = renderAt('/app');
    const main = container.querySelector('main') as HTMLElement;
    expect(main.className).not.toContain('pb-20');
    expect(main.className).toContain('flex-1');
  });

  it('hides the bottom navigation inside a chat room', () => {
    renderAt('/app/chats/c1');
    expect(document.querySelector('nav.md\\:hidden')).toBeNull();
  });

  it('pads the header by the top inset', () => {
    const { container } = renderAt('/app');
    const header = container.querySelector('header') as HTMLElement;
    expect(header.className).toContain('pt-[var(--inset-top)]');
  });
});
