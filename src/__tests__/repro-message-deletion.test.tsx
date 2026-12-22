import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MessageBubble } from '@/components/chat/MessageBubble';
import type { Message } from '@/types/types';

describe('MessageBubble tombstone and deletion checks', () => {
  const baseMessage: Message = {
    id: 'msg-deleted-1',
    conversation_id: 'conv-1',
    sender_id: 'user-sender',
    msg_type: 'text',
    ciphertext: '',
    iv: '',
    created_at: new Date().toISOString(),
    expires_at: null,
    media_meta: null,
    media_path: null,
    reply_to_id: null,
    deleted_for_everyone: true,
    deleted_by: 'user-sender',
    edited_at: null,
    preview_text: null,
    movement_id: null,
  };

  const defaultProps = {
    message: baseMessage,
    text: null,
    keyUnavailable: false,
    isOwn: true,
    senderName: 'You',
    showSender: false,
    reply: null,
    reactions: [],
    currentUserId: 'user-sender',
    now: Date.now(),
    receipt: 'read' as const,
    onReply: vi.fn(),
    onReact: vi.fn(),
    onCopy: vi.fn(),
    onForward: vi.fn(),
    onDelete: vi.fn(),
  };

  it('renders "This message has been deleted by you" when deleted_by matches currentUserId', () => {
    render(<MessageBubble {...defaultProps} />);
    expect(screen.getByText('This message has been deleted by you')).toBeInTheDocument();
  });

  it('renders "This message was deleted" for recipient when deleted_by does not match currentUserId', () => {
    render(
      <MessageBubble
        {...defaultProps}
        isOwn={false}
        currentUserId="user-recipient"
      />
    );
    expect(screen.getByText('This message was deleted')).toBeInTheDocument();
  });

  it('renders "This message has been deleted by you" if user is deleted_by even if not original sender', () => {
    render(
      <MessageBubble
        {...defaultProps}
        message={{
          ...baseMessage,
          sender_id: 'user-other',
          deleted_by: 'user-admin',
        }}
        isOwn={false}
        currentUserId="user-admin"
      />
    );
    expect(screen.getByText('This message has been deleted by you')).toBeInTheDocument();
  });
});
