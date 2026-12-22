import { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  MoreHorizontal,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldMinus,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { adminListUsers, adminRevealEmail, adminSetRole, adminSetStatus } from '@/services/api';
import type { AdminUserRow } from '@/types/types';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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

const PAGE_SIZE = 25;

type PendingAction = { user: AdminUserRow; kind: 'status' | 'role' };

function initials(name: string, username: string): string {
  const source = name.trim() || username.trim();
  if (!source) return '?';
  const parts = source.split(/\s+/).slice(0, 2);
  return parts.map((part) => part.charAt(0).toUpperCase()).join('');
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function AdminUsersPage() {
  const { profile } = useAuth();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(search.trim());
      setPage(0);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminListUsers(debounced, PAGE_SIZE, page * PAGE_SIZE);
      setRows(data);
    } catch (err) {
      setRows([]);
      const message = err instanceof Error ? err.message : 'Could not load accounts';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [debounced, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleReveal = async (userId: string) => {
    setRevealingId(userId);
    try {
      const email = await adminRevealEmail(userId);
      if (!email) {
        toast.error('No email address is stored for this account');
        return;
      }
      setRevealed((prev) => ({ ...prev, [userId]: email }));
      toast.success('Email revealed — this access was written to the audit history');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not reveal the email address');
    } finally {
      setRevealingId(null);
    }
  };

  const confirmPending = async () => {
    if (!pending) return;
    const { user, kind } = pending;
    if (profile?.id === user.id) {
      toast.error('You cannot change your own account');
      setPending(null);
      return;
    }
    setApplying(true);
    try {
      if (kind === 'status') {
        const next = user.status === 'active' ? 'suspended' : 'active';
        await adminSetStatus(user.id, next);
        toast.success(
          next === 'suspended' ? `@${user.username} suspended` : `@${user.username} reactivated`,
        );
      } else {
        const next = user.role === 'admin' ? 'user' : 'admin';
        await adminSetRole(user.id, next);
        toast.success(
          next === 'admin'
            ? `@${user.username} is now an administrator`
            : `Administrator access removed from @${user.username}`,
        );
      }
      setPending(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The change could not be applied');
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl">
      <header className="mb-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="ed-meta">Super Admin · Directory</p>
            <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight md:text-4xl">Users</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Search accounts, review verification state and manage access. Email addresses stay
              masked until you reveal one — every reveal is audited.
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

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 md:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, username or email"
            className="pl-9 pr-9"
            aria-label="Search accounts"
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
        <p className="text-xs text-muted-foreground">
          {loading ? 'Loading accounts…' : `${rows.length} account${rows.length === 1 ? '' : 's'} on this page`}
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
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">User</th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">Email</th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">
                  Verification
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">Role</th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">Status</th>
                <th className="whitespace-nowrap px-4 py-3 text-right ed-meta font-medium">
                  Messages
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-left ed-meta font-medium">Joined</th>
                <th className="whitespace-nowrap px-4 py-3 text-right ed-meta font-medium">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {loading && rows.length === 0
                ? Array.from({ length: 6 }).map((_, index) => (
                    <tr key={index} className="border-b border-border last:border-0">
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Skeleton className="h-9 w-9 rounded-full" />
                          <div className="space-y-1.5">
                            <Skeleton className="h-3 w-28" />
                            <Skeleton className="h-3 w-20" />
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-3 w-32" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-5 w-20" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-5 w-14" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-5 w-16" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="ml-auto h-3 w-10" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="h-3 w-20" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Skeleton className="ml-auto h-7 w-7" />
                      </td>
                    </tr>
                  ))
                : rows.map((row) => {
                    const isSelf = profile?.id === row.id;
                    const email = revealed[row.id];
                    return (
                      <tr
                        key={row.id}
                        className="border-b border-border last:border-0 hover:bg-muted/40"
                      >
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="flex items-center gap-3">
                            <Avatar className="h-9 w-9">
                              {row.avatar_url ? (
                                <AvatarImage src={row.avatar_url} alt={row.display_name} />
                              ) : null}
                              <AvatarFallback className="bg-secondary text-xs font-medium text-secondary-foreground">
                                {initials(row.display_name, row.username)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate font-medium">
                                {row.display_name || row.username}
                                {isSelf ? (
                                  <span className="ml-2 text-xs text-muted-foreground">(you)</span>
                                ) : null}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                @{row.username}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {email ? (
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs">{email}</span>
                              <Badge variant="outline" className="text-[10px] uppercase tracking-wide">
                                audited
                              </Badge>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs text-muted-foreground">
                                {row.email_masked ?? '—'}
                              </span>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={() => void handleReveal(row.id)}
                                disabled={revealingId === row.id}
                              >
                                {revealingId === row.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Eye className="h-3.5 w-3.5" />
                                )}
                                Reveal
                              </Button>
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {row.email_verified ? (
                            <Badge variant="secondary">Verified</Badge>
                          ) : (
                            <Badge variant="outline" className="text-muted-foreground">
                              Unverified
                            </Badge>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {row.role === 'admin' ? (
                            <Badge>Admin</Badge>
                          ) : (
                            <Badge variant="outline" className="text-muted-foreground">
                              User
                            </Badge>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {row.status === 'active' ? (
                            <Badge variant="secondary">Active</Badge>
                          ) : (
                            <Badge variant="destructive">Suspended</Badge>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs">
                          {row.message_count.toLocaleString('en-US')}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                          {formatDate(row.created_at)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                aria-label={`Actions for @${row.username}`}
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-56">
                              <DropdownMenuLabel className="truncate">
                                @{row.username}
                              </DropdownMenuLabel>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                disabled={isSelf}
                                onSelect={() => setPending({ user: row, kind: 'status' })}
                              >
                                {row.status === 'active' ? (
                                  <UserX className="mr-2 h-4 w-4" />
                                ) : (
                                  <UserCheck className="mr-2 h-4 w-4" />
                                )}
                                {row.status === 'active' ? 'Suspend account' : 'Reactivate account'}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={isSelf}
                                onSelect={() => setPending({ user: row, kind: 'role' })}
                              >
                                {row.role === 'admin' ? (
                                  <ShieldMinus className="mr-2 h-4 w-4" />
                                ) : (
                                  <ShieldCheck className="mr-2 h-4 w-4" />
                                )}
                                {row.role === 'admin' ? 'Remove admin' : 'Make admin'}
                              </DropdownMenuItem>
                              {isSelf ? (
                                <>
                                  <DropdownMenuSeparator />
                                  <p className="px-2 py-1.5 text-xs text-muted-foreground">
                                    You cannot change your own account.
                                  </p>
                                </>
                              ) : null}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>

        {!loading && rows.length === 0 ? (
          <div className="border-t border-border px-4 py-12 text-center">
            <p className="font-serif text-lg font-bold">No accounts found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {debounced
                ? `Nothing matches “${debounced}”. Try a different name, username or email.`
                : 'There are no accounts to display yet.'}
            </p>
            {debounced ? (
              <Button variant="outline" size="sm" className="mt-4" onClick={() => setSearch('')}>
                Clear search
              </Button>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
          <p className="text-xs text-muted-foreground">
            Page {page + 1} · {PAGE_SIZE} accounts per page
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((current) => Math.max(0, current - 1))}
              disabled={page === 0 || loading}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((current) => current + 1)}
              disabled={rows.length < PAGE_SIZE || loading}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <AlertDialog open={pending !== null} onOpenChange={(open) => (!open ? setPending(null) : null)}>
        {pending ? (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {pending.kind === 'status'
                  ? pending.user.status === 'active'
                    ? 'Suspend this account?'
                    : 'Reactivate this account?'
                  : pending.user.role === 'user'
                    ? 'Grant administrator access?'
                    : 'Remove administrator access?'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {pending.kind === 'status'
                  ? pending.user.status === 'active'
                    ? `@${pending.user.username} will be signed out and blocked from messaging until reactivated.`
                    : `@${pending.user.username} will regain full access to MestaChat.`
                  : pending.user.role === 'user'
                    ? `@${pending.user.username} will be able to review reports, read security logs and change platform settings.`
                    : `@${pending.user.username} will lose access to the admin panel immediately.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={applying}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                disabled={applying}
                onClick={(event) => {
                  event.preventDefault();
                  void confirmPending();
                }}
              >
                {applying ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Confirm
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>
    </div>
  );
}
