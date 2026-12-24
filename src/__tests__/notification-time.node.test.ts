import { describe, expect, it } from 'vitest';
import { minutesInZone } from '../../supabase/functions/_shared/time';

describe('minutesInZone', () => {
  const noonUtc = new Date('2026-12-24T12:00:00Z');

  it('reads the clock in the user zone, not UTC', () => {
    expect(minutesInZone(noonUtc, 'Asia/Kolkata')).toBe(17 * 60 + 30);
    expect(minutesInZone(noonUtc, 'UTC')).toBe(12 * 60);
  });

  it('falls back to India for a missing or invalid zone', () => {
    expect(minutesInZone(noonUtc, null)).toBe(17 * 60 + 30);
    expect(minutesInZone(noonUtc, 'Not/AZone')).toBe(17 * 60 + 30);
  });
});
