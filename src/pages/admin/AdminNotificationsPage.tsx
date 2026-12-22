import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Inbox,
  Lock,
  MessageSquare,
  MinusCircle,
  Phone,
  RefreshCw,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchDeliveryLog, fetchDeliveryStats } from '@/services/privacy';
import type { DeliveryRow } from '@/types/privacy.types';

type DeliveryStatus = 'sent' | 'skipped' | 'failed' | 'queued';
type StatusFilter = 'all' | DeliveryStatus;

const STATUS_ORDER: DeliveryStatus[] = ['sent', 'skipped', 'failed', 'queued'];

const STATUS_META: Record<
  DeliveryStatus,
  { label: string; badge: string; icon: string; hint: string }
> = {
  sent: {
    label: 'Sent',
    badge: 'border-primary/30 bg-primary/10 text-primary',
    icon: 'text-primary',
    hint: 'Delivered to the recipient',
  },
  skipped: {
    label: 'Skipped',
    badge: 'border-border bg-muted text-muted-foreground',
    icon: 'text-muted-foreground',
    hint: 'Suppressed by preferences',
  },
  failed: {
    label: 'Failed',
    badge: 'border-destructive/40 bg-destructive/10 text-destructive',
    icon: 'text-destructive',
    hint: 'Delivery attempt errored',
  },
  queued: {
    label: 'Queued',
    badge: 'border-accent/40 bg-accent/10 text-accent',
    icon: 'text-accent',
    hint: 'Waiting in the outbox',
  },
};

const STATUS_ICONS = {
  sent: CheckCircle2,
  skipped: MinusCircle,
  failed: AlertTriangle,
  queued: Clock,
} as const;

const CATEGORY_META: Record<string, { label: string; icon: typeof MessageSquare }> = {
  message: { label: 'Message', icon: MessageSquare },
  group: { label: 'Group', icon: Users },
  call: { label: 'Call', icon: Phone },
  activity: { label: 'Activity', icon: Activity },
};

const FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'sent', label: 'Sent' },
  { value: 'skipped', label: 'Skipped' },
  { value: 'failed', label: 'Failed' },
  { value: 'queued', label: 'Queued' },
];

function isDeliveryStatus(value: string): value is DeliveryStatus {
  return (STATUS_ORDER as string[]).includes(value);
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatusBadge({ status }: { status: string }) {
  if (!isDeliveryStatus(status)) {
    return (
      <Badge variant="outline" className="font-mono text-[11px]">
        {status || 'unknown'}
      </Badge>
    );
  }
  const meta = STATUS_META[status];
  return (
    <Badge variant="outline" className={`${meta.badge} font-medium`}>
      {meta.label}
    </Badge>
  );
}

function CategoryCell({ category }: { category: string }) {
  const meta = CATEGORY_META[category];
  const Icon = meta?.icon ?? Activity;
  return (
    <span className="inline-flex items-center gap-2">
      <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      <span className="capitalize">{meta?.label ?? category ?? '—'}</span>
    </span>
  );
}

function StatCard({
  status,
  value,
  loading,
}: {
  status: DeliveryStatus;
  value: number;
  loading: boolean;
}) {
  const meta = STATUS_META[status];
  const Icon = STATUS_ICONS[status];
  return (
    <div className="ed-card min-w-0 p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="ed-meta leading-tight">{meta.label}</p>
        <span className="rounded-md bg-muted p-1.5">
          <Icon className={`h-3.5 w-3.5 ${meta.icon}`} />
        </span>
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-8 w-14" />
      ) : (
        <p className="mt-3 font-serif text-3xl font-bold leading-none tracking-tight">
          {value.toLocaleString('en-US')}
        </p>
      )}
      <p className="mt-2 text-xs text-muted-foreground">{meta.hint}</p>
    </div>
  );
}

export default function AdminNotificationsPage() {
  const [rows, setRows] = useState<DeliveryRow[]>([]);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>('all');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [log, summary] = await Promise.all([fetchDeliveryLog(200), fetchDeliveryStats()]);
      setRows(log);
      const tally: Record<string, number> = {};
      for (const entry of summary) {
        tally[entry.status] = (tally[entry.status] ?? 0) + entry.count;
      }
      setStats(tally);
    } catch (err) {
      setRows([]);
      setStats({});
      const message = err instanceof Error ? err.message : 'Could not load the delivery log';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleRows = useMemo(
    () => (filter === 'all' ? rows : rows.filter((row) => row.status === filter)),
    [rows, filter],
  );

  const total = STATUS_ORDER.reduce((sum, status) => sum + (stats[status] ?? 0), 0);

  return (
    <div className="mx-auto w-full max-w-6xl">
      <header className="mb-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="ed-meta">Super Admin · Delivery</p>
            <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight md:text-4xl">
              Notification delivery
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Operational health of the notification pipeline — what was sent, what was suppressed
              and what failed, without ever touching message content.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
        <div className="sig-masthead-rule mt-4" />
      </header>

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {STATUS_ORDER.map((status) => (
          <StatCard
            key={status}
            status={status}
            value={stats[status] ?? 0}
            loading={loading && total === 0}
          />
        ))}
      </div>

      {error ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3">
          <p className="min-w-0 text-sm text-destructive">{error}</p>
          <Button variant="outline" size="sm" onClick={() => void load()}>
            Try again
          </Button>
        </div>
      ) : null}

      <div className="ed-card min-w-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="min-w-0">
            <p className="ed-meta">Delivery log</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {loading
                ? 'Loading recent deliveries…'
                : `${visibleRows.length.toLocaleString('en-US')} of ${rows.length.toLocaleString('en-US')} recent entries`}
            </p>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <Select value={filter} onValueChange={(value) => setFilter(value as StatusFilter)}>
              <SelectTrigger className="h-9 w-full min-w-0 sm:w-44" aria-label="Filter by status">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                {FILTER_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0"
              onClick={() => void load()}
              disabled={loading}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="sr-only sm:not-sr-only">Refresh</span>
            </Button>
          </div>
        </div>

        <div className="w-full max-w-full overflow-x-auto bg-card">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">Time</th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">
                  Category
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">
                  Status
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">
                  Reason
                </th>
              </tr>
            </thead>
            <tbody>
              {loading && rows.length === 0
                ? Array.from({ length: 6 }).map((_, index) => (
                    <tr key={index} className="border-b border-border last:border-0">
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-3 w-32" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-3 w-24" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-5 w-16 rounded-md" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-3 w-40" />
                      </td>
                    </tr>
                  ))
                : visibleRows.map((row) => (
                    <tr
                      key={row.id}
                      className="border-b border-border last:border-0 hover:bg-muted/40"
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {formatDateTime(row.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <CategoryCell category={row.category} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {row.reason ? row.reason : '—'}
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>

        {!loading && visibleRows.length === 0 ? (
          <div className="border-t border-border px-4 py-12 text-center">
            <Inbox className="mx-auto h-6 w-6 text-muted-foreground" />
            <p className="mt-3 font-serif text-lg font-bold">
              {rows.length === 0 ? 'No deliveries recorded yet' : 'No deliveries match this filter'}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {rows.length === 0
                ? 'Notification attempts will appear here as soon as the pipeline runs.'
                : 'Try another status, or refresh to pull the latest entries.'}
            </p>
            {rows.length > 0 && filter !== 'all' ? (
              <Button variant="outline" size="sm" className="mt-4" onClick={() => setFilter('all')}>
                Clear filter
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="ed-card mt-5 min-w-0 border-l-2 border-l-accent p-5">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-accent" />
          <p className="ed-meta">Privacy by design</p>
        </div>
        <h2 className="mt-2 font-serif text-xl font-bold tracking-tight">
          Monitoring never exposes what was said
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          This log records only the notification category, the delivery status and a non-reversible
          dedupe key. Message content, profile-private fields and encryption keys are never written
          here — MestaChat cannot read them, and neither can this console.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {['Category', 'Status', 'Dedupe key (hashed)'].map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted px-2 py-1 text-xs text-muted-foreground"
            >
              <CheckCircle2 className="h-3 w-3 text-primary" />
              {item}
            </span>
          ))}
          {['Message content', 'Profile-private fields', 'Encryption keys'].map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted px-2 py-1 text-xs text-muted-foreground"
            >
              <Lock className="h-3 w-3" />
              {item} — never recorded
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
