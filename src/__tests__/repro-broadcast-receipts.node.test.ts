import { describe, it, expect, vi } from 'vitest';
import type { MessageReceipt } from '@/types/types';

describe('Receipt broadcast propagation', () => {
  it('updates receipt state and broadcasts receipt row when delivery/read is acknowledged', async () => {
    const receiptsState: MessageReceipt[] = [];
    const broadcastedEvents: { type: string; event: string; payload: { row: MessageReceipt } }[] = [];

    const mockChannel = {
      send: vi.fn((event: { type: string; event: string; payload: { row: MessageReceipt } }) => {
        broadcastedEvents.push(event);
      }),
    };

    const applyAndBroadcastReceipts = (newReceipts: MessageReceipt[]) => {
      if (!newReceipts.length) return;
      for (const row of newReceipts) {
        const idx = receiptsState.findIndex(
          (r) => r.message_id === row.message_id && r.user_id === row.user_id,
        );
        if (idx >= 0) {
          receiptsState[idx] = { ...receiptsState[idx], ...row };
        } else {
          receiptsState.push(row);
        }
      }

      for (const row of newReceipts) {
        mockChannel.send({
          type: 'broadcast',
          event: 'receipt',
          payload: { row },
        });
      }
    };

    const fakeReceipts: MessageReceipt[] = [
      {
        message_id: 'msg-1',
        user_id: 'user-recipient',
        delivered_at: '2026-12-17T12:00:00Z',
        read_at: null,
      },
    ];

    applyAndBroadcastReceipts(fakeReceipts);

    expect(receiptsState).toHaveLength(1);
    expect(receiptsState[0].delivered_at).toBe('2026-12-17T12:00:00Z');
    expect(broadcastedEvents).toHaveLength(1);
    expect(broadcastedEvents[0].event).toBe('receipt');
    expect(broadcastedEvents[0].payload.row.message_id).toBe('msg-1');
    expect(broadcastedEvents[0].payload.row.delivered_at).toBe('2026-12-17T12:00:00Z');

    // Subsequent read receipt update
    const readReceipts: MessageReceipt[] = [
      {
        message_id: 'msg-1',
        user_id: 'user-recipient',
        delivered_at: '2026-12-17T12:00:00Z',
        read_at: '2026-12-17T12:01:00Z',
      },
    ];

    applyAndBroadcastReceipts(readReceipts);

    expect(receiptsState).toHaveLength(1);
    expect(receiptsState[0].read_at).toBe('2026-12-17T12:01:00Z');
    expect(broadcastedEvents).toHaveLength(2);
    expect(broadcastedEvents[1].payload.row.read_at).toBe('2026-12-17T12:01:00Z');
  });
});
