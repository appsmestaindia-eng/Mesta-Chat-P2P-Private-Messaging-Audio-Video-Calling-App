import { expect, it } from 'vitest';
import { addMissing } from '@/lib/chatMemory';
import type { Message } from '@/types/types';

const row = (id: string, minute: number, extra = {}) =>
  ({ id, created_at: `2026-12-26T06:${String(minute).padStart(2, '0')}:00Z`, ...extra }) as unknown as Message;

it('shows a message that was saved in the background, in its place', () => {
  const screen = [row('a', 1), row('c', 3)];
  expect(addMissing(screen, [row('a', 1), row('b', 2), row('c', 3)]).map((m) => m.id)).toEqual(['a', 'b', 'c']);
});

it('keeps what is on screen, including a bubble still being sent', () => {
  const screen = [row('a', 1, { edited_at: 'now' }), row('temp-b', 2)];
  const next = addMissing(screen, [row('a', 1), row('b', 2)]);
  expect(next).toEqual(screen);
});
