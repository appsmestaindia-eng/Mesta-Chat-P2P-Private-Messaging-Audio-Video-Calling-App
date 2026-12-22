import { useCallback, useEffect, useMemo, useState } from 'react';
import { EyeOff, Loader2, RefreshCw, Search, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { toast } from 'sonner';
import { adminListSecurityLogs, fetchPublicProfiles } from '@/services/api';
import type { SecurityLog } from '@/types/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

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

function summarizeMetadata(metadata: SecurityLog['metadata']): string {
  if (metadata === null || metadata === undefined) return '—';
  if (typeof metadata === 'object') {
    if (Array.isArray(metadata)) return metadata.length ? JSON.stringify(metadata) : '—';
    const entries = Object.entries(metadata);
    if (!entries.length) return '—';
    return entries
      .map(([key, value]) => {
        const rendered =
          value !== null && typeof value === 'object' ? JSON.stringify(value) : String(value);
        return `${key}=${rendered}`;
      })
      .join(' · ');
  }
  return String(metadata);
}

function SeverityBadge({ severity }: { severity: string }) {
  const normalized = severity.toLowerCase();
  if (normalized === 'critical') return <Badge variant="destructive">Critical</Badge>;
  if (normalized === 'warning')
    return <Badge className="border-transparent bg-accent text-accent-foreground">Warning</Badge>;
  return <Badge variant="secondary">Info</Badge>;
}

export default function AdminSecurityPage() {
  const [logs, setLogs] = useState<SecurityLog[]>([]);
  const [profiles, setProfiles] = useState<Record<string, PersonRef>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [eventFilter, setEventFilter] = useState('all');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminListSecurityLogs(200);
      setLogs(data);
      const ids = Array.from(
        new Set(
          data
            .map((log) => log.user_id)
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
      setLogs([]);
      const message = err instanceof Error ? err.message : 'Could not load security logs';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const eventTypes = useMemo(
    () => Array.from(new Set(logs.map((log) => log.event_type))).sort(),
    [logs],
  );

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (eventFilter !== 'all' && log.event_type !== eventFilter) return false;
      if (!query) return true;
      const person = log.user_id ? profiles[log.user_id] : undefined;
      const haystack = [
        log.event_type,
        log.severity,
        log.ip_address ?? '',
        log.user_agent ?? '',
        person?.username ?? '',
        person?.display_name ?? '',
        log.user_id ?? '',
        summarizeMetadata(log.metadata),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [logs, eventFilter, search, profiles]);

  return (
    <div className="mx-auto w-full max-w-6xl">
      <header className="mb-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="ed-meta">Super Admin · Trust &amp; safety</p>
            <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight md:text-4xl">
              Security logs
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Authentication, verification and administrative events. Metadata only — never message
              content.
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

      <div className="mb-5 grid gap-4 md:grid-cols-2">
        <div className="ed-card min-w-0 p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-accent" />
            <p className="ed-meta">What we record</p>
          </div>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>Sign-in attempts, sign-outs and failed authentication.</li>
            <li>Email verification and password reset events.</li>
            <li>Administrative actions such as suspensions, role changes and email reveals.</li>
            <li>IP address, user agent and a small metadata payload for each event.</li>
          </ul>
        </div>
        <div className="ed-card min-w-0 p-5">
          <div className="flex items-center gap-2">
            <EyeOff className="h-4 w-4 text-accent" />
            <p className="ed-meta">What is never recorded</p>
          </div>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>Message content, attachments or call media.</li>
            <li>Encryption keys, device private keys or session secrets.</li>
            <li>Passwords or password hashes.</li>
            <li>Full email addresses — only masked forms appear in logs.</li>
          </ul>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 md:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search event, user, IP or metadata"
            className="pl-9 pr-9"
            aria-label="Search security logs"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
        <Select value={eventFilter} onValueChange={setEventFilter}>
          <SelectTrigger className="w-full md:w-64" aria-label="Filter by event type">
            <SelectValue placeholder="All event types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All event types</SelectItem>
            {eventTypes.map((type) => (
              <SelectItem key={type} value={type}>
                {type.replace(/_/g, ' ')}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          {loading ? 'Loading events…' : `${visible.length} of ${logs.length} events`}
        </p>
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
        <div className="w-full max-w-full overflow-x-auto bg-card">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">Time</th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">Event</th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">
                  Severity
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">User</th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">IP</th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">
                  User agent
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">
                  Metadata
                </th>
              </tr>
            </thead>
            <tbody>
              {loading && logs.length === 0
                ? Array.from({ length: 6 }).map((_, index) => (
                    <tr key={index} className="border-b border-border last:border-0">
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-3 w-28" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-3 w-32" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-5 w-16" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-3 w-24" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-3 w-24" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-3 w-40" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-3 w-40" />
                      </td>
                    </tr>
                  ))
                : visible.map((log) => {
                    const person = log.user_id ? profiles[log.user_id] : undefined;
                    const userLabel = person?.username
                      ? `@${person.username}`
                      : log.user_id
                        ? `${log.user_id.slice(0, 8)}…`
                        : 'Anonymous';
                    const metadata = summarizeMetadata(log.metadata);
                    return (
                      <tr
                        key={log.id}
                        className="border-b border-border last:border-0 hover:bg-muted/40"
                      >
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                          {formatDateTime(log.created_at)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">
                          {log.event_type}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <SeverityBadge severity={log.severity} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">{userLabel}</td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-muted-foreground">
                          {log.ip_address ?? '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className="block max-w-[16rem] truncate text-xs text-muted-foreground"
                            title={log.user_agent ?? undefined}
                          >
                            {log.user_agent ?? '—'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className="block max-w-[20rem] truncate font-mono text-xs text-muted-foreground"
                            title={metadata}
                          >
                            {metadata}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>

        {!loading && visible.length === 0 ? (
          <div className="border-t border-border px-4 py-12 text-center">
            <ShieldAlert className="mx-auto h-6 w-6 text-muted-foreground" />
            <p className="mt-3 font-serif text-lg font-bold">No matching events</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {logs.length === 0
                ? 'No security events have been recorded yet.'
                : 'Adjust the event filter or clear the search to see more.'}
            </p>
            {logs.length > 0 ? (
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setSearch('');
                  setEventFilter('all');
                }}
              >
                Reset filters
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
