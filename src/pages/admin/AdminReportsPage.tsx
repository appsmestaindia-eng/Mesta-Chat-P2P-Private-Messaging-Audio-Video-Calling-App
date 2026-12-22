import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileText, Flag, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { adminListReports, adminUpdateReport, fetchPublicProfiles } from '@/services/api';
import type { Report, ReportStatus } from '@/types/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

type TabValue = 'all' | ReportStatus;

/**
 * Shape of a row from the `public_profiles` view. Declared locally because the
 * shared `PublicProfile` alias resolves to `unknown` in the generated types.
 */
type PersonRef = {
  id: string | null;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
};

const TABS: { value: TabValue; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'reviewing', label: 'Reviewing' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'dismissed', label: 'Dismissed' },
];

const STATUS_OPTIONS: ReportStatus[] = ['open', 'reviewing', 'resolved', 'dismissed'];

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

function StatusBadge({ status }: { status: ReportStatus }) {
  if (status === 'open') return <Badge variant="destructive">Open</Badge>;
  if (status === 'reviewing')
    return <Badge className="border-transparent bg-accent text-accent-foreground">Reviewing</Badge>;
  if (status === 'resolved') return <Badge variant="secondary">Resolved</Badge>;
  return (
    <Badge variant="outline" className="text-muted-foreground">
      Dismissed
    </Badge>
  );
}

function personLabel(profile: PersonRef | undefined, fallbackId: string | null): string {
  if (!profile) return fallbackId ? `${fallbackId.slice(0, 8)}…` : '—';
  if (profile.username) return `@${profile.username}`;
  if (profile.display_name) return profile.display_name;
  return fallbackId ? `${fallbackId.slice(0, 8)}…` : '—';
}

export default function AdminReportsPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [profiles, setProfiles] = useState<Record<string, PersonRef>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabValue>('all');
  const [detail, setDetail] = useState<Report | null>(null);
  const [editing, setEditing] = useState<Report | null>(null);
  const [editStatus, setEditStatus] = useState<ReportStatus>('open');
  const [editNote, setEditNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminListReports();
      setReports(data);
      const ids = Array.from(
        new Set(
          data
            .flatMap((report) => [report.reporter_id, report.reported_user_id])
            .filter((value): value is string => Boolean(value)),
        ),
      );
      if (ids.length) {
        try {
          const people = (await fetchPublicProfiles(ids)) as PersonRef[];
          const map: Record<string, PersonRef> = {};
          for (const person of people) {
            if (person.id) map[person.id] = person;
          }
          setProfiles(map);
        } catch {
          setProfiles({});
        }
      } else {
        setProfiles({});
      }
    } catch (err) {
      setReports([]);
      const message = err instanceof Error ? err.message : 'Could not load reports';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const base: Record<TabValue, number> = {
      all: reports.length,
      open: 0,
      reviewing: 0,
      resolved: 0,
      dismissed: 0,
    };
    for (const report of reports) base[report.status] += 1;
    return base;
  }, [reports]);

  const visible = useMemo(
    () => (tab === 'all' ? reports : reports.filter((report) => report.status === tab)),
    [reports, tab],
  );

  const openEditor = (report: Report) => {
    setEditing(report);
    setEditStatus(report.status);
    setEditNote(report.resolution_note ?? '');
  };

  const saveReport = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const note = editNote.trim();
      await adminUpdateReport(editing.id, {
        status: editStatus,
        ...(note ? { resolution_note: note } : {}),
      });
      toast.success('Report updated');
      setEditing(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update the report');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl">
      <header className="mb-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="ed-meta">Super Admin · Moderation</p>
            <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight md:text-4xl">
              Reports
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              User-submitted reports about conduct. Reporters never see message content, and neither
              do you — decide from the details provided.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Refresh
          </Button>
        </div>
        <div className="sig-masthead-rule mt-4" />
      </header>

      {error ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3">
          <p className="min-w-0 text-sm text-destructive">{error}</p>
          <Button variant="outline" size="sm" onClick={() => void load()}>
            Try again
          </Button>
        </div>
      ) : null}

      <Tabs value={tab} onValueChange={(value) => setTab(value as TabValue)}>
        <TabsList className="mb-4 flex h-auto w-full flex-wrap justify-start gap-1 bg-muted p-1">
          {TABS.map((item) => (
            <TabsTrigger key={item.value} value={item.value} className="text-xs md:text-sm">
              {item.label}
              <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">
                {counts[item.value]}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>

        <div className="ed-card min-w-0 overflow-hidden">
          <div className="w-full max-w-full overflow-x-auto bg-card">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">
                    Created
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">
                    Reporter
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">
                    Reported user
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">
                    Category
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">
                    Details
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">
                    Status
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 text-right ed-meta font-medium">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading && reports.length === 0
                  ? Array.from({ length: 5 }).map((_, index) => (
                      <tr key={index} className="border-b border-border last:border-0">
                        <td className="whitespace-nowrap px-4 py-3">
                          <Skeleton className="h-3 w-28" />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Skeleton className="h-3 w-24" />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Skeleton className="h-3 w-24" />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Skeleton className="h-3 w-20" />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Skeleton className="h-3 w-48" />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Skeleton className="h-5 w-20" />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Skeleton className="ml-auto h-7 w-16" />
                        </td>
                      </tr>
                    ))
                  : visible.map((report) => (
                      <tr
                        key={report.id}
                        className="border-b border-border last:border-0 hover:bg-muted/40"
                      >
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                          {formatDateTime(report.created_at)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {personLabel(profiles[report.reporter_id], report.reporter_id)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {personLabel(
                            report.reported_user_id
                              ? profiles[report.reported_user_id]
                              : undefined,
                            report.reported_user_id,
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Badge variant="outline" className="capitalize">
                            {report.category.replace(/_/g, ' ')}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="block max-w-[18rem] truncate text-muted-foreground">
                              {report.details || '—'}
                            </span>
                            {report.details ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={() => setDetail(report)}
                              >
                                <FileText className="h-3.5 w-3.5" />
                                Read
                              </Button>
                            ) : null}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <StatusBadge status={report.status} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            onClick={() => openEditor(report)}
                          >
                            Review
                          </Button>
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>

          {!loading && visible.length === 0 ? (
            <div className="border-t border-border px-4 py-12 text-center">
              <Flag className="mx-auto h-6 w-6 text-muted-foreground" />
              <p className="mt-3 font-serif text-lg font-bold">Nothing to review</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {tab === 'all'
                  ? 'No reports have been submitted yet.'
                  : `There are no ${tab} reports right now.`}
              </p>
            </div>
          ) : null}
        </div>
      </Tabs>

      <Dialog open={detail !== null} onOpenChange={(open) => (!open ? setDetail(null) : null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto max-w-[calc(100%-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">Report details</DialogTitle>
            <DialogDescription>
              {detail ? `${detail.category.replace(/_/g, ' ')} · ${formatDateTime(detail.created_at)}` : ''}
            </DialogDescription>
          </DialogHeader>
          {detail ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="min-w-0">
                  <p className="ed-meta">Reporter</p>
                  <p className="mt-1 truncate">
                    {personLabel(profiles[detail.reporter_id], detail.reporter_id)}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="ed-meta">Reported user</p>
                  <p className="mt-1 truncate">
                    {personLabel(
                      detail.reported_user_id ? profiles[detail.reported_user_id] : undefined,
                      detail.reported_user_id,
                    )}
                  </p>
                </div>
              </div>
              <div>
                <p className="ed-meta">Details</p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed">
                  {detail.details || 'No details were provided.'}
                </p>
              </div>
              {detail.resolution_note ? (
                <div>
                  <p className="ed-meta">Resolution note</p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
                    {detail.resolution_note}
                  </p>
                </div>
              ) : null}
              <div className="flex items-center gap-2">
                <span className="ed-meta">Status</span>
                <StatusBadge status={detail.status} />
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetail(null)}>
              Close
            </Button>
            {detail ? (
              <Button
                onClick={() => {
                  const target = detail;
                  setDetail(null);
                  openEditor(target);
                }}
              >
                Review report
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editing !== null} onOpenChange={(open) => (!open ? setEditing(null) : null)}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">Update report</DialogTitle>
            <DialogDescription>
              Set the moderation outcome. The resolution note is visible to other administrators.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="ed-meta">Status</p>
              <Select
                value={editStatus}
                onValueChange={(value) => setEditStatus(value as ReportStatus)}
              >
                <SelectTrigger aria-label="Report status">
                  <SelectValue placeholder="Select a status" />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((status) => (
                    <SelectItem key={status} value={status} className="capitalize">
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <p className="ed-meta">Resolution note</p>
              <Textarea
                value={editNote}
                onChange={(event) => setEditNote(event.target.value)}
                placeholder="Explain the decision for the audit trail"
                rows={4}
                maxLength={1000}
              />
              <p className="text-xs text-muted-foreground">{editNote.length} / 1000</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void saveReport()} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
