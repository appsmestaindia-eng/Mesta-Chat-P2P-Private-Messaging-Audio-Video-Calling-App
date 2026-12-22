import { useCallback, useEffect, useState, type ComponentType } from 'react';
import {
  Activity,
  Archive,
  BadgeCheck,
  Ban,
  Cable,
  Database,
  Flag,
  GitBranch,
  HardDrive,
  Loader2,
  Lock,
  Mail,
  MailCheck,
  MessageSquare,
  MessagesSquare,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  Table2,
  Timer,
  Trash2,
  UserPlus,
  Users,
  UsersRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { adminHealth, adminPurgeExpired, adminStats } from '@/services/api';
import type { AdminStats, DatabaseHealth } from '@/types/types';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';

type IconType = ComponentType<{ className?: string }>;

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatDateTime(value: string | null): string {
  if (!value) return '—';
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

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: IconType;
  label: string;
  value: number;
  hint?: string;
}) {
  return (
    <div className="ed-card min-w-0 p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="ed-meta leading-tight">{label}</p>
        <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
      </div>
      <p className="mt-3 font-serif text-3xl font-bold leading-none tracking-tight">
        {value.toLocaleString('en-US')}
      </p>
      {hint ? <p className="mt-2 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function HealthRow({ icon: Icon, label, value }: { icon: IconType; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border py-2.5 last:border-0">
      <span className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{label}</span>
      </span>
      <span className="shrink-0 font-mono text-sm text-foreground">{value}</span>
    </div>
  );
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [health, setHealth] = useState<DatabaseHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [purgeOpen, setPurgeOpen] = useState(false);
  const [purging, setPurging] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [statsResult, healthResult] = await Promise.allSettled([adminStats(), adminHealth()]);
    const failures: string[] = [];

    if (statsResult.status === 'fulfilled') {
      setStats(statsResult.value);
    } else {
      failures.push(
        statsResult.reason instanceof Error ? statsResult.reason.message : 'Platform metrics failed',
      );
    }

    if (healthResult.status === 'fulfilled') {
      setHealth(healthResult.value);
    } else {
      failures.push(
        healthResult.reason instanceof Error ? healthResult.reason.message : 'Database health failed',
      );
    }

    if (failures.length) {
      const message = failures.join(' · ');
      setError(message);
      toast.error(message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handlePurge = async () => {
    setPurging(true);
    try {
      await adminPurgeExpired();
      toast.success('Expired messages purged');
      setPurgeOpen(false);
      try {
        const next = await adminHealth();
        setHealth(next);
      } catch {
        toast.error('Purge completed, but the health snapshot could not be refreshed');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Purge failed');
    } finally {
      setPurging(false);
    }
  };

  const cards: { label: string; value: number; icon: IconType; hint?: string }[] = stats
    ? [
        { label: 'Total users', value: stats.total_users, icon: Users },
        { label: 'Verified', value: stats.verified_users, icon: BadgeCheck },
        { label: 'Unverified', value: stats.unverified_users, icon: Mail },
        { label: 'Suspended', value: stats.suspended_users, icon: Ban },
        { label: 'Admins', value: stats.admins, icon: ShieldCheck },
        { label: 'New in 7 days', value: stats.new_users_7d, icon: UserPlus },
        { label: 'Conversations', value: stats.conversations, icon: MessagesSquare },
        { label: 'Group chats', value: stats.group_conversations, icon: UsersRound },
        { label: 'Messages', value: stats.messages, icon: MessageSquare },
        { label: 'Messages 24h', value: stats.messages_24h, icon: Activity },
        { label: 'Active movements', value: stats.stories_active, icon: Sparkles },
        { label: 'Calls', value: stats.calls_total, icon: PhoneCall },
        { label: 'Open reports', value: stats.open_reports, icon: Flag },
        { label: 'Security events 24h', value: stats.security_events_24h, icon: ShieldAlert },
      ]
    : [];

  return (
    <div className="mx-auto w-full max-w-6xl">
      <header className="mb-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="ed-meta">Super Admin · Overview</p>
            <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight md:text-4xl">
              Platform overview
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Aggregate health and activity for MestaChat. Counts are metadata only — no message
              content is ever exposed here.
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
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3">
          <p className="min-w-0 text-sm text-destructive">{error}</p>
          <Button variant="outline" size="sm" onClick={() => void load()}>
            Try again
          </Button>
        </div>
      ) : null}

      <section aria-label="Platform metrics">
        {loading && !stats ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="ed-card min-w-0 p-4">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="mt-4 h-8 w-16" />
              </div>
            ))}
          </div>
        ) : stats ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {cards.map((card) => (
              <StatCard
                key={card.label}
                icon={card.icon}
                label={card.label}
                value={card.value}
                hint={card.hint}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-md border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
            Platform metrics are unavailable right now.
          </div>
        )}
      </section>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <section className="min-w-0 md:col-span-2" aria-label="Database health">
          <div className="ed-card min-w-0 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="ed-meta">Infrastructure</p>
                <h2 className="mt-1 font-serif text-xl font-bold tracking-tight">Database health</h2>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPurgeOpen(true)}
                disabled={purging || loading}
              >
                {purging ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                Purge expired messages
              </Button>
            </div>

            <div className="mt-4">
              {loading && !health ? (
                <div className="space-y-3">
                  {Array.from({ length: 6 }).map((_, index) => (
                    <Skeleton key={index} className="h-6 w-full" />
                  ))}
                </div>
              ) : health ? (
                <>
                  <HealthRow
                    icon={HardDrive}
                    label="Database size"
                    value={formatBytes(health.db_size_bytes)}
                  />
                  <HealthRow
                    icon={Table2}
                    label="Public tables"
                    value={String(health.public_tables)}
                  />
                  <HealthRow
                    icon={Lock}
                    label="RLS enabled"
                    value={`${health.rls_enabled_tables} / ${health.public_tables}`}
                  />
                  <HealthRow
                    icon={Cable}
                    label="Active connections"
                    value={String(health.active_connections)}
                  />
                  <HealthRow
                    icon={Archive}
                    label="Storage objects"
                    value={String(health.storage_objects)}
                  />
                  <HealthRow
                    icon={Timer}
                    label="Expired messages awaiting purge"
                    value={String(health.expired_messages)}
                  />
                  <HealthRow
                    icon={GitBranch}
                    label="Latest migration"
                    value={health.latest_migration ?? '—'}
                  />
                  <HealthRow
                    icon={Database}
                    label="Oldest stored message"
                    value={formatDateTime(health.oldest_message_at)}
                  />
                </>
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Health snapshot unavailable.
                </p>
              )}
            </div>

            <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
              Row-level security is enforced on every public table. Expired messages are removed by
              the scheduled purge; the button above runs it on demand.
            </p>
          </div>
        </section>

        <section className="min-w-0" aria-label="Privacy notice">
          <div className="ed-card min-w-0 border-l-2 border-l-accent p-5">
            <div className="flex items-center gap-2">
              <ShieldOff className="h-4 w-4 text-accent" />
              <p className="ed-meta">Privacy by design</p>
            </div>
            <h2 className="mt-2 font-serif text-xl font-bold tracking-tight">
              What administrators cannot see
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              MestaChat is end-to-end encrypted. Administrative access stops at metadata.
            </p>
            <ul className="mt-4 space-y-3 text-sm">
              <li className="flex gap-2">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>Message content — never readable, not even by a super admin.</span>
              </li>
              <li className="flex gap-2">
                <ShieldOff className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>Encryption keys and device private keys — never exposed.</span>
              </li>
              <li className="flex gap-2">
                <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>
                  Passwords — stored only as salted hashes. Email addresses stay masked until an
                  audited reveal.
                </span>
              </li>
            </ul>
            <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
              Every reveal, suspension and role change is written to the audit history.
            </p>
          </div>
        </section>
      </div>

      <AlertDialog open={purgeOpen} onOpenChange={setPurgeOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Purge expired messages?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes messages whose disappearing timer has elapsed
              {health ? ` (${health.expired_messages.toLocaleString('en-US')} currently pending)` : ''}
              . The action is recorded in the audit history and cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={purging}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={cn('bg-destructive text-destructive-foreground hover:bg-destructive/90')}
              disabled={purging}
              onClick={(event) => {
                event.preventDefault();
                void handlePurge();
              }}
            >
              {purging ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Purge now
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
