export interface ChatTheme {
  id: string;
  name: string;
  background: string;
  outgoing: string;
  outgoingText: string;
  incoming: string;
  incomingText: string;
}

export const CHAT_THEMES: ChatTheme[] = [
  { id: 'default', name: 'Mesta Purple', background: '', outgoing: '', outgoingText: '', incoming: '', incomingText: '' },
  { id: 'midnight', name: 'Midnight', background: '#0f1117', outgoing: '#3b3f6b', outgoingText: '#f2f3ff', incoming: '#1b1e2b', incomingText: '#e6e8f5' },
  { id: 'ocean', name: 'Ocean', background: '#eaf4fb', outgoing: '#2b7fb8', outgoingText: '#ffffff', incoming: '#ffffff', incomingText: '#12303f' },
  { id: 'forest', name: 'Forest', background: '#eef5ee', outgoing: '#3f7d4f', outgoingText: '#ffffff', incoming: '#ffffff', incomingText: '#1d3324' },
  { id: 'sunset', name: 'Sunset', background: '#fdf1e7', outgoing: '#d9743f', outgoingText: '#ffffff', incoming: '#ffffff', incomingText: '#3d2417' },
  { id: 'rose', name: 'Rose', background: '#fdeef2', outgoing: '#c2557d', outgoingText: '#ffffff', incoming: '#ffffff', incomingText: '#3d1c28' },
  { id: 'sand', name: 'Sand', background: '#f7f2e7', outgoing: '#a98b52', outgoingText: '#ffffff', incoming: '#ffffff', incomingText: '#3a3020' },
  { id: 'mono', name: 'Mono', background: '#f2f2f2', outgoing: '#3a3a3a', outgoingText: '#ffffff', incoming: '#ffffff', incomingText: '#1f1f1f' },
];

const KEY = (conversationId: string) => `mesta:chat-theme:${conversationId}`;

export function readChatTheme(conversationId: string): ChatTheme {
  try {
    const id = window.localStorage.getItem(KEY(conversationId));
    return CHAT_THEMES.find((theme) => theme.id === id) ?? CHAT_THEMES[0];
  } catch {
    return CHAT_THEMES[0];
  }
}

export function writeChatTheme(conversationId: string, themeId: string): void {
  window.localStorage.setItem(KEY(conversationId), themeId);
}

export function themeStyle(theme: ChatTheme): React.CSSProperties {
  if (theme.id === 'default') return {};
  return {
    backgroundColor: theme.background,
    ['--chat-out' as string]: theme.outgoing,
    ['--chat-out-text' as string]: theme.outgoingText,
    ['--chat-in' as string]: theme.incoming,
    ['--chat-in-text' as string]: theme.incomingText,
  } as React.CSSProperties;
}
