import { Pin, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { PinnedMessage } from '@/services/api';

interface Props {
  pins: PinnedMessage[];
  textFor: (messageId: string) => string | null;
  onUnpin: (messageId: string) => void;
}

/** Shows the conversation's pinned messages (max 3, enforced by the database). */
export default function PinnedMessagesBar({ pins, textFor, onUnpin }: Props) {
  if (pins.length === 0) return null;

  return (
    <div className="border-b border-border bg-muted/40">
      <div className="flex items-center gap-1.5 px-3 pt-2">
        <Pin className="h-3 w-3 text-muted-foreground" />
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Pinned · {pins.length}/3
        </span>
      </div>
      <ul className="divide-y divide-border/60">
        {pins.map((pin) => {
          const text = textFor(pin.message_id);
          return (
            <li key={pin.id} className="flex items-center gap-2 px-3 py-1.5">
              <p className="min-w-0 flex-1 truncate text-xs text-foreground">
                {text?.trim() || 'Pinned message'}
              </p>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0"
                aria-label="Unpin message"
                onClick={() => onUnpin(pin.message_id)}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
