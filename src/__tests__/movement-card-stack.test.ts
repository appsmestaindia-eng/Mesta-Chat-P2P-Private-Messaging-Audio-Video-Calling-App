import { describe, expect, it } from 'vitest';
import {
  cardMetrics,
  formatClock,
  initials,
  movementLabel,
  progressRatio,
  wheelStyle,
} from '@/components/movements/MovementCardStack';

describe('progressRatio', () => {
  it('uses the real media clock', () => {
    expect(progressRatio(0, 18)).toBe(0);
    expect(progressRatio(9, 18)).toBe(0.5);
    expect(progressRatio(18, 18)).toBe(1);
  });

  it('never exceeds one or goes negative', () => {
    expect(progressRatio(30, 18)).toBe(1);
    expect(progressRatio(-2, 18)).toBe(0);
  });

  it('stays at zero until duration is known', () => {
    expect(progressRatio(3, 0)).toBe(0);
    expect(progressRatio(3, Number.NaN)).toBe(0);
    expect(progressRatio(3, Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe('formatClock', () => {
  it('formats durations', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(18)).toBe('0:18');
    expect(formatClock(65)).toBe('1:05');
    expect(formatClock(600)).toBe('10:00');
  });

  it('handles unknown durations', () => {
    expect(formatClock(Number.NaN)).toBe('0:00');
    expect(formatClock(-4)).toBe('0:00');
  });
});

describe('initials', () => {
  it('derives avatar initials', () => {
    expect(initials('darshan')).toBe('DA');
    expect(initials('Ananya Rao')).toBe('AR');
    expect(initials('')).toBe('?');
  });
});

describe('cardMetrics', () => {
  it('gives text, photo and video the same frame', () => {
    const a = cardMetrics(390, 1200);
    const b = cardMetrics(390, 1200);
    expect(a).toEqual(b);
    expect(a.cardW).toBe(390);
    expect(a.mediaH).toBeCloseTo(390 / (4 / 5), 5);
  });

  it('keeps one frame aspect regardless of the media inside', () => {
    const { cardW, mediaH } = cardMetrics(390, 1200);
    expect(cardW / mediaH).toBeCloseTo(4 / 5, 5);
  });

  it('never exceeds the maximum card width', () => {
    expect(cardMetrics(1200, 1200).cardW).toBe(420);
  });

  it('caps the frame height on short viewports', () => {
    expect(cardMetrics(390, 600).mediaH).toBe(312);
  });

  it('never collapses below the minimum media height', () => {
    expect(cardMetrics(200, 300).mediaH).toBe(180);
  });

  it('keeps the footer outside the media box', () => {
    const { mediaH, cardH } = cardMetrics(390, 1200);
    expect(cardH - mediaH).toBe(56);
  });
});

describe('wheelStyle', () => {
  const STEP = 500;

  it('shows only the active card at rest', () => {
    expect(wheelStyle(0, 0, STEP).opacity).toBe(1);
    expect(wheelStyle(-1, 0, STEP).opacity).toBe(0);
    expect(wheelStyle(1, 0, STEP).opacity).toBe(0);
  });

  it('fades the next card in from below on an upward swipe', () => {
    const active = wheelStyle(0, -STEP / 2, STEP);
    const incoming = wheelStyle(1, -STEP / 2, STEP);
    const other = wheelStyle(-1, -STEP / 2, STEP);
    expect(active.opacity).toBeLessThan(1);
    expect(incoming.opacity).toBeGreaterThan(0);
    expect(other.opacity).toBe(0);
  });

  it('fades the previous card in from above on a downward swipe', () => {
    const incoming = wheelStyle(-1, STEP / 2, STEP);
    const other = wheelStyle(1, STEP / 2, STEP);
    expect(incoming.opacity).toBeGreaterThan(0);
    expect(other.opacity).toBe(0);
  });

  it('settles the incoming card exactly at the centre', () => {
    expect(wheelStyle(1, -STEP, STEP).y).toBe(0);
    expect(wheelStyle(1, -STEP, STEP).opacity).toBe(1);
    expect(wheelStyle(-1, STEP, STEP).y).toBe(0);
    expect(wheelStyle(-1, STEP, STEP).opacity).toBe(1);
  });

  it('keeps the active card under the finger while dragging', () => {
    expect(wheelStyle(0, -120, STEP).y).toBe(-120);
    expect(wheelStyle(0, 90, STEP).y).toBe(90);
  });

  it('never lets a neighbour exceed full opacity mid-drag', () => {
    for (const dy of [-40, -200, -499, -900]) {
      expect(wheelStyle(1, dy, STEP).opacity).toBeLessThanOrEqual(1);
    }
  });
});
