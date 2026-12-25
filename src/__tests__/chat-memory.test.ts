import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  adoptTexts, applyMessage, clearChatMemory, mergeMessages, noteMessage, readList, readRoom,
  sortConversations, stableId, writeList, writeRoom, type RoomSnapshot,
} from '@/lib/chatMemory';
import { withRetry } from '@/lib/withRetry';
import type { ConversationSummary, Message } from '@/types/types';

const row = (id: string, at: string, extra = {}) =>
  ({ id, last_message_at: at, last_created_at: at, unread_count: 0, ...extra }) as ConversationSummary;
const msg = (id: string, at: string, conversation_id = 'a', sender_id = 'them') =>
  ({ id, conversation_id, sender_id, created_at: at, ciphertext: 'c', iv: 'i', msg_type: 'text' }) as unknown as Message;

describe('chat list order', () => {
  const rows = [row('a', '2026-12-25T10:00:00Z'), row('b', '2026-12-25T11:00:00+00:00'), row('c', '2026-12-25T09:00:00Z')];

  it('puts the newest chat first and pinned chats above it', () => {
    expect(sortConversations(rows, []).map((r) => r.id)).toEqual(['b', 'a', 'c']);
    expect(sortConversations(rows, ['c']).map((r) => r.id)).toEqual(['c', 'b', 'a']);
  });

  it('moves a chat to the top the moment a message arrives', () => {
    const next = applyMessage(rows, msg('m', '2026-12-25T12:00:00Z', 'c'), 'me');
    expect(sortConversations(next, [])[0]).toMatchObject({ id: 'c', unread_count: 1 });
    // The same or an older message changes nothing.
    expect(applyMessage(next, msg('m', '2026-12-25T12:00:00Z', 'c'), 'me')).toEqual(next);
  });

  it('has the list ready, with the sent text, when the user goes back', () => {
    writeList('me', { rows, previews: {}, pinned: [] });
    noteMessage('me', msg('m', '2026-12-25T12:00:00Z', 'a', 'me'), 'hello');
    const list = readList('me');
    expect(sortConversations(list?.rows ?? [], [])[0].id).toBe('a');
    expect(list?.previews.a).toBe('hello');
    expect(readList('someone-else')).toBeNull();
  });
});

describe('sending', () => {
  it('replaces the temporary bubble in place and keeps its text', () => {
    const temp = msg('temp-1', '2026-12-25T12:00:00Z');
    const after = mergeMessages([msg('0', '2026-12-25T11:00:00Z'), temp], [msg('1', '2026-12-25T12:00:01Z')]);
    expect(after.map((m) => m.id)).toEqual(['0', '1']);
    expect(stableId('temp-1')).toBe(stableId('1'));
    expect(adoptTexts({ 'temp-1': 'hi' }, [msg('1', '')])['1']).toBe('hi');
  });

  it('never shows a message twice, and keeps unsent ones last when the clock is wrong', () => {
    const list = [msg('temp-2', '2020-01-01T00:00:00Z')];
    const once = mergeMessages(list, [msg('1', '2026-12-25T12:00:00Z')]);
    expect(once.map((m) => m.id)).toEqual(['1', 'temp-2']);
    expect(mergeMessages(once, [msg('1', '2026-12-25T12:00:00Z')])).toHaveLength(2);
  });
});

describe('remembered chats', () => {
  beforeEach(clearChatMemory);
  it('belong to one account and are wiped on sign-out', () => {
    writeRoom('me', 'a', { messages: [] } as unknown as RoomSnapshot);
    expect(readRoom('me', 'a')).not.toBeNull();
    expect(readRoom('other', 'a')).toBeNull();
    clearChatMemory();
    expect(readRoom('me', 'a')).toBeNull();
  });
});

describe('reads', () => {
  it('repeat after a dropped connection, but not after a refusal', async () => {
    const flaky = vi.fn().mockRejectedValueOnce(new Error('TypeError: Failed to fetch')).mockResolvedValue('ok');
    await expect(withRetry(flaky, [1])).resolves.toBe('ok');
    const refused = vi.fn().mockRejectedValue(new Error('permission denied'));
    await expect(withRetry(refused, [1])).rejects.toThrow('permission denied');
    expect(refused).toHaveBeenCalledTimes(1);
  });
});
