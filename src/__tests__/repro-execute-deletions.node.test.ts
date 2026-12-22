import { describe, it, expect, vi } from 'vitest';
import { executeDueMessageDeletions } from '@/services/api';
import { supabase } from '@/db/supabase';

vi.mock('@/db/supabase', () => ({
  supabase: {
    rpc: vi.fn(),
    storage: {
      from: vi.fn().mockReturnValue({
        remove: vi.fn().mockResolvedValue({ error: null }),
      }),
    },
  },
}));

describe('executeDueMessageDeletions', () => {
  it('calls RPC and cleans up returned media_paths from storage.objects via Storage API', async () => {
    const mockRpc = vi.mocked(supabase.rpc);
    const mockStorageFrom = vi.mocked(supabase.storage.from);
    const mockRemove = vi.fn().mockResolvedValue({ error: null });
    mockStorageFrom.mockReturnValue({ remove: mockRemove } as unknown as ReturnType<typeof supabase.storage.from>);

    mockRpc.mockResolvedValueOnce({
      data: { count: 2, media_paths: ['media/user1/test.jpg', 'media/user1/voice.ogg'] },
      error: null,
    } as never);

    const count = await executeDueMessageDeletions();

    expect(count).toBe(2);
    expect(mockRpc).toHaveBeenCalledWith('execute_due_message_deletions');
    expect(mockStorageFrom).toHaveBeenCalledWith('media');
    expect(mockRemove).toHaveBeenCalledWith(['media/user1/test.jpg', 'media/user1/voice.ogg']);
  });

  it('handles zero overdue deletions cleanly without calling storage.remove', async () => {
    const mockRpc = vi.mocked(supabase.rpc);
    const mockStorageFrom = vi.mocked(supabase.storage.from);
    const mockRemove = vi.fn();
    mockStorageFrom.mockReturnValue({ remove: mockRemove } as unknown as ReturnType<typeof supabase.storage.from>);

    mockRpc.mockResolvedValueOnce({
      data: { count: 0, media_paths: [] },
      error: null,
    } as never);

    const count = await executeDueMessageDeletions();

    expect(count).toBe(0);
    expect(mockRemove).not.toHaveBeenCalled();
  });
});
