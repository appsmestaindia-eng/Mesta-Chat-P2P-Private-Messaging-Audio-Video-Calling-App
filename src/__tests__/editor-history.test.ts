import { describe, expect, it } from 'vitest';
import {
  composeFilter,
  defaultText,
  EMPTY_DOC,
  type HistoryState,
  historyReducer,
  normalizeDoc,
  type OverlayDoc,
} from '@/components/movements/editor/core';

function docWith(x: number): OverlayDoc {
  return { ...EMPTY_DOC, texts: [defaultText({ x })] };
}

describe('historyReducer', () => {
  it('never leaves the cursor pointing past the stack when a commit is deduplicated', () => {
    let state: HistoryState<OverlayDoc> = { stack: [EMPTY_DOC], cursor: 0 };
    const same = docWith(0.5);

    // First commit is a real change.
    state = historyReducer(state, { type: 'commit', value: same });
    expect(state.cursor).toBe(1);
    expect(state.stack[state.cursor]).toBeDefined();

    // Repeating the identical document used to advance the cursor without
    // pushing, which made stack[cursor] undefined and crashed the editor.
    for (let i = 0; i < 25; i += 1) {
      state = historyReducer(state, { type: 'commit', value: same });
      expect(state.cursor).toBeLessThan(state.stack.length);
      expect(state.stack[state.cursor]).toBeDefined();
    }
    expect(state.stack).toHaveLength(2);
  });

  it('keeps the cursor valid after a reset followed by a deduplicated commit', () => {
    let state: HistoryState<OverlayDoc> = { stack: [EMPTY_DOC], cursor: 0 };
    state = historyReducer(state, { type: 'reset', value: EMPTY_DOC });
    state = historyReducer(state, { type: 'commit', value: EMPTY_DOC });
    expect(state.cursor).toBe(0);
    expect(state.stack[state.cursor]).toBeDefined();
  });

  it('bounds undo and redo', () => {
    let state: HistoryState<OverlayDoc> = { stack: [EMPTY_DOC], cursor: 0 };
    state = historyReducer(state, { type: 'undo' });
    expect(state.cursor).toBe(0);

    state = historyReducer(state, { type: 'commit', value: docWith(0.2) });
    state = historyReducer(state, { type: 'commit', value: docWith(0.4) });
    expect(state.cursor).toBe(2);

    state = historyReducer(state, { type: 'redo' });
    expect(state.cursor).toBe(2);

    state = historyReducer(state, { type: 'undo' });
    state = historyReducer(state, { type: 'undo' });
    expect(state.cursor).toBe(0);
    expect(state.stack[state.cursor]).toBeDefined();
  });

  it('drops the oldest entry past the limit and keeps the cursor on the newest', () => {
    let state: HistoryState<OverlayDoc> = { stack: [EMPTY_DOC], cursor: 0 };
    for (let i = 0; i < 80; i += 1) {
      state = historyReducer(state, { type: 'commit', value: docWith(i / 100) });
    }
    expect(state.stack).toHaveLength(60);
    expect(state.cursor).toBe(59);
    expect(state.stack[state.cursor]).toBeDefined();
  });

  it('discards the redo branch after a new commit', () => {
    let state: HistoryState<OverlayDoc> = { stack: [EMPTY_DOC], cursor: 0 };
    state = historyReducer(state, { type: 'commit', value: docWith(0.2) });
    state = historyReducer(state, { type: 'commit', value: docWith(0.4) });
    state = historyReducer(state, { type: 'undo' });
    state = historyReducer(state, { type: 'commit', value: docWith(0.9) });
    expect(state.stack).toHaveLength(3);
    expect(state.cursor).toBe(2);
    expect(state.stack[state.cursor].texts[0].x).toBe(0.9);
  });

  it('supports functional updates via commitWith', () => {
    let state: HistoryState<OverlayDoc> = { stack: [EMPTY_DOC], cursor: 0 };
    state = historyReducer(state, {
      type: 'commit',
      value: (prev) => ({ ...prev, filter: 'warm' }),
    });
    expect(state.cursor).toBe(1);
    expect(typeof state.stack[state.cursor]).toBe('object');
    expect(state.stack[state.cursor].filter).toBe('warm');

    // Deduplication should also work when functional update yields same result
    state = historyReducer(state, {
      type: 'commit',
      value: (prev) => ({ ...prev, filter: 'warm' }),
    });
    expect(state.cursor).toBe(1);
    expect(state.stack).toHaveLength(2);
  });
});

describe('normalizeDoc', () => {
  it('repairs a draft with missing arrays', () => {
    const doc = normalizeDoc({ filter: 'warm' });
    expect(doc.texts).toEqual([]);
    expect(doc.stickers).toEqual([]);
    expect(doc.strokes).toEqual([]);
    expect(doc.filter).toBe('warm');
    expect(doc.originalVolume).toBe(1);
  });

  it('survives null, undefined and non-object input', () => {
    for (const input of [null, undefined, 42, 'nope', []]) {
      const doc = normalizeDoc(input);
      expect(Array.isArray(doc.texts)).toBe(true);
      expect(Array.isArray(doc.stickers)).toBe(true);
      expect(Array.isArray(doc.strokes)).toBe(true);
    }
  });

  it('replaces non-finite coordinates so a layer can never render off-canvas', () => {
    const doc = normalizeDoc({
      texts: [{ id: 'a', text: 'hi', x: Number.NaN, y: Infinity, scale: null, rotation: 'x' }],
    });
    expect(doc.texts[0].x).toBe(0.5);
    expect(doc.texts[0].y).toBe(0.5);
    expect(doc.texts[0].scale).toBe(1);
    expect(doc.texts[0].rotation).toBe(0);
  });

  it('drops layers without a stable id so React keys stay valid', () => {
    const doc = normalizeDoc({ texts: [{ text: 'no id' }, { id: 'ok', text: 'yes' }] });
    expect(doc.texts).toHaveLength(1);
    expect(doc.texts[0].id).toBe('ok');
  });
});

describe('filter switching (the reported crash)', () => {
  it('never stores a function in the stack when a filter is committed', () => {
    let state: HistoryState<OverlayDoc> = { stack: [EMPTY_DOC], cursor: 0 };

    // This is exactly what FilterPanel does on every tap.
    for (const id of ['warm', 'cool', 'mono', 'none', 'vivid', 'none']) {
      state = historyReducer(state, {
        type: 'commit',
        value: ((prev: OverlayDoc) => ({ ...prev, filter: id })) as unknown as OverlayDoc,
      });
      const present = state.stack[state.cursor];
      expect(typeof present).toBe('object');
      expect(Array.isArray(present.texts)).toBe(true);
      expect(present.filter).toBe(id);
    }
    expect(state.stack).toHaveLength(7);
  });

  it('keeps text and stickers intact across repeated filter changes', () => {
    let state: HistoryState<OverlayDoc> = { stack: [EMPTY_DOC], cursor: 0 };
    state = historyReducer(state, {
      type: 'commit',
      value: { ...EMPTY_DOC, texts: [defaultText({ x: 0.3 })], stickers: [{ id: 's1', emoji: '🔥', x: 0.6, y: 0.4, scale: 1, rotation: 0 }] },
    });
    for (const id of ['warm', 'mono', 'none']) {
      state = historyReducer(state, {
        type: 'commit',
        value: ((prev: OverlayDoc) => ({ ...prev, filter: id })) as unknown as OverlayDoc,
      });
    }
    const present = state.stack[state.cursor];
    expect(present.texts).toHaveLength(1);
    expect(present.texts[0].x).toBe(0.3);
    expect(present.stickers).toHaveLength(1);
  });
});

describe('crop and adjust', () => {
  it('defaults to the original framing and neutral adjust', () => {
    const doc = normalizeDoc({});
    expect(doc.crop).toBe('original');
    expect(doc.adjust).toEqual({ brightness: 1, contrast: 1, saturation: 1 });
  });

  it('rejects an unknown crop id', () => {
    expect(normalizeDoc({ crop: 'nonsense' }).crop).toBe('original');
    expect(normalizeDoc({ crop: '1:1' }).crop).toBe('1:1');
  });

  it('clamps adjust values into a usable range', () => {
    const doc = normalizeDoc({ adjust: { brightness: 99, contrast: -5, saturation: Number.NaN } });
    expect(doc.adjust.brightness).toBe(1.6);
    expect(doc.adjust.contrast).toBe(0.5);
    expect(doc.adjust.saturation).toBe(1);
  });

  it('composes filter and adjust into one CSS string', () => {
    const doc = { ...EMPTY_DOC, filter: 'mono', adjust: { brightness: 1.2, contrast: 0.9, saturation: 1.5 } };
    const css = composeFilter(doc);
    expect(css).toContain('grayscale(1)');
    expect(css).toContain('brightness(1.2)');
    expect(css).toContain('contrast(0.9)');
    expect(css).toContain('saturate(1.5)');
  });

  it('returns only the adjust string for the Original filter', () => {
    const css = composeFilter({ ...EMPTY_DOC, filter: 'none' });
    expect(css).toBe('brightness(1) contrast(1) saturate(1)');
  });
});
