import { describe, expect, it } from 'vitest';
import { formatLastSeen } from '@/lib/formatLastSeen';

const NOW = new Date('2026-12-19T20:30:00');

const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();

describe('formatLastSeen', () => {
  it('reports a timestamp under a minute as just now', () => {
    expect(formatLastSeen(ago(20_000), NOW)).toBe('Last seen just now');
  });

  it('uses singular units for exactly one minute and one hour', () => {
    expect(formatLastSeen(ago(60_000), NOW)).toBe('Last seen 1 minute ago');
    expect(formatLastSeen(ago(3_600_000), NOW)).toBe('Last seen 1 hour ago');
  });

  it('uses plural units for several minutes and hours', () => {
    expect(formatLastSeen(ago(5 * 60_000), NOW)).toBe('Last seen 5 minutes ago');
    expect(formatLastSeen(ago(3 * 3_600_000), NOW)).toBe('Last seen 3 hours ago');
  });

  it('reports the previous calendar day as yesterday', () => {
    expect(formatLastSeen('2026-12-18T22:00:00', NOW)).toBe('Last seen yesterday');
  });

  it('falls back to an absolute date and time for older timestamps', () => {
    const result = formatLastSeen('2026-12-01T20:30:00', NOW);
    expect(result).toMatch(/^Last seen on .+ at .+$/);
    expect(result).not.toContain('ago');
  });

  it('never returns a negative duration for a future timestamp', () => {
    expect(formatLastSeen('2026-12-20T00:00:00', NOW)).toBe('Last seen just now');
  });

  it('degrades gracefully on an unparseable value', () => {
    expect(formatLastSeen('not-a-date', NOW)).toBe('Last seen recently');
  });
});
