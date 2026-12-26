import { describe, expect, it } from 'vitest';
import { closeUnanswered } from '@/lib/ringLimit';
import { ringbackSample } from '@/lib/sounds';

const loudest = (from: number, to: number) => {
  let max = 0;
  for (let t = from; t < to; t += 1 / 8000) max = Math.max(max, Math.abs(ringbackSample(t)));
  return max;
};

describe('unanswered calls', () => {
  it('closes a call that still rings', async () => {
    expect(await closeUnanswered(async () => true, async () => 'ringing')).toBe('missed');
  });
  it('leaves a call answered in the last moment alone', async () => {
    expect(await closeUnanswered(async () => false, async () => 'active')).toBe('answered');
  });
  it('closes without a network too', async () => {
    expect(await closeUnanswered(() => Promise.reject(new Error('offline')), async () => null)).toBe('unknown');
  });
});

describe('ringback', () => {
  it('rings twice, then waits', () => {
    expect(loudest(0.05, 0.35)).toBeGreaterThan(0.8);
    expect(loudest(0.41, 0.59)).toBe(0);
    expect(loudest(0.65, 0.95)).toBeGreaterThan(0.8);
    expect(loudest(1.01, 2.99)).toBe(0);
    expect(loudest(3.05, 3.35)).toBeGreaterThan(0.8);
  });
});
