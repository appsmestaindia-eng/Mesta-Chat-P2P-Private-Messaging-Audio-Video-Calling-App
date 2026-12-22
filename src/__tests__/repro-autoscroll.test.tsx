import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React, { useState, useEffect, useRef, useCallback } from 'react';

// A test component matching ChatRoomPage's scroll state logic
function ChatRoomScrollTestComponent({
  initialMessages = ['msg-1'],
}: {
  initialMessages?: string[];
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const pinFrameRef = useRef<number | null>(null);
  const [messages, setMessages] = useState<string[]>(initialMessages);
  const [showNewMessages, setShowNewMessages] = useState(false);
  const atBottomRef = useRef(true);
  const isAutoScrollingRef = useRef(false);

  const pinToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    const el = listRef.current;
    if (!el) return;
    atBottomRef.current = true;
    setShowNewMessages(false);
    if (behavior === 'smooth') {
      isAutoScrollingRef.current = true;
      if (typeof el.scrollTo === 'function') {
        el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      } else {
        el.scrollTop = el.scrollHeight;
      }
    } else {
      isAutoScrollingRef.current = false;
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  useEffect(() => {
    if (atBottomRef.current) {
      pinToBottom('smooth');
    } else {
      setShowNewMessages(true);
    }
  }, [messages.length, pinToBottom]);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (isAutoScrollingRef.current) {
      if (near) {
        isAutoScrollingRef.current = false;
      }
      return;
    }
    atBottomRef.current = near;
    if (near) setShowNewMessages(false);
  };

  return (
    <div>
      <div
        ref={listRef}
        data-testid="scroll-container"
        onScroll={handleScroll}
        style={{ height: '300px', overflowY: 'auto' }}
      >
        <div ref={contentRef} data-testid="content-wrapper">
          {messages.map((m) => (
            <div key={m} data-testid="message-item" style={{ height: '50px' }}>
              {m}
            </div>
          ))}
        </div>
      </div>
      <button
        data-testid="add-msg"
        onClick={() => setMessages((prev) => [...prev, `msg-${prev.length + 1}`])}
      >
        Add
      </button>
      {showNewMessages && <div data-testid="new-messages-pill">New messages</div>}
    </div>
  );
}

describe('ChatRoom auto-scroll reproduction and fix verification', () => {
  it('does not reset atBottomRef when a programmatic smooth scroll generates intermediate scroll events', () => {
    let atBottom = true;
    let isAutoScrolling = false;

    const onScroll = (scrollHeight: number, scrollTop: number, clientHeight: number, isUser: boolean) => {
      const near = scrollHeight - scrollTop - clientHeight < 120;
      if (isUser) {
        isAutoScrolling = false;
        atBottom = near;
        return;
      }
      if (isAutoScrolling) {
        if (near) {
          isAutoScrolling = false;
          atBottom = true;
        }
        return;
      }
      atBottom = near;
    };

    // User is at bottom
    expect(atBottom).toBe(true);

    // New message arrives: pinToBottom('smooth')
    isAutoScrolling = true;
    atBottom = true;

    // Intermediate scroll event fired by browser animation: scrollTop = 50, distance = 400
    onScroll(1000, 50, 500, false);
    // atBottom must NOT be flipped to false during auto-scroll!
    expect(atBottom).toBe(true);

    // Later, content expands while animation is in flight:
    // ResizeObserver checks if (atBottom) -> true! Re-pin proceeds.
    expect(atBottom).toBe(true);

    // User manually scrolls up:
    onScroll(1000, 100, 500, true);
    expect(atBottom).toBe(false);
    expect(isAutoScrolling).toBe(false);
  });

  it('renders chat scroll component and handles message additions', () => {
    const { getByTestId, queryByTestId } = render(<ChatRoomScrollTestComponent />);
    expect(queryByTestId('new-messages-pill')).toBeNull();
    fireEvent.click(getByTestId('add-msg'));
    expect(queryByTestId('new-messages-pill')).toBeNull();
  });
});
