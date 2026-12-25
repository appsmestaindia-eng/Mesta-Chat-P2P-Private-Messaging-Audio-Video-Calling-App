import { afterEach, describe, expect, it, vi } from 'vitest';
import { backStep } from '@/lib/androidBack';

describe("Android's back button", () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('returns from a chat to the chat list, however the chat was opened', () => {
    expect(backStep('/app/chats/abc', false)).toEqual({ to: '/app' });
    expect(backStep('/app/chat/abc', true)).toEqual({ to: '/app' });
  });

  it('leaves the app only from the chat list', () => {
    expect(backStep('/app', true)).toBe('leave');
    expect(backStep('/app/calls', true)).toEqual({ to: '/app' });
    expect(backStep('/app/chats/abc/settings', true)).toBe('previous');
    expect(backStep('/app/chats/abc/settings', false)).toEqual({ to: '/app/chats/abc' });
  });

  it('closes an open dialog first', () => {
    document.body.innerHTML = '<div role="dialog" data-state="open"></div>';
    const key = vi.fn();
    window.addEventListener('keydown', key);
    expect(backStep('/app/chats/abc', true)).toBe('handled');
    expect((key.mock.calls[0][0] as KeyboardEvent).key).toBe('Escape');
    window.removeEventListener('keydown', key);
  });

  it('lets a running call answer, and never moves behind the lock screen', () => {
    const call = (event: Event) => event.preventDefault();
    window.addEventListener('mesta:back', call);
    expect(backStep('/app/chats/abc', true)).toBe('handled');
    document.body.innerHTML = '<div data-app-lock></div>';
    expect(backStep('/app/chats/abc', true)).toBe('leave');
    window.removeEventListener('mesta:back', call);
  });
});
