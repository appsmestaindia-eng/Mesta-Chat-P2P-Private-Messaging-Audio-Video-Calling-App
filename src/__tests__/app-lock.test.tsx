import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LOCK_OPTIONS, hashPin, readLock, writeLock } from '@/lib/appLock';
import {
  clearSessionUnlock,
  isSessionUnlocked,
  markSessionUnlocked,
} from '@/lib/appLockSession';

const mockUser = { id: 'user-1' };
let mockProfile: Record<string, unknown> = { app_lock_enabled: false };

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: mockUser, profile: mockProfile }),
}));

vi.mock('@/db/supabase', () => ({
  supabase: { from: () => ({ update: () => ({ eq: () => Promise.resolve({}) }) }) },
}));

import { AppLockGate } from '@/components/security/AppLockGate';

describe('lock timing options', () => {
  it('offers exactly the supported windows', () => {
    expect(LOCK_OPTIONS.map((option) => option.value)).toEqual([
      0, 30_000, 60_000, 300_000, 900_000,
    ]);
  });

  it('labels immediately as the first option', () => {
    expect(LOCK_OPTIONS[0]).toEqual({ label: 'Immediately', value: 0 });
  });
});

describe('unlock state', () => {
  beforeEach(() => clearSessionUnlock());

  it('starts locked', () => {
    expect(isSessionUnlocked('user-1')).toBe(false);
  });

  it('is scoped to one account', () => {
    markSessionUnlocked('user-1');
    expect(isSessionUnlocked('user-1')).toBe(true);
    expect(isSessionUnlocked('user-2')).toBe(false);
  });

  it('clears on lock', () => {
    markSessionUnlocked('user-1');
    clearSessionUnlock();
    expect(isSessionUnlocked('user-1')).toBe(false);
  });
});

describe('pin storage', () => {
  it('never stores the PIN itself', async () => {
    writeLock('user-1', { enabled: true });
    const hash = await hashPin('1234');
    writeLock('user-1', { pinHash: hash });
    const raw = window.localStorage.getItem('mesta:lock:user-1') ?? '';
    expect(raw).not.toContain('1234');
    expect(readLock('user-1').pinHash).toBe(hash);
  });

  it('hashes deterministically', async () => {
    expect(await hashPin('1234')).toBe(await hashPin('1234'));
    expect(await hashPin('1234')).not.toBe(await hashPin('4321'));
  });
});

describe('AppLockGate', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearSessionUnlock();
    mockProfile = { app_lock_enabled: false };
  });

  it('renders children when App Lock is off', () => {
    render(
      <AppLockGate>
        <div>PRIVATE CONTENT</div>
      </AppLockGate>,
    );
    expect(screen.getByText('PRIVATE CONTENT')).toBeTruthy();
  });

  it('hides private content on a fresh load when App Lock is on', async () => {
    writeLock('user-1', { enabled: true, pinHash: await hashPin('1234') });
    render(
      <AppLockGate>
        <div>PRIVATE CONTENT</div>
      </AppLockGate>,
    );
    expect(screen.queryByText('PRIVATE CONTENT')).toBeNull();
    expect(screen.getByText('MestaChat is locked')).toBeTruthy();
  });

  it('does not render children while a new device needs setup', () => {
    mockProfile = { app_lock_enabled: true };
    render(
      <AppLockGate>
        <div>PRIVATE CONTENT</div>
      </AppLockGate>,
    );
    expect(screen.queryByText('PRIVATE CONTENT')).toBeNull();
    expect(screen.getByText('Set up App Lock on this device')).toBeTruthy();
  });
});
