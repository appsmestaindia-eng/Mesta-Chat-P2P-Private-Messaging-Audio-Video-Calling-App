import { useState } from 'react';
import { Logo } from '@/components/common/Logo';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { getWordmarkFont, setWordmarkFont, WORDMARK_FONTS, type WordmarkFontId } from '@/lib/wordmark';

export default function BrandPreviewPage() {
  const [selected, setSelected] = useState<WordmarkFontId>(() => getWordmarkFont());
  const [applied, setApplied] = useState<WordmarkFontId>(() => getWordmarkFont());

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 md:px-6">
      <h1 className="text-balance font-serif text-xl font-bold md:text-2xl">Logo wordmark</h1>
      <p className="mt-1 text-pretty text-sm text-muted-foreground">
        Five options, rendered with the real logo mark at real sizes. Nothing changes until you
        press Apply.
      </p>

      <div className="mt-5 flex flex-col gap-3">
        {WORDMARK_FONTS.map((font) => {
          const active = selected === font.id;
          return (
            <Card
              key={font.id}
              className={active ? 'border-primary ring-1 ring-primary' : undefined}
            >
              <CardContent className="flex flex-col gap-3 p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium">{font.label}</span>
                  {applied === font.id && (
                    <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">
                      In use
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-6 rounded-md bg-muted/40 px-4 py-4">
                  <Logo size="lg" name="Mesta Chat" className={font.className} />
                  <Logo size="md" name="Mesta Chat" className={font.className} />
                  <Logo size="sm" name="Mesta Chat" className={font.className} />
                </div>

                <p className="text-pretty text-xs text-muted-foreground">{font.note}</p>

                <Button
                  type="button"
                  variant={active ? 'default' : 'outline'}
                  size="sm"
                  className="self-start"
                  onClick={() => setSelected(font.id)}
                >
                  {active ? 'Selected' : 'Select'}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="sticky bottom-0 mt-5 flex items-center justify-end gap-2 border-t border-border bg-background py-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setSelected(applied);
          }}
        >
          Cancel
        </Button>
        <Button
          type="button"
          onClick={() => {
            setWordmarkFont(selected);
            setApplied(selected);
          }}
        >
          Apply font
        </Button>
      </div>
    </div>
  );
}
