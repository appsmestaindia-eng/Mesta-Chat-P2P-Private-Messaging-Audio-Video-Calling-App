import { MessageCircle, Send } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

const EMOJIS = ['❤️', '😂', '😮', '😢', '🔥', '👏', '🙌', '😍', '👍', '🎉'];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  authorName: string;
  movementLabel: string;
  blockedReason: string | null;
  sending: boolean;
  onSend: (text: string) => void;
}

export default function MovementReplyDialog({
  open,
  onOpenChange,
  authorName,
  movementLabel,
  blockedReason,
  sending,
  onSend,
}: Props) {
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!open) setText('');
  }, [open]);

  const trimmed = text.trim();
  const disabled = Boolean(blockedReason) || sending || trimmed.length === 0;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="rounded-t-2xl pb-[max(1rem,env(safe-area-inset-bottom))]"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          inputRef.current?.focus();
        }}
      >
        <SheetHeader className="text-left">
          <SheetTitle className="text-balance">Reply privately</SheetTitle>
          <SheetDescription className="text-pretty">
            {movementLabel} · only {authorName} can read this. It is encrypted on your device
            before it leaves.
          </SheetDescription>
        </SheetHeader>

        {blockedReason ? (
          <p className="mt-3 rounded-xl border border-border bg-muted px-3 py-3 text-sm text-muted-foreground">
            {blockedReason}
          </p>
        ) : (
          <>
            <Textarea
              ref={inputRef}
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={`Write a reply to ${authorName}…`}
              rows={3}
              maxLength={500}
              className="mt-3 resize-none text-base"
            />

            <div className="mt-2 flex flex-wrap gap-1">
              {EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setText((value) => value + emoji)}
                  aria-label={`Add ${emoji}`}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-lg transition-colors hover:bg-muted"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </>
        )}

        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-[11px] text-muted-foreground">{trimmed.length}/500</span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className={cn('h-11', disabled && 'opacity-60')}
              disabled={disabled}
              onClick={() => onSend(trimmed)}
            >
              {sending ? (
                <MessageCircle className="mr-2 h-4 w-4 animate-pulse" />
              ) : (
                <Send className="mr-2 h-4 w-4" />
              )}
              {sending ? 'Sending…' : 'Send'}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
