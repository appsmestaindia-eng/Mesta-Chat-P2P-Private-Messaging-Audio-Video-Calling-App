import { describe, it, expect } from 'vitest';
import type { MessageReceipt } from '@/types/types';
import type { MemberRow } from '@/services/api';
import type { ReceiptState } from '@/components/chat/MessageBubble';

function computeReceiptFor(
  messageId: string,
  receipts: MessageReceipt[],
  currentUserId: string,
  conversationType: 'direct' | 'group',
  members: MemberRow[],
): ReceiptState {
  const otherMembers = members.filter((m) => m.user_id !== currentUserId);
  const rows = receipts.filter(
    (row) => row.message_id === messageId && row.user_id !== currentUserId,
  );

  if (conversationType === 'group' && otherMembers.length > 0) {
    const readCount = otherMembers.filter((m) =>
      rows.some((r) => r.user_id === m.user_id && r.read_at),
    ).length;
    if (readCount === otherMembers.length) return 'read';

    const deliveredCount = otherMembers.filter((m) =>
      rows.some((r) => r.user_id === m.user_id && (r.delivered_at || r.read_at)),
    ).length;
    if (deliveredCount === otherMembers.length) return 'delivered';
    return 'sent';
  }

  if (rows.some((row) => row.read_at)) return 'read';
  if (rows.some((row) => row.delivered_at)) return 'delivered';
  return 'sent';
}

describe('Receipt logic for direct and group chats', () => {
  const selfId = 'user-1';
  const peerId = 'user-2';
  const peer2Id = 'user-3';
  const messageId = 'msg-100';

  const directMembers: MemberRow[] = [
    { user_id: selfId, role: 'member', joined_at: '2026-01-01', last_read_at: '2026-01-01', profile: null },
    { user_id: peerId, role: 'member', joined_at: '2026-01-01', last_read_at: '2026-01-01', profile: null },
  ];

  const groupMembers: MemberRow[] = [
    { user_id: selfId, role: 'owner', joined_at: '2026-01-01', last_read_at: '2026-01-01', profile: null },
    { user_id: peerId, role: 'member', joined_at: '2026-01-01', last_read_at: '2026-01-01', profile: null },
    { user_id: peer2Id, role: 'member', joined_at: '2026-01-01', last_read_at: '2026-01-01', profile: null },
  ];

  it('returns sent when no receipts exist for recipient', () => {
    expect(computeReceiptFor(messageId, [], selfId, 'direct', directMembers)).toBe('sent');
  });

  it('returns delivered when recipient has delivered_at but not read_at', () => {
    const receipts: MessageReceipt[] = [
      { message_id: messageId, user_id: peerId, delivered_at: '2026-01-01T12:00:00Z', read_at: null },
    ];
    expect(computeReceiptFor(messageId, receipts, selfId, 'direct', directMembers)).toBe('delivered');
  });

  it('returns read when recipient has read_at', () => {
    const receipts: MessageReceipt[] = [
      { message_id: messageId, user_id: peerId, delivered_at: '2026-01-01T12:00:00Z', read_at: '2026-01-01T12:01:00Z' },
    ];
    expect(computeReceiptFor(messageId, receipts, selfId, 'direct', directMembers)).toBe('read');
  });

  it('handles group conversations correctly (all delivered / all read)', () => {
    // Only 1 out of 2 peers delivered
    const oneDelivered: MessageReceipt[] = [
      { message_id: messageId, user_id: peerId, delivered_at: '2026-01-01T12:00:00Z', read_at: null },
    ];
    expect(computeReceiptFor(messageId, oneDelivered, selfId, 'group', groupMembers)).toBe('sent');

    // Both delivered
    const bothDelivered: MessageReceipt[] = [
      { message_id: messageId, user_id: peerId, delivered_at: '2026-01-01T12:00:00Z', read_at: null },
      { message_id: messageId, user_id: peer2Id, delivered_at: '2026-01-01T12:00:05Z', read_at: null },
    ];
    expect(computeReceiptFor(messageId, bothDelivered, selfId, 'group', groupMembers)).toBe('delivered');

    // One read, one delivered -> delivered
    const oneReadOneDelivered: MessageReceipt[] = [
      { message_id: messageId, user_id: peerId, delivered_at: '2026-01-01T12:00:00Z', read_at: '2026-01-01T12:01:00Z' },
      { message_id: messageId, user_id: peer2Id, delivered_at: '2026-01-01T12:00:05Z', read_at: null },
    ];
    expect(computeReceiptFor(messageId, oneReadOneDelivered, selfId, 'group', groupMembers)).toBe('delivered');

    // Both read -> read
    const bothRead: MessageReceipt[] = [
      { message_id: messageId, user_id: peerId, delivered_at: '2026-01-01T12:00:00Z', read_at: '2026-01-01T12:01:00Z' },
      { message_id: messageId, user_id: peer2Id, delivered_at: '2026-01-01T12:00:05Z', read_at: '2026-01-01T12:02:00Z' },
    ];
    expect(computeReceiptFor(messageId, bothRead, selfId, 'group', groupMembers)).toBe('read');
  });
});
