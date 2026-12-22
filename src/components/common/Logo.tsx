import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { getWordmarkFont, wordmarkClass, type WordmarkFontId } from '@/lib/wordmark';

/** Official Mesta mark: a padlock whose body forms an M. */
export const MESTA_LOGO_URL = '/brand/mesta-mark.png';

export const MESTA_TAGLINE = 'Privacy First';

const TILE = {
  sm: 'h-8 w-8 p-0.5',
  md: 'h-10 w-10 p-1',
  lg: 'h-14 w-14 p-1.5',
} as const;

const WORD = {
  sm: 'text-base md:text-lg',
  md: 'text-lg md:text-xl',
  lg: 'text-xl md:text-2xl',
} as const;

type LogoProps = {
  size?: keyof typeof TILE;
  showWordmark?: boolean;
  showTagline?: boolean;
  tone?: 'default' | 'inverse';
  className?: string;
  /** Wordmark rendered beside the mark. */
  name?: string;
};

export function Logo({
  size = 'md',
  showWordmark = true,
  showTagline = false,
  tone = 'default',
  className,
  name = 'Mesta Chat',
}: LogoProps) {
  const [font, setFont] = useState<WordmarkFontId>(() => getWordmarkFont());

  useEffect(() => {
    const sync = () => setFont(getWordmarkFont());
    window.addEventListener('mesta:wordmark-font', sync);
    return () => window.removeEventListener('mesta:wordmark-font', sync);
  }, []);

  return (
    <span className={cn('flex min-w-0 items-center gap-2.5', className)}>
      <span
        className={cn('flex shrink-0 items-center justify-center', TILE[size])}
      >
        <img
          src={MESTA_LOGO_URL}
          alt="Mesta"
          className="h-full w-full object-contain"
          loading="eager"
          decoding="async"
        />
      </span>
      {showWordmark && (
        <span className="flex min-w-0 flex-col">
          <span
            className={cn(
              'font-bold leading-none tracking-tight',
              wordmarkClass(font),
              tone === 'inverse' ? 'text-primary-foreground' : 'text-foreground',
              WORD[size],
            )}
          >
            {name}
          </span>
          {showTagline && (
            <span
              className={cn(
                'mt-1 text-[10px] font-medium uppercase leading-none tracking-[0.18em]',
                tone === 'inverse' ? 'text-primary-foreground/55' : 'text-muted-foreground',
              )}
            >
              {MESTA_TAGLINE}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
