import { beforeEach, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ markConversationRead: vi.fn(), setConversationMute: vi.fn() }));
vi.mock('@/services/api', () => api);
vi.mock('@/db/supabase', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: 'me' } } } }) } },
}));
import { runChatAction } from '@/lib/chatAction';

const native = { chatActionDone: vi.fn(), keepChatAction: vi.fn() };
beforeEach(() => {
  vi.resetAllMocks();
  (window as unknown as { MestaNative: unknown }).MestaNative = native;
});

it('marks a chat as read once, also after a failed first try', async () => {
  api.markConversationRead.mockRejectedValueOnce(new Error('offline')).mockResolvedValue([]);
  await runChatAction({ id: '1', action: 'read', conversationId: 'c' }, [0, 1]);
  expect(api.markConversationRead).toHaveBeenCalledTimes(2);
  expect(native.chatActionDone).toHaveBeenCalledWith('1');
});

it('mutes until the time that was tapped, and keeps it for later when offline', async () => {
  const until = Date.now() + 1000 * 60 * 60 * 8;
  const item = { id: '2', action: 'mute' as const, conversationId: 'c', until };
  await runChatAction(item, [0]);
  expect(api.setConversationMute).toHaveBeenCalledWith('c', 'me', new Date(until).toISOString());
  expect(native.keepChatAction).not.toHaveBeenCalled();
  api.setConversationMute.mockRejectedValue(new Error('offline'));
  await runChatAction(item, [0]);
  expect(native.keepChatAction).toHaveBeenCalledWith(JSON.stringify(item));
});
