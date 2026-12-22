import { describe, expect, it } from 'vitest';
import { FLICK_VELOCITY, MIN_FLICK_DISTANCE, swipeDecision } from '@/components/movements/MovementCardStack';

const base = { threshold: 64, canNext: true, canPrev: true };

describe('swipeDecision', () => {
  it('commits a slow drag that passes the distance threshold', () => {
    expect(swipeDecision({ ...base, dy: -80, velocity: -0.1 })).toBe(1);
    expect(swipeDecision({ ...base, dy: 80, velocity: 0.1 })).toBe(-1);
  });

  it('ignores a slow drag that stays under the threshold', () => {
    expect(swipeDecision({ ...base, dy: -40, velocity: -0.1 })).toBe(0);
    expect(swipeDecision({ ...base, dy: 40, velocity: 0.1 })).toBe(0);
  });

  it('commits a quick flick even when the travel is short', () => {
    expect(swipeDecision({ ...base, dy: -40, velocity: -FLICK_VELOCITY })).toBe(1);
    expect(swipeDecision({ ...base, dy: 40, velocity: FLICK_VELOCITY })).toBe(-1);
  });

  it('never navigates on a fast tap with almost no travel', () => {
    expect(swipeDecision({ ...base, dy: -MIN_FLICK_DISTANCE + 1, velocity: -3 })).toBe(0);
    expect(swipeDecision({ ...base, dy: 0, velocity: 0 })).toBe(0);
  });

  it('never steps past the ends of the feed', () => {
    expect(swipeDecision({ ...base, canNext: false, dy: -200, velocity: -2 })).toBe(0);
    expect(swipeDecision({ ...base, canPrev: false, dy: 200, velocity: 2 })).toBe(0);
  });

  it('returns a single step regardless of how forceful the gesture is', () => {
    const violent = swipeDecision({ ...base, dy: -900, velocity: -12 });
    expect(violent).toBe(1);
    expect(Math.abs(violent)).toBe(1);
  });
});
