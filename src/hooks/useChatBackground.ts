import { useCallback, useEffect, useState } from 'react';
import {
  CHAT_BACKGROUND_EVENT,
  DEFAULT_BACKGROUND,
  backgroundStyle,
  readCachedBackgrounds,
  resolveChatBackground,
  writeCachedBackgrounds,
  type ChatBackground,
  type ChatBackgroundRow,
} from '@/lib/chatBackground';
import { chatBackgroundUrl, fetchChatBackgrounds } from '@/services/chatBackgrounds';

// The header and the message list both ask for the same rows on the same
// screen. Sharing the in-flight request keeps that to one round trip.
let inFlight: Promise<ChatBackgroundRow[]> | null = null;

function loadRows(): Promise<ChatBackgroundRow[]> {
  if (!inFlight) {
    inFlight = fetchChatBackgrounds().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}

/**
 * The wallpaper that applies to one conversation.
 *
 * Paints from the local mirror first so the chat never flashes the default
 * while the request is in flight, then reconciles with the server copy.
 */
export function useChatBackground(conversationId: string, isGroup: boolean) {
  const [rows, setRows] = useState<ChatBackgroundRow[]>(() => readCachedBackgrounds());

  const refresh = useCallback(async () => {
    try {
      const next = await loadRows();
      setRows(next);
      writeCachedBackgrounds(next);
    } catch {
      // Offline or signed out: the cached rows stay in place.
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const onChange = () => setRows(readCachedBackgrounds());
    window.addEventListener(CHAT_BACKGROUND_EVENT, onChange);
    return () => window.removeEventListener(CHAT_BACKGROUND_EVENT, onChange);
  }, []);

  const background = conversationId
    ? resolveChatBackground(rows, conversationId, isGroup)
    : DEFAULT_BACKGROUND;

  return { background, rows, refresh };
}

/** Style for the message scroll container, resolving an image path to a URL. */
export function chatBackgroundStyle(background: ChatBackground): React.CSSProperties {
  return backgroundStyle(
    background,
    background.kind === 'image' ? chatBackgroundUrl(background.value) : null,
  );
}
