import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/db/supabase';

export type TypingKind = 'typing' | 'recording' | 'photo' | 'video' | 'document';

export interface TypingEvent {
  userId: string;
  username: string;
  kind: TypingKind;
}

/** Ephemeral broadcast channel — typing state is never persisted. */
export function createTypingChannel(
  conversationId: string,
  selfId: string,
  onEvent: (event: TypingEvent) => void,
): RealtimeChannel {
  const channel = supabase.channel(`typing:${conversationId}`, {
    config: { broadcast: { self: false } },
  });
  channel.on('broadcast', { event: 'typing' }, ({ payload }) => {
    const data = payload as TypingEvent;
    if (!data?.userId || data.userId === selfId) return;
    onEvent(data);
  });
  channel.subscribe();
  return channel;
}

export function sendTyping(
  channel: RealtimeChannel | null,
  userId: string,
  username: string,
  kind: TypingKind,
): void {
  if (!channel) return;
  void channel.send({ type: 'broadcast', event: 'typing', payload: { userId, username, kind } });
}

export function typingLabel(event: TypingEvent): string {
  const name = event.username || 'Someone';
  if (event.kind === 'recording') return `${name} is recording audio…`;
  if (event.kind === 'photo') return `${name} is sending a photo…`;
  if (event.kind === 'video') return `${name} is sending a video…`;
  if (event.kind === 'document') return `${name} is sending a file…`;
  return `${name} is typing…`;
}
