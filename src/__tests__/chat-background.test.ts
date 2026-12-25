import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BACKGROUND,
  applyBackgroundToCache,
  backgroundStyle,
  resolveChatBackground,
  type ChatBackgroundRow,
} from '@/lib/chatBackground';

const rows: ChatBackgroundRow[] = [
  { scope: 'all', conversationId: null, kind: 'color', value: '#111111' },
  { scope: 'direct', conversationId: null, kind: 'color', value: '#222222' },
  { scope: 'group', conversationId: null, kind: 'color', value: '#333333' },
  { scope: 'chat', conversationId: 'c1', kind: 'color', value: '#444444' },
];

describe('resolveChatBackground', () => {
  it('prefers the per-chat row over every default', () => {
    expect(resolveChatBackground(rows, 'c1', false)).toEqual({ kind: 'color', value: '#444444' });
  });

  it('falls back to the direct category for a direct chat', () => {
    expect(resolveChatBackground(rows, 'c2', false)).toEqual({ kind: 'color', value: '#222222' });
  });

  it('falls back to the group category for a group chat', () => {
    expect(resolveChatBackground(rows, 'c2', true)).toEqual({ kind: 'color', value: '#333333' });
  });

  it('never leaks a group default into a direct chat', () => {
    const groupOnly: ChatBackgroundRow[] = [
      { scope: 'group', conversationId: null, kind: 'color', value: '#333333' },
    ];
    expect(resolveChatBackground(groupOnly, 'c2', false)).toEqual(DEFAULT_BACKGROUND);
  });

  it('uses the global default when no category matches', () => {
    const allOnly: ChatBackgroundRow[] = [
      { scope: 'all', conversationId: null, kind: 'color', value: '#111111' },
    ];
    expect(resolveChatBackground(allOnly, 'c2', true)).toEqual({ kind: 'color', value: '#111111' });
  });

  it('returns the Mesta default when nothing is stored', () => {
    expect(resolveChatBackground([], 'c2', false)).toEqual(DEFAULT_BACKGROUND);
  });
});

describe('applyBackgroundToCache', () => {
  it('replaces the row for the same scope target instead of appending', () => {
    const next = applyBackgroundToCache(rows, 'chat', 'c1', { kind: 'color', value: '#999999' });
    const matches = next.filter((row) => row.scope === 'chat' && row.conversationId === 'c1');
    expect(matches).toHaveLength(1);
    expect(matches[0].value).toBe('#999999');
  });

  it('leaves other scope targets untouched', () => {
    const next = applyBackgroundToCache(rows, 'all', null, { kind: 'color', value: '#999999' });
    expect(next.find((row) => row.scope === 'direct')?.value).toBe('#222222');
    expect(next.find((row) => row.scope === 'chat')?.value).toBe('#444444');
  });
});

describe('backgroundStyle', () => {
  it('paints a solid colour', () => {
    expect(backgroundStyle({ kind: 'color', value: '#123456' }, null)).toEqual({
      backgroundColor: '#123456',
    });
  });

  it('adds a scrim over an image so text stays readable', () => {
    const style = backgroundStyle({ kind: 'image', value: 'u/1.jpg' }, 'https://x/1.jpg');
    expect(String(style.backgroundImage)).toContain('linear-gradient');
    expect(String(style.backgroundImage)).toContain('https://x/1.jpg');
  });

  it('renders nothing for an image that has no URL yet', () => {
    expect(backgroundStyle({ kind: 'image', value: 'u/1.jpg' }, null)).toEqual({});
  });
});
