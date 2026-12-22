import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import {
  cancelTransfer,
  isRunning,
  listMinimized,
  percentOf,
  subscribeTransfers,
} from '@/lib/transferStore';
import type { ActiveTransfer } from '@/lib/transferStore';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[unit]}`;
}

function statusLabel(transfer: ActiveTransfer): string {
  switch (transfer.phase) {
    case 'connecting':
      return 'Connecting';
    case 'reconnecting':
      return 'Reconnecting';
    case 'paused':
      return 'Paused';
    case 'verifying':
      return 'Verifying';
    case 'completed':
      return 'Done';
    case 'failed':
      return 'Failed';
    case 'cancelled':
      return 'Cancelled';
    default:
      return 'Transferring';
  }
}

/**
 * Floating indicator for transfers the user minimized. The transfer itself
 * lives in the store, so collapsing the dialog never interrupts it.
 */
export function TransferDock() {
  const [transfers, setTransfers] = useState<ActiveTransfer[]>(() => listMinimized());
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const sync = () => setTransfers(listMinimized());
    sync();
    return subscribeTransfers(sync);
  }, []);

  if (transfers.length === 0) return null;

  const overall =
    transfers.reduce((sum, t) => sum + percentOf(t), 0) / Math.max(1, transfers.length);

  return (
    <div className="fixed bottom-[calc(5rem+var(--inset-bottom))] right-3 z-40 w-[min(20rem,calc(100vw-1.5rem))] md:bottom-[calc(1.5rem+var(--inset-bottom))] md:right-6">
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-lg">
        <button
          type="button"
          className="flex w-full items-center gap-2 px-3 py-2.5 text-left"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-foreground">
              {transfers.length === 1 ? transfers[0].fileName : `${transfers.length} transfers`}
            </span>
            <span className="block text-xs text-muted-foreground">
              {transfers.length === 1
                ? `${statusLabel(transfers[0])} · ${percentOf(transfers[0])}%`
                : `${Math.round(overall)}% overall`}
            </span>
          </span>
          {expanded ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
          )}
        </button>

        {expanded && (
          <div className="max-h-64 overflow-y-auto border-t border-border">
            <div className="space-y-3 p-3">
              {transfers.map((transfer) => (
                <div key={transfer.id} className="space-y-1.5">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-foreground">
                        {transfer.fileName}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {statusLabel(transfer)} · {formatBytes(transfer.bytes)} of{' '}
                        {formatBytes(transfer.total)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 shrink-0 p-0 text-muted-foreground hover:text-foreground"
                      onClick={() => cancelTransfer(transfer.id)}
                      aria-label={`Cancel ${transfer.fileName}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <Progress value={percentOf(transfer)} className={cn('h-1.5')} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default TransferDock;
