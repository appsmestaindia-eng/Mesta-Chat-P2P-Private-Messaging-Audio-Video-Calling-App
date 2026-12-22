import { describe, it, expect, vi } from 'vitest';
import { fetchTombstonedMessages } from '@/services/api';
import { supabase } from '@/db/supabase';

vi.mock('@/db/supabase', () => ({
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
  },
}));

describe('fetchTombstonedMessages', () => {
  it('returns empty array if messageIds is empty without querying database', async () => {
    const result = await fetchTombstonedMessages('conv-123', []);
    expect(result).toEqual([]);
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it('queries tombstoned messages for known message IDs', async () => {
    const mockSelect = vi.fn().mockReturnThis();
    const mockEqConv = vi.fn().mockReturnThis();
    const mockIn = vi.fn().mockReturnThis();
    const mockEqDeleted = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'msg-1',
          conversation_id: 'conv-123',
          deleted_for_everyone: true,
          deleted_by: 'user-sender',
          ciphertext: '',
          iv: '',
        },
      ],
      error: null,
    });

    vi.mocked(supabase.from).mockReturnValue({
      select: mockSelect,
    } as never);
    mockSelect.mockReturnValue({
      eq: mockEqConv,
    } as never);
    mockEqConv.mockReturnValue({
      in: mockIn,
    } as never);
    mockIn.mockReturnValue({
      eq: mockEqDeleted,
    } as never);

    const result = await fetchTombstonedMessages('conv-123', ['msg-1', 'msg-2']);
    expect(supabase.from).toHaveBeenCalledWith('messages');
    expect(mockEqConv).toHaveBeenCalledWith('conversation_id', 'conv-123');
    expect(mockIn).toHaveBeenCalledWith('id', ['msg-1', 'msg-2']);
    expect(mockEqDeleted).toHaveBeenCalledWith('deleted_for_everyone', true);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('msg-1');
  });
});
