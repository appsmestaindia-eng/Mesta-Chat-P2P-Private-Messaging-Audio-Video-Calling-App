import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MessageBubble } from '@/components/chat/MessageBubble';
import type { Message } from '@/types/types';

describe('MessageBubble receipt states and rendering', () => {
  const baseMessage: Message = {
    id: 'msg-123',
    conversation_id: 'conv-123',
    sender_id: 'user-self',
    msg_type: 'text',
    ciphertext: 'test',
    iv: 'iv',
    created_at: new Date().toISOString(),
    expires_at: null,
    media_meta: null,
    media_path: null,
    reply_to_id: null,
    deleted_for_everyone: false,
    deleted_by: null,
    edited_at: null,
    preview_text: null,
    movement_id: null,
  };

  const defaultProps = {
    message: baseMessage,
    text: 'Hello world',
    keyUnavailable: false,
    isOwn: true,
    senderName: 'You',
    showSender: false,
    reply: null,
    reactions: [],
    currentUserId: 'user-self',
    now: Date.now(),
    onReply: () => {},
    onReact: () => {},
    onCopy: () => {},
    onForward: () => {},
    onDelete: () => {},
  };

  it('renders sent tick with aria-label "Message sent"', () => {
    const { unmount } = render(<MessageBubble {...defaultProps} receipt="sent" />);
    const tick = screen.getByLabelText('Message sent');
    expect(tick).toBeInTheDocument();
    const svg = tick.querySelector('svg');
    expect(svg).toBeInTheDocument();
    expect(svg?.getAttribute('class')).toContain('opacity-60');
    unmount();
  });

  it('renders delivered double tick with aria-label "Message delivered"', () => {
    const { unmount } = render(<MessageBubble {...defaultProps} receipt="delivered" />);
    const tick = screen.getByLabelText('Message delivered');
    expect(tick).toBeInTheDocument();
    const svg = tick.querySelector('svg');
    expect(svg).toBeInTheDocument();
    expect(svg?.getAttribute('class')).toContain('opacity-60');
    unmount();
  });

  it('renders read double tick with purple fill (#a855f7) and aria-label "Message read"', () => {
    const { unmount } = render(<MessageBubble {...defaultProps} receipt="read" />);
    const tick = screen.getByLabelText('Message read');
    expect(tick).toBeInTheDocument();
    const svg = tick.querySelector('svg');
    expect(svg).toBeInTheDocument();
    expect(svg?.getAttribute('class')).toContain('fill-[#a855f7]');
    unmount();
  });

  it('does not render receipt ticks for incoming messages (isOwn = false)', () => {
    const { unmount } = render(<MessageBubble {...defaultProps} isOwn={false} receipt="read" />);
    expect(screen.queryByLabelText('Message read')).toBeNull();
    expect(screen.queryByLabelText('Message delivered')).toBeNull();
    expect(screen.queryByLabelText('Message sent')).toBeNull();
    unmount();
  });
});
