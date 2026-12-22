import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ScheduleMessageDialog } from '@/components/chat/ScheduleMessageDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { decryptMessage, encryptMessage } from '@/lib/e2ee';
import {
  cancelScheduledMessage,
  fetchScheduledMessages,
  type ScheduledMessage,
  updateScheduledMessage,
} from '@/services/scheduledMessages';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversationId: string;
}

const STATUS_LABEL: Record<ScheduledMessage['status'], string> = {
  pending: 'Scheduled',
  sent: 'Delivered',
  cancelled: 'Cancelled',
  failed: 'Failed',
};

export function ScheduledMessagesSheet({ open, onOpenChange, conversationId }: Props) {
  const [rows, setRows] = useState<ScheduledMessage[]>([]);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<ScheduledMessage | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchScheduledMessages(conversationId);
      setRows(data);
      const decoded: Record<string, string> = {};
      for (const row of data) {
        try {
          decoded[row.id] = await decryptMessage(conversationId, row.ciphertext, row.iv);
        } catch {
          decoded[row.id] = 'Unable to decrypt on this device.';
        }
      }
      setTexts(decoded);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load scheduled messages.');
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  const cancel = async (id: string) => {
    try {
      await cancelScheduledMessage(id);
      toast.success('Scheduled message cancelled.');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not cancel.');
    }
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-primary" />
              Scheduled messages
            </SheetTitle>
            <SheetDescription>
              Messages waiting to be delivered in this conversation.
            </SheetDescription>
          </SheetHeader>

          <div className="mt-4 space-y-2 overflow-y-auto px-1 pb-6">
            {loading && <p className="text-sm text-muted-foreground">Loading…</p>}
            {!loading && rows.length === 0 && (
              <p className="text-pretty text-sm text-muted-foreground">
                Nothing scheduled. Long-press the Send button to schedule a message.
              </p>
            )}
            {rows.map((row) => {
              const when = new Date(row.scheduled_for);
              const pending = row.status === 'pending';
              return (
                <div key={row.id} className="rounded-md border border-border bg-card p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 flex-1 text-pretty text-sm">
                      {texts[row.id] ?? '…'}
                    </p>
                    <Badge variant={pending ? 'secondary' : 'outline'} className="shrink-0">
                      {STATUS_LABEL[row.status]}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {when.toLocaleString(undefined, {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                  {row.status === 'failed' && row.failure_reason && (
                    <p className="mt-1 text-xs text-destructive">{row.failure_reason}</p>
                  )}
                  {pending && (
                    <div className="mt-2 flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setEditing(row)}
                        className="gap-1"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void cancel(row.id)}
                        className="gap-1 text-destructive"
                      >
                        <Trash2 className="h-3 w-3" />
                        Cancel
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>

      <ScheduleMessageDialog
        open={editing !== null}
        onOpenChange={(next) => {
          if (!next) setEditing(null);
        }}
        preview={editing ? (texts[editing.id] ?? '') : ''}
        initialValue={editing ? toLocalValue(editing.scheduled_for) : undefined}
        confirmLabel="Save changes"
        onConfirm={async (when) => {
          if (!editing) return;
          const plain = texts[editing.id] ?? '';
          const { ciphertext, iv } = await encryptMessage(conversationId, plain);
          await updateScheduledMessage(editing.id, {
            ciphertext,
            iv,
            scheduled_for: when.toISOString(),
          });
          toast.success('Scheduled message updated.');
          setEditing(null);
          await load();
        }}
      />
    </>
  );
}

function toLocalValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
