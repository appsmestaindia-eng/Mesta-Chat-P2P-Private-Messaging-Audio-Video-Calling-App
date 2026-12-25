import { CHAT_THEMES, themeStyle } from '@/lib/chatTheme';

/**
 * Chat wallpaper model.
 *
 * A background is stored as a scope plus a value, never as a resolved style.
 * That is what lets "all chats" change without rewriting every per-chat row,
 * and what lets a per-chat override survive a later change to the category
 * default. Resolution happens on read: chat > category > all.
 */

export type ChatBackgroundScope = 'chat' | 'direct' | 'group' | 'all';
export type ChatBackgroundKind = 'color' | 'theme' | 'image';

export interface ChatBackground {
  kind: ChatBackgroundKind;
  value: string;
}

export interface ChatBackgroundRow extends ChatBackground {
  scope: ChatBackgroundScope;
  conversationId: string | null;
}

/** Mesta Purple: the untouched default, so "no preference" is a real value. */
export const DEFAULT_BACKGROUND: ChatBackground = { kind: 'theme', value: 'default' };

export interface BackgroundColor {
  id: string;
  name: string;
  value: string;
}

/**
 * Solid colours only. Six light and six dark so the palette is usable in both
 * app themes without the user having to guess which half applies to them.
 */
export const BACKGROUND_COLORS: BackgroundColor[] = [
  { id: 'porcelain', name: 'Porcelain', value: '#f7f5f2' },
  { id: 'linen', name: 'Linen', value: '#efe9df' },
  { id: 'mist', name: 'Mist', value: '#e8eef2' },
  { id: 'sage', name: 'Sage', value: '#e9efe6' },
  { id: 'blush', name: 'Blush', value: '#f6e9ec' },
  { id: 'sand', name: 'Sand', value: '#f2ead9' },
  { id: 'slate', name: 'Slate', value: '#2b2f3a' },
  { id: 'graphite', name: 'Graphite', value: '#1c1f26' },
  { id: 'midnight', name: 'Midnight', value: '#12141a' },
  { id: 'plum', name: 'Plum', value: '#2a2233' },
  { id: 'forest', name: 'Forest', value: '#1e2a24' },
  { id: 'ocean', name: 'Ocean', value: '#16232e' },
];

/** The built-in themes reuse the existing palette so nothing regresses. */
export const BACKGROUND_THEMES = CHAT_THEMES;

export function isBackgroundColor(value: string): boolean {
  return BACKGROUND_COLORS.some((color) => color.value === value);
}

/**
 * Picks the background that applies to one conversation.
 *
 * A per-chat row always wins. Otherwise the conversation's own category is
 * consulted before the global default, so "all group chats" never leaks into a
 * direct chat.
 */
export function resolveChatBackground(
  rows: ChatBackgroundRow[],
  conversationId: string,
  isGroup: boolean,
): ChatBackground {
  const chat = rows.find((row) => row.scope === 'chat' && row.conversationId === conversationId);
  if (chat) return { kind: chat.kind, value: chat.value };

  const category = rows.find((row) => row.scope === (isGroup ? 'group' : 'direct'));
  if (category) return { kind: category.kind, value: category.value };

  const all = rows.find((row) => row.scope === 'all');
  if (all) return { kind: all.kind, value: all.value };

  return DEFAULT_BACKGROUND;
}

/**
 * Turns a background into the style for the message scroll container.
 *
 * Bubbles are deliberately untouched: they keep their Mesta colours, which is
 * what keeps text legible on every wallpaper. An image gets a scrim in the app
 * background colour so a bright or busy photo cannot swallow the text.
 */
export function backgroundStyle(
  background: ChatBackground,
  imageUrl: string | null,
): React.CSSProperties {
  if (background.kind === 'theme') {
    const theme = CHAT_THEMES.find((item) => item.id === background.value) ?? CHAT_THEMES[0];
    return themeStyle(theme);
  }

  if (background.kind === 'color') {
    return { backgroundColor: background.value };
  }

  if (!imageUrl) return {};

  return {
    backgroundImage: `linear-gradient(hsl(var(--background) / 0.45), hsl(var(--background) / 0.45)), url("${imageUrl}")`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
  };
}

/** Human label for the current selection, used by the customiser summary. */
export function backgroundLabel(background: ChatBackground): string {
  if (background.kind === 'theme') {
    return CHAT_THEMES.find((theme) => theme.id === background.value)?.name ?? 'Mesta Purple';
  }
  if (background.kind === 'color') {
    return BACKGROUND_COLORS.find((color) => color.value === background.value)?.name ?? 'Custom colour';
  }
  return 'Your photo';
}

const CACHE_KEY = 'mesta:chat-backgrounds:v1';

/**
 * Local mirror of the server rows.
 *
 * The chat paints from this synchronously so a wallpaper never flashes to the
 * default while the network request is in flight. The server copy stays
 * authoritative and overwrites this on every successful fetch.
 */
export function readCachedBackgrounds(): ChatBackgroundRow[] {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChatBackgroundRow[]) : [];
  } catch {
    return [];
  }
}

export function writeCachedBackgrounds(rows: ChatBackgroundRow[]): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(rows));
  } catch {
    // A full quota must not break the chat; the server copy still applies.
  }
}

export const CHAT_BACKGROUND_EVENT = 'mesta:chat-background';

export function emitBackgroundChange(): void {
  window.dispatchEvent(new Event(CHAT_BACKGROUND_EVENT));
}

/**
 * Folds a saved background into the cached rows.
 *
 * Replacing rather than appending keeps one row per scope target, which is what
 * the resolver assumes when it takes the first match.
 */
export function applyBackgroundToCache(
  rows: ChatBackgroundRow[],
  scope: ChatBackgroundScope,
  conversationId: string | null,
  background: ChatBackground,
): ChatBackgroundRow[] {
  const next = rows.filter(
    (row) => !(row.scope === scope && row.conversationId === conversationId),
  );
  next.push({ scope, conversationId, kind: background.kind, value: background.value });
  return next;
}
