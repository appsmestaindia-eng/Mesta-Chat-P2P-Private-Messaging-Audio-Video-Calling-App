import { useEffect, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  MAX_SCHEDULE_DAYS,
  maxScheduleDate,
  toLocalInput,
  validateScheduleTime,
} from '@/services/scheduledMessages';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Preview of the message being scheduled. */
  preview: string;
  /** Existing value when editing an already-scheduled message. */
  initialValue?: string;
  confirmLabel?: string;
  onConfirm: (when: Date) => Promise<void> | void;
}

function defaultSlot(): string {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setSeconds(0, 0);
  return toLocalInput(d);
}

export function ScheduleMessageDialog({
  open,
  onOpenChange,
  preview,
  initialValue,
  confirmLabel = 'Schedule message',
  onConfirm,
}: Props) {
  const [value, setValue] = useState(initialValue ?? defaultSlot());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setValue(initialValue ?? defaultSlot());
      setError(null);
    }
  }, [open, initialValue]);

  const submit = async () => {
    const problem = validateScheduleTime(value);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    try {
      await onConfirm(new Date(value));
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not schedule the message.');
    } finally {
      setBusy(false);
    }
  };

  const when = value ? new Date(value) : null;
  const readable =
    when && !Number.isNaN(when.getTime())
      ? when.toLocaleString(undefined, {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-primary" />
            Schedule message
          </DialogTitle>
          <DialogDescription>
            Delivered automatically at the time you choose, up to {MAX_SCHEDULE_DAYS} days ahead.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {preview && (
            <div className="rounded-md border border-border bg-muted/40 px-3 py-2">
              <p className="line-clamp-3 text-pretty text-sm">{preview}</p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="schedule-when">Date and time</Label>
            <Input
              id="schedule-when"
              type="datetime-local"
              value={value}
              min={toLocalInput(new Date())}
              max={toLocalInput(maxScheduleDate())}
              onChange={(e) => {
                setValue(e.target.value);
                setError(null);
              }}
              className="px-3"
            />
            <p className="text-xs text-muted-foreground">
              Times are in your local timezone ({Intl.DateTimeFormat().resolvedOptions().timeZone}).
            </p>
          </div>

          {readable && (
            <div className="rounded-md bg-secondary px-3 py-2 text-sm text-secondary-foreground">
              Sends {readable}
            </div>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex flex-col gap-2 md:flex-row md:justify-end">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={() => void submit()} disabled={busy}>
              {confirmLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
