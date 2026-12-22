import { useCallback, useEffect, useState } from 'react';
import { Loader2, Lock, RefreshCw, ScrollText } from 'lucide-react';
import { toast } from 'sonner';
import { adminListAuditLogs, fetchPublicProfiles } from '@/services/api';
import type { AdminAuditLog } from '@/types/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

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

function renderValue(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'object') {
    const json = JSON.stringify(value);
    return json.length > 48 ? `${json.slice(0, 48)}…` : json;
  }
  const text = String(value);
  return text.length > 48 ? `${text.slice(0, 48)}…` : text;
}

function DetailChips({ details }: { details: AdminAuditLog['details'] }) {
  if (details === null || details === undefined) {
    return <span className="text-muted-foreground">—</span>;
  }
  if (typeof details !== 'object' || Array.isArray(details)) {
    return (
      <code className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px]">
        {renderValue(details)}
      </code>
    );
  }
  const entries = Object.entries(details);
  if (!entries.length) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="flex max-w-[26rem] flex-wrap gap-1">
      {entries.map(([key, value]) => (
        <span
          key={key}
          className="inline-flex items-center gap-1 rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px]"
        >
          <span className="text-muted-foreground">{key}</span>
          <span className="text-foreground">{renderValue(value)}</span>
        </span>
      ))}
    </div>
  );
}

export default function AdminAuditPage() {
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [profiles, setProfiles] = useState<Record<string, PersonRef>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminListAuditLogs(200);
      setLogs(data);
      const ids = Array.from(
        new Set(
          data
            .map((log) => log.admin_id)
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
      const message = err instanceof Error ? err.message : 'Could not load the audit history';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="mx-auto w-full max-w-6xl">
      <header className="mb-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="ed-meta">Super Admin · Accountability</p>
            <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight md:text-4xl">
              Audit history
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              A permanent record of every administrative action taken on MestaChat.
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

      <div className="ed-card mb-5 min-w-0 border-l-2 border-l-accent p-5">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-accent" />
          <p className="ed-meta">Immutable by design</p>
        </div>
        <h2 className="mt-2 font-serif text-xl font-bold tracking-tight">
          Every action is recorded — including email reveals
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Suspensions, role changes, report resolutions, setting updates, purges and email reveals
          are all written here with the acting administrator, the target and a metadata payload.
          Entries cannot be edited or deleted by anyone, including super admins.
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
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">
                  Timestamp
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">Admin</th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">
                  Action
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">
                  Target type
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">
                  Target ID
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">
                  Details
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
                        <Skeleton className="h-3 w-24" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-3 w-32" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-3 w-20" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-3 w-24" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-3 w-48" />
                      </td>
                    </tr>
                  ))
                : logs.map((log) => {
                    const admin = log.admin_id ? profiles[log.admin_id] : undefined;
                    const adminLabel = admin?.username
                      ? `@${admin.username}`
                      : log.admin_id
                        ? `${log.admin_id.slice(0, 8)}…`
                        : 'System';
                    return (
                      <tr
                        key={log.id}
                        className="border-b border-border last:border-0 hover:bg-muted/40"
                      >
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                          {formatDateTime(log.created_at)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">{adminLabel}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Badge variant="outline" className="font-mono text-[11px]">
                            {log.action}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                          {log.target_type ?? '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-muted-foreground">
                          {log.target_id ? `${log.target_id.slice(0, 8)}…` : '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <DetailChips details={log.details} />
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>

        {!loading && logs.length === 0 ? (
          <div className="border-t border-border px-4 py-12 text-center">
            <ScrollText className="mx-auto h-6 w-6 text-muted-foreground" />
            <p className="mt-3 font-serif text-lg font-bold">No administrative actions yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              The first suspension, role change or email reveal will appear here.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
