import { useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { CHAT_THEMES, readChatTheme, writeChatTheme } from '@/lib/chatTheme';

interface Props {
  conversationId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApplied: (themeId: string) => void;
}

export function ChatThemePicker({ conversationId, open, onOpenChange, onApplied }: Props) {
  const [selected, setSelected] = useState(() => readChatTheme(conversationId).id);

  const apply = () => {
    writeChatTheme(conversationId, selected);
    onApplied(selected);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Palette className="h-4 w-4" />
            Chat theme
          </DialogTitle>
          <DialogDescription>
            Choose a look for this conversation. It applies only to this chat, on this device.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          {CHAT_THEMES.map((theme) => {
            const active = selected === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => setSelected(theme.id)}
                className={`flex items-center gap-3 rounded-lg border p-3 text-left transition ${
                  active ? 'border-primary ring-2 ring-primary/30' : 'border-border hover:border-primary/40'
                }`}
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border"
                  style={{ backgroundColor: theme.background || 'hsl(var(--muted))' }}
                >
                  <span
                    className="h-4 w-4 rounded-full"
                    style={{ backgroundColor: theme.outgoing || 'hsl(var(--primary))' }}
                  />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{theme.name}</span>
                {active && <Check className="h-4 w-4 shrink-0 text-primary" />}
              </button>
            );
          })}
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={apply}>Apply</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
