import { useEffect, useMemo, useState } from 'react';
import { Loader2, MessageSquareHeart, Star } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
  categoryLabel,
  computeAnalytics,
  listFeedbackForAdmin,
  statusLabel,
  updateFeedbackStatus,
  type AdminFeedbackRow,
  type FeedbackStatus,
} from '@/services/feedback';

const ALL = 'all';

export type DatePreset = 'all' | 'today' | '7d' | '30d' | 'custom';

const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'custom', label: 'Custom range' },
];

function startOfDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function endOfDay(date: Date): Date {
  const next = new Date(date);
  next.setHours(23, 59, 59, 999);
  return next;
}

/** Resolves a preset into an inclusive [from, to] window, or null for all time. */
export function resolveWindow(
  preset: DatePreset,
  customStart: string,
  customEnd: string,
): { from: Date; to: Date } | null {
  const now = new Date();
  if (preset === 'today') return { from: startOfDay(now), to: endOfDay(now) };
  if (preset === '7d') {
    const from = startOfDay(now);
    from.setDate(from.getDate() - 6);
    return { from, to: endOfDay(now) };
  }
  if (preset === '30d') {
    const from = startOfDay(now);
    from.setDate(from.getDate() - 29);
    return { from, to: endOfDay(now) };
  }
  if (preset === 'custom') {
    const from = customStart ? startOfDay(new Date(customStart)) : null;
    const to = customEnd ? endOfDay(new Date(customEnd)) : null;
    if (!from && !to) return null;
    return {
      from: from ?? new Date(0),
      to: to ?? endOfDay(now),
    };
  }
  return null;
}

function formatDate(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function statusVariant(status: FeedbackStatus): 'default' | 'secondary' | 'outline' {
  if (status === 'resolved') return 'default';
  if (status === 'in_progress') return 'secondary';
  return 'outline';
}

export default function AdminFeedbackPage() {
  const [rows, setRows] = useState<AdminFeedbackRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [ratingFilter, setRatingFilter] = useState(ALL);
  const [categoryFilter, setCategoryFilter] = useState(ALL);
  const [statusFilter, setStatusFilter] = useState(ALL);
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listFeedbackForAdmin()
      .then((data) => {
        if (!cancelled) setRows(data);
      })
      .catch(() => {
        if (!cancelled) toast.error('Could not load feedback');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const window = resolveWindow(datePreset, customStart, customEnd);
    return rows.filter((row) => {
      if (ratingFilter !== ALL && String(row.rating) !== ratingFilter) return false;
      if (categoryFilter !== ALL && row.category !== categoryFilter) return false;
      if (statusFilter !== ALL && row.status !== statusFilter) return false;
      if (window) {
        const created = new Date(row.created_at);
        if (created < window.from || created > window.to) return false;
      }
      return true;
    });
  }, [rows, ratingFilter, categoryFilter, statusFilter, datePreset, customStart, customEnd]);

  const analytics = useMemo(() => computeAnalytics(filtered), [filtered]);

  const changeStatus = async (row: AdminFeedbackRow, status: FeedbackStatus) => {
    setSavingId(row.id);
    try {
      await updateFeedbackStatus(row.id, status);
      setRows((prev) => prev.map((item) => (item.id === row.id ? { ...item, status } : item)));
      toast.success(`Marked as ${statusLabel(status).toLowerCase()}`);
    } catch {
      toast.error('Could not update this feedback');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-balance md:text-2xl">Feedback</h1>
        <p className="text-sm text-muted-foreground text-pretty">
          Daily ratings and suggestions submitted by users.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Responses</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{analytics.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Average rating</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-2">
            <p className="text-2xl font-semibold">{analytics.average.toFixed(1)}</p>
            <Star className="size-4 text-primary" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Open</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">
              {(analytics.byStatus.new ?? 0) + (analytics.byStatus.in_progress ?? 0)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Rating breakdown</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {[5, 4, 3, 2, 1].map((value) => {
            const count = analytics.byRating[value] ?? 0;
            const pct = analytics.total ? Math.round((count / analytics.total) * 100) : 0;
            return (
              <div key={value} className="flex items-center gap-3">
                <span className="w-6 shrink-0 text-xs text-muted-foreground">{value}★</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                </div>
                <span className="w-10 shrink-0 text-right text-xs text-muted-foreground">{count}</span>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap">
        <Select value={datePreset} onValueChange={(next) => setDatePreset(next as DatePreset)}>
          <SelectTrigger className="w-full md:w-44">
            <SelectValue placeholder="Date range" />
          </SelectTrigger>
          <SelectContent>
            {DATE_PRESETS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {datePreset === 'custom' && (
          <>
            <Input
              type="date"
              value={customStart}
              onChange={(event) => setCustomStart(event.target.value)}
              aria-label="Start date"
              className="w-full md:w-44"
            />
            <Input
              type="date"
              value={customEnd}
              onChange={(event) => setCustomEnd(event.target.value)}
              aria-label="End date"
              className="w-full md:w-44"
            />
          </>
        )}
        <Select value={ratingFilter} onValueChange={setRatingFilter}>
          <SelectTrigger className="w-full md:w-40">
            <SelectValue placeholder="Rating" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All ratings</SelectItem>
            {[5, 4, 3, 2, 1].map((value) => (
              <SelectItem key={value} value={String(value)}>
                {value} star{value === 1 ? '' : 's'}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-full md:w-48">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All categories</SelectItem>
            {FEEDBACK_CATEGORIES.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full md:w-44">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All statuses</SelectItem>
            {FEEDBACK_STATUSES.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card className="min-w-0">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-16 text-center">
              <MessageSquareHeart className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No feedback matches these filters.</p>
            </div>
          ) : (
            <div className="w-full max-w-full overflow-x-auto bg-card">
              <Table className="[&>div]:max-w-full">
                <TableHeader>
                  <TableRow>
                    <TableHead className="whitespace-nowrap">User</TableHead>
                    <TableHead className="whitespace-nowrap">Rating</TableHead>
                    <TableHead className="whitespace-nowrap">Category</TableHead>
                    <TableHead className="whitespace-nowrap">Comment</TableHead>
                    <TableHead className="whitespace-nowrap">Submitted</TableHead>
                    <TableHead className="whitespace-nowrap">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-medium">{row.display_name ?? 'Unknown user'}</span>
                          <span className="text-xs text-muted-foreground">
                            {row.username ? `@${row.username}` : row.user_id.slice(0, 8)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{row.rating}★</TableCell>
                      <TableCell className="whitespace-nowrap">{categoryLabel(row.category)}</TableCell>
                      <TableCell className="max-w-xs whitespace-normal break-words text-sm">
                        {row.comment ?? <span className="text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                        {formatDate(row.created_at)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Badge variant={statusVariant(row.status)}>{statusLabel(row.status)}</Badge>
                          <Select
                            value={row.status}
                            onValueChange={(next) => void changeStatus(row, next as FeedbackStatus)}
                            disabled={savingId === row.id}
                          >
                            <SelectTrigger className="h-8 w-32">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {FEEDBACK_STATUSES.map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
