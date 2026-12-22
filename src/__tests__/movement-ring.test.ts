import { describe, expect, it } from 'vitest';
import { movementRing } from '@/lib/movementRing';

describe('movementRing', () => {
  it('reports empty when the author has no live movements', () => {
    expect(movementRing([], new Set())).toBe('empty');
  });

  it('reports unseen for a single unviewed movement', () => {
    expect(movementRing(['a'], new Set())).toBe('unseen');
  });

  it('reports seen once every movement has a backend view record', () => {
    expect(movementRing(['a'], new Set(['a']))).toBe('seen');
  });

  it('stays unseen while any movement in the group is unviewed', () => {
    expect(movementRing(['a', 'b'], new Set(['a']))).toBe('unseen');
  });

  it('clears only when the whole group is viewed', () => {
    expect(movementRing(['a', 'b'], new Set(['a', 'b']))).toBe('seen');
  });

  it('gives a newly published movement a fresh unseen ring', () => {
    const viewed = new Set(['a']);
    expect(movementRing(['a'], viewed)).toBe('seen');
    // Publishing adds a brand-new story id that cannot be in the viewed set.
    expect(movementRing(['a', 'new'], viewed)).toBe('unseen');
  });

  it('ignores view records for movements that are no longer live', () => {
    // 'expired' was viewed but is gone; only live ids are passed in.
    expect(movementRing(['a'], new Set(['a', 'expired']))).toBe('seen');
  });
});
