import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { watchShare } from '@/lib/shareWatch';

let connected = true;
const stop = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  connected = true;
  stop.mockClear();
});
afterEach(() => vi.useRealTimers());

it('stops a share once when the connection stays away', () => {
  const end = watchShare(() => connected, stop);
  vi.advanceTimersByTime(3000);
  connected = false;
  vi.advanceTimersByTime(5000);
  expect(stop).not.toHaveBeenCalled();
  vi.advanceTimersByTime(20_000);
  expect(stop).toHaveBeenCalledTimes(1);
  end();
});

it('survives a short dropout', () => {
  const end = watchShare(() => connected, stop);
  for (let i = 0; i < 5; i += 1) {
    connected = false;
    vi.advanceTimersByTime(3000);
    connected = true;
    vi.advanceTimersByTime(2000);
  }
  expect(stop).not.toHaveBeenCalled();
  end();
});

it('lets someone share in a group before others join', () => {
  connected = false;
  const end = watchShare(() => connected, stop);
  vi.advanceTimersByTime(60_000);
  expect(stop).not.toHaveBeenCalled();
  end();
});

it('can be run by Android while page timers are asleep', () => {
  const end = watchShare(() => false, stop, { wasConnected: true });
  const check = (window as unknown as { __mestaShareCheck: () => boolean }).__mestaShareCheck;
  expect(check()).toBe(true);
  vi.setSystemTime(Date.now() + 6000);
  expect(check()).toBe(false);
  expect(stop).toHaveBeenCalledTimes(1);
  end();
});
