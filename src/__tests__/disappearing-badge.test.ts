import { describe, expect, it } from 'vitest';
import { formatRemaining } from '@/lib/expiryClock';

describe('formatRemaining', () => {
  it('counts down in m:ss', () => {
    expect(formatRemaining(65_000)).toBe('1:05');
    expect(formatRemaining(9_000)).toBe('0:09');
    expect(formatRemaining(600_000)).toBe('10:00');
  });

  it('adds hours for long timers', () => {
    expect(formatRemaining(3_600_000)).toBe('1:00:00');
    expect(formatRemaining(86_400_000)).toBe('24:00:00');
  });

  it('never shows a negative clock', () => {
    expect(formatRemaining(-5_000)).toBe('0:00');
    expect(formatRemaining(0)).toBe('0:00');
  });

  it('rounds up so the badge never reads 0:00 while time remains', () => {
    expect(formatRemaining(1)).toBe('0:01');
    expect(formatRemaining(999)).toBe('0:01');
    expect(formatRemaining(1_001)).toBe('0:02');
  });
});
