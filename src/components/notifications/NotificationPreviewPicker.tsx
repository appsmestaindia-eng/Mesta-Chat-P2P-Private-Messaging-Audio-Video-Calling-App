import { Bell, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';

export type NotificationPreviewMode = 'plain' | 'encrypted';

const OPTIONS: {
  id: NotificationPreviewMode;
  label: string;
  description: string;
  icon: typeof Bell;
}[] = [
  {
    id: 'plain',
    label: 'Plain Text',
    description: 'Sender name and the message text.',
    icon: Bell,
  },
  {
    id: 'encrypted',
    label: 'Encrypted Message',
    description: 'Sender name only, body replaced with a neutral line.',
    icon: Lock,
  },
];

interface Props {
  value: NotificationPreviewMode;
  onChange: (mode: NotificationPreviewMode) => void;
  senderName?: string;
  sampleText?: string;
  disabled?: boolean;
}

/**
 * Two-way notification type picker with a live mock of the banner.
 *
 * The mock is rendered from the same strings the push backend sends, so what a
 * user sees here is what lands on their lock screen.
 */
export function NotificationPreviewPicker({
  value,
  onChange,
  senderName = 'Darshan',
  sampleText = 'Hello! Good Morning',
  disabled = false,
}: Props) {
  const preview =
    value === 'plain'
      ? { title: senderName, body: sampleText }
      : { title: senderName, body: 'Encrypted Message Received.' };

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {OPTIONS.map((option) => {
          const Icon = option.icon;
          const active = value === option.id;
          return (
            <button
              key={option.id}
              type="button"
              disabled={disabled}
              onClick={() => onChange(option.id)}
              aria-pressed={active}
              className={cn(
                'flex min-h-12 w-full items-start gap-3 rounded-lg border px-3 py-3 text-left transition-colors',
                active ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/60',
                disabled && 'opacity-60',
              )}
            >
              <Icon
                className={cn(
                  'mt-0.5 size-4 shrink-0',
                  active ? 'text-primary' : 'text-muted-foreground',
                )}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">{option.label}</span>
                <span className="block text-pretty text-xs text-muted-foreground">
                  {option.description}
                </span>
              </span>
              <span
                className={cn(
                  'mt-1 size-4 shrink-0 rounded-full border',
                  active ? 'border-primary bg-primary' : 'border-border',
                )}
              />
            </button>
          );
        })}
      </div>

      <div className="rounded-lg border border-border bg-muted/40 p-3">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Live preview
        </p>
        <div className="flex items-start gap-3 rounded-lg bg-card p-3 shadow-sm">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Bell className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{preview.title}</p>
            <p className="break-words text-pretty text-sm text-muted-foreground">{preview.body}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
