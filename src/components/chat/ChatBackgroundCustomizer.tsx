import { useEffect, useRef, useState } from 'react';
import { Check, ImagePlus, Loader2, Palette, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  BACKGROUND_COLORS,
  BACKGROUND_THEMES,
  backgroundStyle,
  type ChatBackground,
} from '@/lib/chatBackground';
import { cn } from '@/lib/utils';
import { chatBackgroundUrl, uploadChatBackgroundImage } from '@/services/chatBackgrounds';

type Source = 'colors' | 'themes' | 'photo';

const SOURCES: { id: Source; label: string; icon: typeof Palette }[] = [
  { id: 'colors', label: 'Colours', icon: Palette },
  { id: 'themes', label: 'Themes', icon: Sparkles },
  { id: 'photo', label: 'Your photo', icon: ImagePlus },
];

function sourceFor(background: ChatBackground): Source {
  if (background.kind === 'image') return 'photo';
  if (background.kind === 'color') return 'colors';
  return 'themes';
}

/**
 * Live preview of the wallpaper behind real message bubbles.
 *
 * The bubbles reuse the exact classes the message list uses, so what the user
 * approves here is what the chat will look like — not an approximation.
 */
function ChatPreview({ background }: { background: ChatBackground }) {
  const imageUrl = background.kind === 'image' ? chatBackgroundUrl(background.value) : null;

  return (
    <div
      className="flex h-full min-h-64 flex-col gap-2 overflow-hidden rounded-xl border border-border p-3"
      style={backgroundStyle(background, imageUrl)}
    >
      <div className="flex items-center gap-2 rounded-lg bg-background/80 px-2.5 py-1.5 backdrop-blur-sm">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
          M
        </span>
        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground">
          Mesta Chat
        </span>
        <span className="text-[10px] text-muted-foreground">preview</span>
      </div>

      <div className="flex justify-start">
        <div className="max-w-[85%] rounded-2xl rounded-bl-md border border-border bg-card px-3.5 py-2 text-sm text-card-foreground shadow-sm">
          <p className="text-pretty">How does this background look?</p>
          <p className="mt-1 text-right text-[10px] text-muted-foreground">09:41</p>
        </div>
      </div>

      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2 text-sm text-primary-foreground shadow-sm">
          <p className="text-pretty">Readable, and it still feels like Mesta.</p>
          <p className="mt-1 text-right text-[10px] text-primary-foreground/70">09:42</p>
        </div>
      </div>

      <div className="flex justify-start">
        <div className="max-w-[85%] rounded-2xl rounded-bl-md border border-border bg-card px-3.5 py-2 text-sm text-card-foreground shadow-sm">
          <p className="text-pretty">Apply it wherever you like.</p>
          <p className="mt-1 text-right text-[10px] text-muted-foreground">09:42</p>
        </div>
      </div>
    </div>
  );
}

export function ChatBackgroundCustomizer({
  open,
  onOpenChange,
  initial,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: ChatBackground;
  onApply: (background: ChatBackground) => void;
}) {
  const [draft, setDraft] = useState<ChatBackground>(initial);
  const [source, setSource] = useState<Source>(() => sourceFor(initial));
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Reopening must start from what is actually applied, not from the last
  // abandoned draft. Depend on the primitive fields so a fresh object identity
  // from the parent cannot loop this effect.
  const initialKind = initial.kind;
  const initialValue = initial.value;
  useEffect(() => {
    if (!open) return;
    setDraft({ kind: initialKind, value: initialValue });
    setSource(sourceFor({ kind: initialKind, value: initialValue }));
    setError(null);
  }, [open, initialKind, initialValue]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);

    if (!file.type.startsWith('image/')) {
      setError('That file is not an image. Choose a PNG, JPEG or WebP.');
      return;
    }
    if (file.size > 1024 * 1024) {
      setError('That image is larger than 1 MB. Choose a smaller one.');
      return;
    }

    setUploading(true);
    try {
      const path = await uploadChatBackgroundImage(file);
      setDraft({ kind: 'image', value: path });
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : 'The image could not be uploaded.',
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Palette className="h-4 w-4" />
            Chat background
          </DialogTitle>
          <DialogDescription>
            Pick a colour, a theme or your own photo. Message bubbles keep their Mesta colours so
            text stays readable.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="min-w-0">
            <ChatPreview background={draft} />
          </div>

          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex gap-1 rounded-lg bg-muted p-1">
              {SOURCES.map((item) => {
                const Icon = item.icon;
                const active = source === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSource(item.id)}
                    className={cn(
                      'flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors',
                      active
                        ? 'bg-background text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {source === 'colors' && (
              <div className="grid grid-cols-6 gap-2">
                {BACKGROUND_COLORS.map((color) => {
                  const active = draft.kind === 'color' && draft.value === color.value;
                  return (
                    <button
                      key={color.id}
                      type="button"
                      onClick={() => setDraft({ kind: 'color', value: color.value })}
                      aria-label={color.name}
                      title={color.name}
                      className={cn(
                        'relative flex aspect-square items-center justify-center rounded-lg border transition',
                        active ? 'border-primary ring-2 ring-primary/30' : 'border-border',
                      )}
                      style={{ backgroundColor: color.value }}
                    >
                      {active && <Check className="h-4 w-4 text-primary-foreground drop-shadow" />}
                    </button>
                  );
                })}
              </div>
            )}

            {source === 'themes' && (
              <div className="grid grid-cols-2 gap-2">
                {BACKGROUND_THEMES.map((theme) => {
                  const active = draft.kind === 'theme' && draft.value === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => setDraft({ kind: 'theme', value: theme.id })}
                      className={cn(
                        'flex min-h-12 items-center gap-2 rounded-lg border p-2 text-left transition',
                        active
                          ? 'border-primary ring-2 ring-primary/30'
                          : 'border-border hover:border-primary/40',
                      )}
                    >
                      <span
                        className="h-7 w-7 shrink-0 rounded-md border border-border"
                        style={{ backgroundColor: theme.background || 'hsl(var(--muted))' }}
                      />
                      <span className="min-w-0 flex-1 truncate text-xs font-medium">
                        {theme.name}
                      </span>
                      {active && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
                    </button>
                  );
                })}
              </div>
            )}

            {source === 'photo' && (
              <div className="flex flex-col gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    void handleFile(event.target.files?.[0]);
                    event.target.value = '';
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 w-full"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                >
                  {uploading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Uploading…
                    </>
                  ) : (
                    <>
                      <ImagePlus className="mr-2 h-4 w-4" />
                      {draft.kind === 'image' ? 'Choose another photo' : 'Upload a photo'}
                    </>
                  )}
                </Button>
                <p className="text-[11px] text-muted-foreground">
                  PNG, JPEG or WebP up to 1 MB. A soft scrim is added behind the bubbles so text
                  stays readable on busy photos.
                </p>
              </div>
            )}

            {error && <p className="text-xs text-destructive">{error}</p>}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => onApply(draft)} disabled={uploading}>
            Apply
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
