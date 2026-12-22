/** Wordmark font options. Scoped to the logo wordmark only — the app's global
 *  typography is untouched. */
export const WORDMARK_FONTS = [
  {
    id: 'inter',
    label: 'Inter',
    className: 'wordmark-inter',
    note: 'Neutral and highly legible. The safest tech-brand default.',
  },
  {
    id: 'manrope',
    label: 'Manrope',
    className: 'wordmark-manrope',
    note: 'Geometric with soft terminals. Modern, friendly, premium.',
  },
  {
    id: 'jakarta',
    label: 'Plus Jakarta Sans',
    className: 'wordmark-jakarta',
    note: 'Wide apertures and confident weight. Reads well at small sizes.',
  },
  {
    id: 'sora',
    label: 'Sora',
    className: 'wordmark-sora',
    note: 'Technical and slightly condensed. Distinctive without shouting.',
  },
  {
    id: 'grotesk',
    label: 'Space Grotesk',
    className: 'wordmark-grotesk',
    note: 'Quirky details on a grotesque base. Most character of the five.',
  },
] as const;

export type WordmarkFontId = (typeof WORDMARK_FONTS)[number]['id'];

const KEY = 'mesta.wordmarkFont';

export function getWordmarkFont(): WordmarkFontId {
  if (typeof window === 'undefined') return 'inter';
  const stored = window.localStorage.getItem(KEY);
  return (WORDMARK_FONTS.find((f) => f.id === stored)?.id ?? 'inter') as WordmarkFontId;
}

export function setWordmarkFont(id: WordmarkFontId): void {
  window.localStorage.setItem(KEY, id);
  window.dispatchEvent(new Event('mesta:wordmark-font'));
}

export function wordmarkClass(id: WordmarkFontId): string {
  return WORDMARK_FONTS.find((f) => f.id === id)?.className ?? 'wordmark-inter';
}
