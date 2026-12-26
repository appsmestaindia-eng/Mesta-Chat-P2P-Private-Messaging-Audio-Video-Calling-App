import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckSquare,
  Search,
  Star,
  Trash2,
  Loader2,
  Phone,
  PhoneCall,
  ShieldCheck,
  Users,
  Video,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { callsShown } from '@/lib/androidApp';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useCall } from '@/contexts/CallContext';
import { clearAllCalls, deleteCalls, fetchCallHistory, fetchConversationSummaries } from '@/services/api';
import { getStarredCalls, toggleStarredCall } from '@/services/callStars';
import {
  CALL_RETENTION_OPTIONS,
  applyCallRetention,
  getCallRetentionDays,
  setCallRetentionDays,
} from '@/services/callRetention';
import { avatarUrl } from '@/services/storage';
import { cn } from '@/lib/utils';
import type { Call, CallStatus, CallType, ConversationSummary } from '@/types/types';

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const time = date.getTime();
  if (time >= startOfToday) {
    return `Today, ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  if (time >= startOfToday - 24 * 60 * 60 * 1000) {
    return `Yesterday, ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDuration(call: Call): string | null {
  if (!call.ended_at) return null;
  const seconds = Math.max(
    0,
    Math.round((new Date(call.ended_at).getTime() - new Date(call.started_at).getTime()) / 1000),
  );
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}m ${rest.toString().padStart(2, '0')}s`;
}

const STATUS_LABEL: Record<CallStatus, string> = {
  ringing: 'Ringing',
  active: 'Active',
  ended: 'Ended',
  missed: 'Missed',
  declined: 'Declined',
};

function StatusBadge({ status }: { status: CallStatus }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em]',
        status === 'active' && 'bg-primary text-primary-foreground',
        status === 'ringing' && 'bg-secondary text-secondary-foreground',
        status === 'ended' && 'border border-border text-muted-foreground',
        status === 'missed' && 'bg-destructive text-destructive-foreground',
        status === 'declined' && 'border border-destructive/40 text-destructive',
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export default function CallsPage() {
  const { user } = useAuth();
  const { startCall, phase } = useCall();

  const [calls, setCalls] = useState<Call[]>([]);
  const [summaries, setSummaries] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialing, setDialing] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'incoming' | 'outgoing' | 'missed' | 'audio' | 'video'>(
    'all',
  );
  const [selected, setSelected] = useState<string[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [retention, setRetention] = useState<number>(() => getCallRetentionDays());
  const [starred, setStarred] = useState<string[]>(() => getStarredCalls());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      await applyCallRetention().catch(() => 0);
      const [history, conversations] = await Promise.all([
        fetchCallHistory(),
        fetchConversationSummaries(),
      ]);
      setCalls(history);
      setSummaries(conversations);
      setError(null);
      if (document.visibilityState === 'visible') callsShown();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Call history could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // A call that rang, was missed or ended while the app was in the background
  // must be reflected when the user comes back, without a manual refresh.
  useEffect(() => {
    const resync = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', resync);
    window.addEventListener('focus', resync);
    return () => {
      document.removeEventListener('visibilitychange', resync);
      window.removeEventListener('focus', resync);
    };
  }, [load]);

  const summaryById = useMemo(() => {
    const map = new Map<string, ConversationSummary>();
    summaries.forEach((summary) => map.set(summary.id, summary));
    return map;
  }, [summaries]);

  const directConversations = useMemo(
    () => summaries.filter((summary) => summary.type === 'direct'),
    [summaries],
  );

  const conversationName = (conversationId: string): string => {
    const summary = summaryById.get(conversationId);
    if (!summary) return 'Conversation';
    if (summary.type === 'group') return summary.title || 'Group call';
    return summary.peer_display_name || summary.peer_username || 'Direct call';
  };

  const conversationAvatar = (conversationId: string): string | null => {
    const summary = summaryById.get(conversationId);
    if (!summary) return null;
    return summary.type === 'group' ? summary.avatar_url : summary.peer_avatar_url;
  };

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return calls.filter((call) => {
      const outgoing = call.initiator_id === user?.id;
      if (filter === 'incoming' && outgoing) return false;
      if (filter === 'outgoing' && !outgoing) return false;
      if (filter === 'missed' && call.status !== 'missed') return false;
      if (filter === 'audio' && call.call_type !== 'audio') return false;
      if (filter === 'video' && call.call_type !== 'video') return false;
      if (!needle) return true;
      return conversationName(call.conversation_id).toLowerCase().includes(needle);
    }).sort((a, b) => {
      const aStar = starred.includes(a.id) ? 1 : 0;
      const bStar = starred.includes(b.id) ? 1 : 0;
      if (aStar !== bStar) return bStar - aStar;
      return new Date(b.started_at).getTime() - new Date(a.started_at).getTime();
    });
  }, [calls, filter, query, user?.id, summaryById, starred]);

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const removeSelected = async () => {
    setDeleting(true);
    try {
      await deleteCalls(selected);
      setCalls((prev) => prev.filter((call) => !selected.includes(call.id)));
      setSelected([]);
      toast.success('Call history deleted');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete the calls');
    } finally {
      setDeleting(false);
    }
  };

  const removeAll = async () => {
    setDeleting(true);
    try {
      await clearAllCalls();
      setCalls([]);
      setSelected([]);
      setConfirmClear(false);
      toast.success('Call history cleared');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not clear the call history');
    } finally {
      setDeleting(false);
    }
  };

  const busy = phase !== 'idle';

  const dial = async (conversationId: string, type: CallType) => {
    if (busy) {
      toast.error('A call is already in progress.');
      return;
    }
    setDialing(`${conversationId}:${type}`);
    try {
      await startCall(conversationId, type);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The call could not be started.');
    } finally {
      setDialing(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="border-b border-border px-4 pb-5 pt-6 md:px-6">
        <p className="ed-meta">Voice &amp; video</p>
        <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight md:text-4xl">Calls</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Conversations carried directly between devices. Nothing is recorded, and no call is stored
          on a media server.
        </p>
        <div className="sig-masthead-rule mt-4" />
      </div>

      <div className="px-4 pt-5 md:px-6">
        <Tabs defaultValue="history">
          <TabsList className="grid h-12 w-full grid-cols-2">
            <TabsTrigger value="history" className="h-10">
              History
            </TabsTrigger>
            <TabsTrigger value="start" className="h-10">
              Start a call
            </TabsTrigger>
          </TabsList>

          <TabsContent value="history" className="mt-4 focus-visible:outline-none">
            {loading && (
              <ul>
                {Array.from({ length: 4 }).map((_, index) => (
                  <li
                    key={index}
                    className="flex items-center gap-3 border-b border-border py-4"
                  >
                    <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <Skeleton className="h-3.5 w-1/3" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {!loading && error && (
              <div className="py-12 text-center">
                <p className="font-serif text-xl font-bold">Call history unavailable</p>
                <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{error}</p>
                <Button type="button" variant="outline" className="mt-4 h-12" onClick={() => void load()}>
                  Try again
                </Button>
              </div>
            )}

            {!loading && !error && calls.length === 0 && (
              <div className="py-14 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-border bg-card">
                  <PhoneCall className="h-6 w-6 text-muted-foreground" />
                </div>
                <p className="mt-4 font-serif text-xl font-bold">No calls yet</p>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                  Your call log stays empty until you place or receive a call. Open “Start a call” to
                  reach someone you already write to.
                </p>
              </div>
            )}

            {!loading && !error && calls.length > 0 && (
              <div className="mb-3 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="relative min-w-0 flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="Search call history"
                      className="h-11 pl-9"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 shrink-0 gap-2"
                    onClick={() => setConfirmClear(true)}
                  >
                    <Trash2 className="h-4 w-4" />
                    <span className="hidden md:inline">Clear all</span>
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="shrink-0 text-xs text-muted-foreground">Auto-clear</span>
                  <Select
                    value={String(retention)}
                    onValueChange={(value) => {
                      const days = Number.parseInt(value, 10);
                      setRetention(days);
                      setCallRetentionDays(days);
                      void applyCallRetention()
                        .then((removed) => {
                          if (removed > 0) {
                            toast.success(
                              `${removed} old ${removed === 1 ? 'call' : 'calls'} cleared`,
                            );
                            void load();
                          } else {
                            toast.success('Auto-clear updated');
                          }
                        })
                        .catch((err: unknown) =>
                          toast.error(
                            err instanceof Error ? err.message : 'Could not apply auto-clear',
                          ),
                        );
                    }}
                  >
                    <SelectTrigger className="h-9 w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CALL_RETENTION_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={String(option.value)}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {(
                    [
                      ['all', 'All'],
                      ['incoming', 'Incoming'],
                      ['outgoing', 'Outgoing'],
                      ['missed', 'Missed'],
                      ['audio', 'Audio'],
                      ['video', 'Video'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setFilter(value)}
                      className={cn(
                        'shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs transition-colors',
                        filter === value
                          ? 'border-primary bg-primary/10 font-medium text-primary'
                          : 'border-border text-muted-foreground hover:bg-muted',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {selected.length > 0 && (
                  <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 p-2">
                    <span className="min-w-0 flex-1 truncate text-sm">
                      {selected.length} selected
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-9 shrink-0"
                      onClick={() => setSelected([])}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      className="h-9 shrink-0 gap-1.5"
                      disabled={deleting}
                      onClick={() => void removeSelected()}
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </Button>
                  </div>
                )}
              </div>
            )}

            {!loading && !error && calls.length > 0 && visible.length === 0 && (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No calls match this search or filter.
              </p>
            )}

            {!loading && !error && visible.length > 0 && (
              <ul>
                {visible.map((call) => {
                  const outgoing = call.initiator_id === user?.id;
                  const name = conversationName(call.conversation_id);
                  const duration = formatDuration(call);
                  const key = `${call.id}:${call.call_type}`;
                  return (
                    <li
                      key={call.id}
                      className="flex items-center gap-3 border-b border-border py-4"
                    >
                      <button
                        type="button"
                        onClick={() => toggle(call.id)}
                        aria-label={selected.includes(call.id) ? 'Deselect call' : 'Select call'}
                        className={cn(
                          'flex h-6 w-6 shrink-0 items-center justify-center rounded border transition-colors',
                          selected.includes(call.id)
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border text-transparent hover:border-primary',
                        )}
                      >
                        <CheckSquare className="h-3.5 w-3.5" />
                      </button>
                      <Avatar className="h-11 w-11 shrink-0 border border-border">
                        <AvatarImage
                          src={avatarUrl(conversationAvatar(call.conversation_id), 88) ?? undefined}
                          alt=""
                        />
                        <AvatarFallback className="bg-secondary text-secondary-foreground">
                          {initials(name)}
                        </AvatarFallback>
                      </Avatar>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {outgoing ? (
                            <ArrowUpRight
                              className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                              aria-label="Outgoing"
                            />
                          ) : (
                            <ArrowDownLeft
                              className="h-3.5 w-3.5 shrink-0 text-accent"
                              aria-label="Incoming"
                            />
                          )}
                          <span className="truncate font-medium">{name}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            {call.call_type === 'video' ? (
                              <Video className="h-3.5 w-3.5" />
                            ) : (
                              <Phone className="h-3.5 w-3.5" />
                            )}
                            {call.call_type === 'video' ? 'Video' : 'Voice'}
                          </span>
                          <span aria-hidden>·</span>
                          <span>{formatTimestamp(call.started_at)}</span>
                          {duration && (
                            <>
                              <span aria-hidden>·</span>
                              <span>{duration}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <StatusBadge status={call.status} />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="h-12 w-12"
                          aria-label={`Redial ${name}`}
                          disabled={busy || dialing === key}
                          onClick={() => void dial(call.conversation_id, call.call_type)}
                        >
                          {dialing === key ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : call.call_type === 'video' ? (
                            <Video className="h-4 w-4" />
                          ) : (
                            <Phone className="h-4 w-4" />
                          )}
                        </Button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setStarred(toggleStarredCall(call.id))}
                        aria-label={starred.includes(call.id) ? 'Unpin call' : 'Pin call'}
                        aria-pressed={starred.includes(call.id)}
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-md transition-colors',
                          starred.includes(call.id)
                            ? 'text-primary hover:bg-primary/10'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        )}
                      >
                        <Star
                          className={cn('h-4 w-4', starred.includes(call.id) && 'fill-current')}
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </TabsContent>

          <TabsContent value="start" className="mt-4 focus-visible:outline-none">
            {loading && (
              <ul>
                {Array.from({ length: 3 }).map((_, index) => (
                  <li key={index} className="flex items-center gap-3 border-b border-border py-4">
                    <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <Skeleton className="h-3.5 w-1/3" />
                      <Skeleton className="h-3 w-1/4" />
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {!loading && error && (
              <div className="py-12 text-center">
                <p className="font-serif text-xl font-bold">Conversations unavailable</p>
                <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{error}</p>
                <Button type="button" variant="outline" className="mt-4 h-12" onClick={() => void load()}>
                  Try again
                </Button>
              </div>
            )}

            {!loading && !error && directConversations.length === 0 && (
              <div className="py-14 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-border bg-card">
                  <Users className="h-6 w-6 text-muted-foreground" />
                </div>
                <p className="mt-4 font-serif text-xl font-bold">No one to call yet</p>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                  Calls run inside a direct conversation. Find someone by username and send a first
                  message.
                </p>
                <Button asChild className="mt-5 h-12 gap-2 px-5">
                  <Link to="/app/find">
                    <Users className="h-4 w-4" />
                    Find people
                  </Link>
                </Button>
              </div>
            )}

            {!loading && !error && directConversations.length > 0 && (
              <>
                {busy && (
                  <p className="mb-3 rounded-md border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
                    A call is already in progress. End it before starting another.
                  </p>
                )}
                <ul>
                  {directConversations.map((conversation) => {
                    const name =
                      conversation.peer_display_name || conversation.peer_username || 'Direct message';
                    return (
                      <li
                        key={conversation.id}
                        className="flex items-center gap-3 border-b border-border py-4"
                      >
                        <Avatar className="h-11 w-11 shrink-0 border border-border">
                          <AvatarImage
                            src={avatarUrl(conversation.peer_avatar_url, 88) ?? undefined}
                            alt=""
                          />
                          <AvatarFallback className="bg-secondary text-secondary-foreground">
                            {initials(name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{name}</p>
                          {conversation.peer_username && (
                            <p className="truncate text-sm text-muted-foreground">
                              @{conversation.peer_username}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-12 w-12"
                            aria-label={`Voice call ${name}`}
                            disabled={busy || dialing === `${conversation.id}:audio`}
                            onClick={() => void dial(conversation.id, 'audio')}
                          >
                            {dialing === `${conversation.id}:audio` ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Phone className="h-4 w-4" />
                            )}
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            className="h-12 w-12"
                            aria-label={`Video call ${name}`}
                            disabled={busy || dialing === `${conversation.id}:video`}
                            onClick={() => void dial(conversation.id, 'video')}
                          >
                            {dialing === `${conversation.id}:video` ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Video className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </TabsContent>
        </Tabs>

        <div className="mt-8 rounded-lg border border-border bg-card p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-accent" />
            <h2 className="font-serif text-lg font-bold">How calls travel</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Mesta calls use WebRTC with DTLS-SRTP encryption, so audio and video are encrypted between
            browsers. Media takes a direct peer-to-peer path whenever the network allows it; when a
            direct path fails, the call falls back automatically to a TURN relay that forwards
            encrypted packets without the ability to decrypt them.
          </p>
        </div>
      </div>

      <AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Clear all call history?</AlertDialogTitle>
            <AlertDialogDescription className="text-pretty">
              This deletes every call record you can see. It cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={(event) => {
                event.preventDefault();
                void removeAll();
              }}
            >
              {deleting ? 'Clearing…' : 'Clear all'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
