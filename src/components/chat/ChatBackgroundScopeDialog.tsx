import { useState } from 'react';
import { Check, Loader2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { ChatBackgroundScope } from '@/lib/chatBackground';
import { cn } from '@/lib/utils';

const SCOPES: { id: ChatBackgroundScope; title: string; description: string }[] = [
  { id: 'chat', title: 'Only this chat', description: 'Just this conversation.' },
  { id: 'direct', title: 'All individual chats', description: 'Every 1-to-1 chat.' },
  { id: 'group', title: 'All group chats', description: 'Every group conversation.' },
  {
    id: 'all',
    title: 'All chats',
    description: 'Individual and group chats, including new ones.',
  },
];

/**
 * Asks where the chosen wallpaper should apply.
 *
 * Dismissing this dialog applies nothing: the draft only reaches the database
 * after a scope is confirmed, so closing it is a true cancel.
 */
export function ChatBackgroundScopeDialog({
  open,
  onOpenChange,
  isGroup,
  saving,
  error,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isGroup: boolean;
  saving: boolean;
  error: string | null;
  onConfirm: (scope: ChatBackgroundScope) => void;
}) {
  // A group chat most likely wants the group default, a direct chat the direct
  // one; "this chat" stays available but is not the presumptive choice.
  const [scope, setScope] = useState<ChatBackgroundScope>(isGroup ? 'group' : 'direct');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Where would you like to apply this background?
          </DialogTitle>
          <DialogDescription>
            This only changes what you see. Nobody else in the chat is affected.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2">
          {SCOPES.map((option) => {
            const active = scope === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setScope(option.id)}
                className={cn(
                  'flex min-h-12 items-center gap-3 rounded-lg border p-3 text-left transition',
                  active
                    ? 'border-primary bg-primary/5 ring-2 ring-primary/25'
                    : 'border-border hover:border-primary/40',
                )}
              >
                <span
                  className={cn(
                    'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                    active ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                  )}
                >
                  {active && <Check className="h-3 w-3" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{option.title}</span>
                  <span className="block text-xs text-muted-foreground">{option.description}</span>
                </span>
              </button>
            );
          })}
        </div>

        {error && <p className="text-xs text-destructive">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => onConfirm(scope)} disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Applying…
              </>
            ) : (
              'Apply background'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
