import { useMemo, useRef, useState } from 'react';
import { AlignCenter, AlignLeft, AlignRight, Smile } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

export type TextAlign = 'left' | 'center' | 'right';

export interface TextMovementStyle {
  font: string;
  size: number;
  align: TextAlign;
  color: string;
  background: string;
}

export const TEXT_FONTS = [
  { id: 'serif', label: 'Serif', stack: 'Georgia, "Times New Roman", serif' },
  { id: 'sans', label: 'Sans', stack: 'Inter, system-ui, sans-serif' },
  { id: 'mono', label: 'Mono', stack: '"JetBrains Mono", ui-monospace, monospace' },
  { id: 'display', label: 'Display', stack: '"Playfair Display", Georgia, serif' },
] as const;

export const TEXT_COLORS = ['#ffffff', '#f5e6ff', '#c4b5fd', '#fbbf24', '#34d399', '#0f0a1a'];
export const TEXT_BACKGROUNDS = ['#1a1024', '#2d1b4e', '#0f172a', '#3b1d2e', '#12312b', '#000000'];

export const DEFAULT_TEXT_STYLE: TextMovementStyle = {
  font: 'serif',
  size: 32,
  align: 'center',
  color: '#ffffff',
  background: '#1a1024',
};

export function fontStack(id: string): string {
  return TEXT_FONTS.find((item) => item.id === id)?.stack ?? TEXT_FONTS[0].stack;
}

const EMOJIS = ['✨', '💜', '🔥', '🌙', '☕', '🎧', '🌊', '🕊️', '💫', '🌸', '⚡', '🖤'];

interface Props {
  value: string;
  style: TextMovementStyle;
  onChange: (value: string) => void;
  onStyleChange: (style: TextMovementStyle) => void;
}

export default function TextMovementComposer({ value, style, onChange, onStyleChange }: Props) {
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);

  const patch = (next: Partial<TextMovementStyle>) => onStyleChange({ ...style, ...next });

  const insertEmoji = (emoji: string) => {
    const el = areaRef.current;
    if (!el) {
      onChange(`${value}${emoji}`);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    onChange(`${value.slice(0, start)}${emoji}${value.slice(end)}`);
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  };

  const previewStyle = useMemo(
    () => ({
      fontFamily: fontStack(style.font),
      fontSize: `${style.size}px`,
      lineHeight: 1.25,
      color: style.color,
      textAlign: style.align,
      background: style.background,
    }),
    [style],
  );

  return (
    <div className="space-y-4">
      <div
        className="flex min-h-48 items-center justify-center overflow-hidden rounded-xl p-5"
        style={previewStyle}
      >
        <p className="w-full whitespace-pre-wrap break-words text-balance">
          {value.trim() || 'Your words appear here'}
        </p>
      </div>

      <Textarea
        ref={areaRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Write something worth sharing…"
        rows={3}
        maxLength={280}
        className="resize-none px-3"
      />

      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {TEXT_FONTS.map((font) => (
            <Button
              key={font.id}
              type="button"
              size="sm"
              variant={style.font === font.id ? 'default' : 'outline'}
              onClick={() => patch({ font: font.id })}
              style={{ fontFamily: font.stack }}
            >
              {font.label}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="w-12 shrink-0 text-xs text-muted-foreground">Size</span>
          <input
            type="range"
            min={18}
            max={56}
            step={2}
            value={style.size}
            onChange={(event) => patch({ size: Number(event.target.value) })}
            className="min-w-0 flex-1 accent-primary"
            aria-label="Font size"
          />
          <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
            {style.size}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'left', Icon: AlignLeft, label: 'Align left' },
              { id: 'center', Icon: AlignCenter, label: 'Align centre' },
              { id: 'right', Icon: AlignRight, label: 'Align right' },
            ] as const
          ).map(({ id, Icon, label }) => (
            <Button
              key={id}
              type="button"
              size="icon"
              variant={style.align === id ? 'default' : 'outline'}
              onClick={() => patch({ align: id })}
              aria-label={label}
            >
              <Icon className="h-4 w-4" />
            </Button>
          ))}
          <Button
            type="button"
            size="icon"
            variant={emojiOpen ? 'default' : 'outline'}
            onClick={() => setEmojiOpen((open) => !open)}
            aria-label="Insert emoji"
          >
            <Smile className="h-4 w-4" />
          </Button>
        </div>

        {emojiOpen && (
          <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-muted/50 p-2">
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => insertEmoji(emoji)}
                className="flex h-10 w-10 items-center justify-center rounded-md text-lg hover:bg-accent"
                aria-label={`Insert ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          <span className="w-12 shrink-0 text-xs text-muted-foreground">Text</span>
          <div className="flex flex-wrap gap-1.5">
            {TEXT_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => patch({ color })}
                className={cn(
                  'h-8 w-8 rounded-full border-2',
                  style.color === color ? 'border-primary' : 'border-border',
                )}
                style={{ background: color }}
                aria-label={`Text colour ${color}`}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="w-12 shrink-0 text-xs text-muted-foreground">Back</span>
          <div className="flex flex-wrap gap-1.5">
            {TEXT_BACKGROUNDS.map((background) => (
              <button
                key={background}
                type="button"
                onClick={() => patch({ background })}
                className={cn(
                  'h-8 w-8 rounded-full border-2',
                  style.background === background ? 'border-primary' : 'border-border',
                )}
                style={{ background }}
                aria-label={`Background ${background}`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
