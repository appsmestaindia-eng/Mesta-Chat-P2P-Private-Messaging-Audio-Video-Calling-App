import { act, fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  LIVE_LOCATION_DIALOG_EVENT,
  LIVE_LOCATION_SESSION_EVENT,
  clearLiveSession,
  notifyLiveLocationDialogState,
  notifyLiveSessionChanged,
  readLiveSession,
  writeLiveSession,
} from '@/lib/location';
import { MessageBubble } from '@/components/chat/MessageBubble';
import type { Message } from '@/types/types';

describe('Live Location Coordination and Session Events', () => {
  it('dispatches LIVE_LOCATION_DIALOG_EVENT when dialog state changes', () => {
    const listener = vi.fn();
    window.addEventListener(LIVE_LOCATION_DIALOG_EVENT, listener);

    notifyLiveLocationDialogState(true);
    expect(listener).toHaveBeenCalledTimes(1);
    const call1 = listener.mock.calls[0][0] as CustomEvent<{ open?: boolean }>;
    expect(call1.detail?.open).toBe(true);

    notifyLiveLocationDialogState(false);
    expect(listener).toHaveBeenCalledTimes(2);
    const call2 = listener.mock.calls[1][0] as CustomEvent<{ open?: boolean }>;
    expect(call2.detail?.open).toBe(false);

    window.removeEventListener(LIVE_LOCATION_DIALOG_EVENT, listener);
  });

  it('writes and clears live session and dispatches LIVE_LOCATION_SESSION_EVENT', () => {
    const listener = vi.fn();
    window.addEventListener(LIVE_LOCATION_SESSION_EVENT, listener);

    const convId = 'conv-test-123';
    const future = new Date(Date.now() + 15 * 60_000).toISOString();
    writeLiveSession(convId, {
      liveId: 'live-uuid-1',
      liveUntil: future,
      messageId: 'msg-uuid-1',
    });

    expect(listener).toHaveBeenCalledTimes(1);
    const detail = (listener.mock.calls[0][0] as CustomEvent<{ conversationId?: string }>).detail;
    expect(detail.conversationId).toBe(convId);

    const session = readLiveSession(convId);
    expect(session).not.toBeNull();
    expect(session?.liveId).toBe('live-uuid-1');
    expect(session?.messageId).toBe('msg-uuid-1');

    clearLiveSession(convId);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(readLiveSession(convId)).toBeNull();

    window.removeEventListener(LIVE_LOCATION_SESSION_EVENT, listener);
  });

  it('disables context menu and long press on MessageBubble while live location dialog is open', async () => {
    const dummyMsg: Message = {
      id: 'msg-1',
      conversation_id: 'conv-1',
      sender_id: 'user-1',
      ciphertext: 'test',
      iv: 'test',
      msg_type: 'text',
      created_at: new Date().toISOString(),
      deleted_for_everyone: false,
      deleted_by: null,
      edited_at: null,
      expires_at: null,
      preview_text: null,
      movement_id: null,
      media_meta: null,
      media_path: null,
      reply_to_id: null,
    };

    const { getByText, queryByText } = render(
      <MessageBubble
        message={dummyMsg}
        text="Hello world"
        keyUnavailable={false}
        isOwn={false}
        senderName="Alice"
        showSender={false}
        reply={null}
        reactions={[]}
        receipt="read"
        currentUserId="user-self"
        now={Date.now()}
        onReply={vi.fn()}
        onReact={vi.fn()}
        onCopy={vi.fn()}
        onForward={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    const textEl = getByText('Hello world');

    // Context menu works normally before dialog opens
    fireEvent.contextMenu(textEl);
    expect(queryByText('Reply')).not.toBeNull();

    // Notify that dialog opened -> menu must close and context menu is disabled
    act(() => {
      notifyLiveLocationDialogState(true);
    });
    expect(queryByText('Reply')).toBeNull();

    act(() => {
      fireEvent.contextMenu(textEl);
    });
    expect(queryByText('Reply')).toBeNull();

    // Dialog closes -> interactions return
    act(() => {
      notifyLiveLocationDialogState(false);
    });
    act(() => {
      fireEvent.contextMenu(textEl);
    });
    expect(queryByText('Reply')).not.toBeNull();
  });
});
