import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Laptop, LogOut, ShieldAlert, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
import { useAuth } from '@/contexts/AuthContext';
import { fetchSessions, revokeSession } from '@/services/privacy';
import type { SessionRow } from '@/types/privacy.types';
import { toast } from 'sonner';

function describeAgent(agent: string): { label: string; mobile: boolean } {
  const ua = agent || '';
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Chrome\//.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : 'Browser';
  const os = /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad|iPod/i.test(ua)
      ? 'iOS'
      : /Windows/i.test(ua)
        ? 'Windows'
        : /Mac OS X/i.test(ua)
          ? 'macOS'
          : /Linux/i.test(ua)
            ? 'Linux'
            : 'Unknown OS';
  return { label: `${browser} on ${os}`, mobile };
}

function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return 'Unknown';
  const diff = Date.now() - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Active now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString();
}

export default function ActiveSessionsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [revokingAll, setRevokingAll] = useState(false);
  const [target, setTarget] = useState<SessionRow | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);

  const currentAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent;

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const rows = await fetchSessions(user.id);
      setSessions(rows);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Sessions could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const active = useMemo(() => sessions.filter((s) => !s.revoked_at), [sessions]);
  const revoked = useMemo(() => sessions.filter((s) => s.revoked_at), [sessions]);

  const isCurrent = useCallback(
    (row: SessionRow) => row.user_agent === currentAgent && !row.revoked_at,
    [currentAgent],
  );

  const others = useMemo(() => active.filter((row) => !isCurrent(row)), [active, isCurrent]);

  const handleRevoke = async () => {
    if (!target || !user) return;
    setBusyId(target.id);
    try {
      await revokeSession(target.id);
      toast.success('Session revoked. That device will be signed out on its next check-in.');
      setTarget(null);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The session could not be revoked.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeAll = async () => {
    if (!user) return;
    setRevokingAll(true);
    try {
      for (const row of others) {
        await revokeSession(row.id);
      }
      toast.success(`${others.length} session${others.length === 1 ? '' : 's'} revoked.`);
      setConfirmAll(false);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Sessions could not be revoked.');
    } finally {
      setRevokingAll(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4 md:p-6">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => navigate('/app/settings')} aria-label="Back to security">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="text-balance text-xl font-semibold md:text-2xl">Active sessions</h1>
          <p className="text-pretty text-sm text-muted-foreground">
            Every device signed in to your account. Revoke anything you do not recognise.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="h-4 w-4 text-primary" />
            Signed-in devices
          </CardTitle>
          <CardDescription className="text-pretty">
            {loading
              ? 'Loading your sessions…'
              : `${active.length} active session${active.length === 1 ? '' : 's'} on this account.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <div className="space-y-2">
              <div className="h-16 w-full animate-pulse rounded-lg bg-muted" />
              <div className="h-16 w-full animate-pulse rounded-lg bg-muted" />
            </div>
          ) : active.length === 0 ? (
            <p className="text-pretty text-sm text-muted-foreground">
              No sessions recorded yet. This device registers itself the next time the app loads.
            </p>
          ) : (
            active.map((row) => {
              const meta = describeAgent(row.user_agent);
              const current = isCurrent(row);
              const Icon = meta.mobile ? Smartphone : Laptop;
              return (
                <div
                  key={row.id}
                  className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 md:flex-row md:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted">
                      <Icon className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium">{row.device_label || meta.label}</p>
                        {current && <Badge variant="secondary">This device</Badge>}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {meta.label} · {relativeTime(row.last_active_at)}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    disabled={busyId === row.id}
                    onClick={() => setTarget(row)}
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    {busyId === row.id ? 'Revoking…' : 'Revoke'}
                  </Button>
                </div>
              );
            })
          )}

          {others.length > 0 && (
            <Button variant="destructive" className="w-full" onClick={() => setConfirmAll(true)}>
              Revoke all other sessions ({others.length})
            </Button>
          )}
        </CardContent>
      </Card>

      {revoked.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Revoked sessions</CardTitle>
            <CardDescription className="text-pretty">
              These devices can no longer use this account.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {revoked.slice(0, 10).map((row) => {
              const meta = describeAgent(row.user_agent);
              return (
                <div key={row.id} className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-muted-foreground">{row.device_label || meta.label}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      Revoked {row.revoked_at ? relativeTime(row.revoked_at) : ''}
                    </p>
                  </div>
                  <Badge variant="outline">Revoked</Badge>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      <p className="text-pretty text-xs text-muted-foreground">
        Revocation is recorded immediately and the device is signed out the next time it checks in. It does not
        retroactively erase messages already delivered to that device.
      </p>

      <AlertDialog open={Boolean(target)} onOpenChange={(open) => !open && setTarget(null)}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke this session?</AlertDialogTitle>
            <AlertDialogDescription className="text-pretty">
              {target ? describeAgent(target.user_agent).label : 'This device'} will be signed out and will need
              your password to sign in again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(busyId)}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void handleRevoke();
              }}
              disabled={Boolean(busyId)}
            >
              {busyId ? 'Revoking…' : 'Revoke session'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmAll} onOpenChange={setConfirmAll}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke all other sessions?</AlertDialogTitle>
            <AlertDialogDescription className="text-pretty">
              {others.length} other device{others.length === 1 ? '' : 's'} will be signed out. This device stays
              signed in.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revokingAll}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void handleRevokeAll();
              }}
              disabled={revokingAll}
            >
              {revokingAll ? 'Revoking…' : 'Revoke all'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
