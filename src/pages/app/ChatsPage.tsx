import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ChevronRight, Lock, MessageSquare, Pin, Plus, Search, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { ProfilePopup } from '@/components/profile/ProfilePopup';
import { fetchSecretConversationIds, readSecretConversationIds } from '@/lib/secretChats';
import { applyMessage, readList, sortConversations, writeList } from '@/lib/chatMemory';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/AuthContext';
import { prefetchConversation, prefetchRecent } from '@/lib/chatPrefetch';
import { markSwitchStart } from '@/lib/perf';
import { supabase } from '@/db/supabase';
import { fetchConversation, fetchConversationSummaries, fetchPinnedConversations, pinConversation, unpinConversation } from '@/services/api';
import { toast } from 'sonner';
import { decryptMessage } from '@/lib/e2ee';
import { avatarUrl } from '@/services/storage';
import { cn } from '@/lib/utils';
import type { ConversationSummary, Message, MessageType } from '@/types/types';
import { PushStatusBanner } from '@/components/notifications/PushStatusBanner';
import { CreateGroupDialog } from '@/components/chat/CreateGroupDialog';
import { readConversationList, writeConversationList } from '@/lib/conversationListCache';

const TYPE_PREVIEW: Record<MessageType, string> = {
  text: '',
  image: 'Photo',
  video: 'Video',
  document: 'Document',
  voice: 'Voice message',
  gif: 'GIF',
  system: 'System message',
  location: 'Location',
};

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function relativeTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const time = date.getTime();
  if (time >= startOfToday) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (time >= startOfToday - 24 * 60 * 60 * 1000) return 'Yesterday';
  if (time >= startOfToday - 6 * 24 * 60 * 60 * 1000) {
    return date.toLocaleDateString([], { weekday: 'short' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function conversationName(summary: ConversationSummary): string {
  if (summary.type === 'group') return summary.title || 'Group conversation';
  return summary.peer_display_name || summary.peer_username || 'Direct message';
}

export default function ChatsPage() {
  const [groupOpen, setGroupOpen] = useState(false);
  const [profileUserId, setProfileUserId] = useState<string | null>(null);
  const { user } = useAuth();
  // Null until known, so a vaulted chat is never drawn even for a moment.
  const [secretIds, setSecretIds] = useState<string[] | null>(() =>
    user ? readSecretConversationIds(user.id) : null,
  );
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // `/app?chat=<id>` is the canonical deep-link form. The chat list is the
  // landing screen, so the redirect happens here rather than in a route of its
  // own — the user never sees an intermediate screen.
  useEffect(() => {
    const chatId = searchParams.get('chat');
    if (!chatId) return;
    // The address is replaced below. Clearing it here as well would restart this
    // effect and cancel the very step it is waiting for.
    // A deep link can name a chat that was deleted, or one this account was
    // never part of. Resolve it first so the user lands on the chat list with
    // an explanation instead of an empty room.
    let cancelled = false;
    const fallBack = () => {
      if (cancelled) return;
      toast.error('That chat is no longer available.');
      navigate('/app', { replace: true });
    };
    void fetchConversation(chatId)
      .then((conversation) => {
        if (cancelled) return;
        if (!conversation) {
          fallBack();
          return;
        }
        navigate(`/app/chats/${encodeURIComponent(chatId)}`, { replace: true });
      })
      .catch(() => {
        // The connection failed, which says nothing about the chat. The room
        // opens from this phone's saved copy and retries by itself.
        if (!cancelled) navigate(`/app/chats/${encodeURIComponent(chatId)}`, { replace: true });
      });
    return () => {
      cancelled = true;
    };
  }, [searchParams, navigate]);

  useEffect(() => {
    if (!user?.id) return;
    void fetchSecretConversationIds(user.id).then(setSecretIds);
  }, [user?.id]);
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => {
    if (!user) return;
    if (localStorage.getItem(`mesta:onboarded:${user.id}`)) return;
    setShowWelcome(true);
  }, [user]);

  function dismissWelcome() {
    if (user) localStorage.setItem(`mesta:onboarded:${user.id}`, '1');
    setShowWelcome(false);
  }

  // Coming back to the list shows it as it was, then refreshes it.
  const [initial] = useState(() => readList(user?.id));
  const [summaries, setSummaries] = useState<ConversationSummary[]>(initial?.rows ?? []);
  const [pinnedIds, setPinnedIds] = useState<string[]>(initial?.pinned ?? []);
  const [previews, setPreviews] = useState<Record<string, string>>(initial?.previews ?? {});
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [query, setQuery] = useState('');
  const mountedRef = useRef(true);
  const decryptingRef = useRef<Set<string>>(new Set());
  // Requests overlap when messages arrive quickly. Only the newest one counts,
  // otherwise a slow old answer puts the chats back in their old order.
  const loadTokenRef = useRef(0);
  const shownRef = useRef(Boolean(initial));

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const decryptPreviews = useCallback(async (rows: ConversationSummary[]) => {
    const targets = rows.filter(
      (row) =>
        row.last_type === 'text' &&
        row.last_ciphertext &&
        row.last_iv &&
        !decryptingRef.current.has(row.id),
    );
    if (!targets.length) return;

    targets.forEach((row) => decryptingRef.current.add(row.id));
    const results = await Promise.allSettled(
      targets.map(async (row) => ({
        id: row.id,
        text: await decryptMessage(row.id, row.last_ciphertext as string, row.last_iv as string),
      })),
    );
    targets.forEach((row) => decryptingRef.current.delete(row.id));
    if (!mountedRef.current) return;

    setPreviews((prev) => {
      const next = { ...prev };
      results.forEach((result, index) => {
        const id = targets[index].id;
        if (result.status === 'fulfilled') next[id] = result.value.text;
        else delete next[id];
      });
      return next;
    });
  }, []);

  useEffect(() => {
    if (user?.id && shownRef.current) {
      writeList(user.id, { rows: summaries, previews, pinned: pinnedIds });
    }
  }, [user?.id, summaries, previews, pinnedIds]);

  const load = useCallback(
    async (silent = false) => {
      const token = ++loadTokenRef.current;
      const isCurrent = () => mountedRef.current && loadTokenRef.current === token;
      if (!silent && !shownRef.current) {
        setLoading(true);
        // The list saved on this phone fills the screen while the server answers.
        if (user?.id) {
          void readConversationList(user.id).then((saved) => {
            if (!saved || !mountedRef.current || shownRef.current) return;
            shownRef.current = true;
            setSummaries(saved);
            setLoading(false);
            void decryptPreviews(saved);
          });
        }
      }
      try {
        const rows = await fetchConversationSummaries();
        if (!isCurrent()) return;
        shownRef.current = true;
        setSummaries(rows);
        setError(null);
        setFromCache(false);
        void decryptPreviews(rows);
        // Warm the top conversations once the list is on screen, so the first
        // few taps open from cache instead of waiting on the network.
        if (user?.id) prefetchRecent(user.id, rows.map((r) => r.id), 3);
        // Keep a copy so the list can render with no network at all.
        if (user?.id) void writeConversationList(user.id, rows);
      } catch (err) {
        if (!isCurrent()) return;
        // No network: fall back to the last list we saw instead of an error
        // screen. The rows are ciphertext, so nothing readable is exposed.
        const cached = user?.id ? await readConversationList(user.id) : null;
        if (!isCurrent()) return;
        if (cached || shownRef.current) {
          if (cached && !shownRef.current) setSummaries(cached);
          shownRef.current = true;
          setError(null);
          setFromCache(!navigator.onLine);
          if (!cached) return;
          void decryptPreviews(cached);
        } else {
          setError(err instanceof Error ? err.message : 'Conversations could not be loaded.');
        }
      } finally {
        if (isCurrent()) setLoading(false);
      }
    },
    [decryptPreviews, user?.id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Coming back online must refresh on its own — the user should never have to
  // press anything for the list to catch up.
  useEffect(() => {
    const onOnline = () => void load(true);
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [load]);

  useEffect(() => {
    if (!user) return;
    let timer: number | null = null;
    const schedule = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void load(true);
      }, 350);
    };

    const channel = supabase
      .channel('chats-list')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
        // Move the chat to the top now; the reload below settles the details.
        const row = payload.new as Message;
        setSummaries((prev) => {
          const next = applyMessage(prev, row, user.id);
          void decryptPreviews(next.filter((item) => item.id === row.conversation_id));
          return next;
        });
        schedule();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, schedule)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'conversations' }, schedule)
      .subscribe();

    return () => {
      if (timer) window.clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [load, user, decryptPreviews]);

  useEffect(() => {
    const handleResync = () => {
      if (document.visibilityState === 'visible') {
        void load(true);
      }
    };
    window.addEventListener('focus', handleResync);
    document.addEventListener('visibilitychange', handleResync);
    return () => {
      window.removeEventListener('focus', handleResync);
      document.removeEventListener('visibilitychange', handleResync);
    };
  }, [load]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    // Vaulted conversations never appear here, and never match search.
    const visible = secretIds
      ? summaries.filter((summary) => !secretIds.includes(summary.id))
      : [];
    const base = needle
      ? visible.filter((summary) =>
          [summary.peer_display_name, summary.peer_username, summary.title].some((value) =>
            value?.toLowerCase().includes(needle),
          ),
        )
      : visible;

    // Pinned chats float to the top; below them the newest message comes first.
    return sortConversations(base, pinnedIds);
  }, [summaries, query, pinnedIds, secretIds]);

  const toggleChatPin = async (conversationId: string) => {
    if (!user?.id) return;
    const isPinned = pinnedIds.includes(conversationId);
    try {
      if (isPinned) {
        await unpinConversation(user.id, conversationId);
        setPinnedIds((prev) => prev.filter((id) => id !== conversationId));
      } else {
        await pinConversation(user.id, conversationId);
        setPinnedIds((prev) => [...prev, conversationId]);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The pin could not be saved.');
    }
  };

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    void fetchPinnedConversations(user.id).then((ids) => {
      if (active) setPinnedIds(ids);
    });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const previewFor = (summary: ConversationSummary): string => {
    if (!summary.last_type) return 'No messages yet';
    // A tombstone keeps its type but has its ciphertext wiped, so an empty
    // ciphertext is the signal that the last message was deleted for everyone.
    if (summary.last_ciphertext === '') return 'This message was deleted';
    if (summary.last_type !== 'text') return TYPE_PREVIEW[summary.last_type];
    const text = previews[summary.id];
    return text && text.trim().length > 0 ? text : 'Encrypted message';
  };

  const waiting = loading || (secretIds === null && !error);
  const totalUnread = summaries.reduce((sum, summary) => sum + (summary.unread_count ?? 0), 0);

  return (
    <div className="mx-auto w-full max-w-3xl">
      <CreateGroupDialog open={groupOpen} onOpenChange={setGroupOpen} />
      <PushStatusBanner unreadCount={totalUnread} />
      <div className="border-b border-border px-4 pb-4 pt-6 md:px-6">
        <p className="ed-meta">Private correspondence</p>
        <div className="mt-1 flex items-end justify-between gap-3">
          <h1 className="font-serif text-3xl font-bold tracking-tight md:text-4xl">Chats</h1>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="h-10 shrink-0 gap-1.5">
                <Plus className="h-4 w-4" />
                New
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
              <DialogHeader>
                <DialogTitle className="pr-8 font-serif text-xl font-bold">Start something new</DialogTitle>
                <DialogDescription className="text-sm leading-relaxed">
                  Find someone to write to, or gather a group of up to 100 people.
                </DialogDescription>
              </DialogHeader>
              <div className="mt-4 space-y-2.5">
                <Link
                  to="/app/find"
                  className="group flex w-full items-center gap-3 rounded-lg border border-border bg-background p-3 transition-colors hover:border-primary/40 hover:bg-muted"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <UserPlus className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-serif text-base font-bold leading-tight">
                      Find friends
                    </span>
                    <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                      Search by username and start a private chat
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => setGroupOpen(true)}
                  className="group flex w-full items-center gap-3 rounded-lg border border-border bg-background p-3 text-left transition-colors hover:border-primary/40 hover:bg-muted"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Users className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-serif text-base font-bold leading-tight">
                      Create group
                    </span>
                    <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                      Pick people from your contacts, up to 100 members
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
        <div className="sig-masthead-rule mt-4" />
        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search conversations"
            aria-label="Search conversations"
            className="h-12 pl-9"
          />
        </div>
        {!waiting && summaries.length > 0 && (
          <p className="ed-meta mt-3">
            {summaries.length} {summaries.length === 1 ? 'conversation' : 'conversations'} · end-to-end
            encrypted
          </p>
        )}
      </div>

      {waiting && (
        <ul>
          {Array.from({ length: 6 }).map((_, index) => (
            <li key={index} className="flex items-center gap-3 border-b border-border px-4 py-3 md:px-6">
              <Skeleton className="h-12 w-12 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-3.5 w-1/3" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            </li>
          ))}
        </ul>
      )}

      {!waiting && fromCache && (
        <div className="mx-4 mb-2 rounded-lg border border-border bg-muted px-3 py-2 text-xs text-muted-foreground md:mx-6">
          Offline — showing your saved chats. They refresh on their own when the connection returns.
        </div>
      )}

      {!waiting && error && (
        <div className="px-4 py-12 text-center md:px-6">
          <p className="font-serif text-xl font-bold">Conversations unavailable</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{error}</p>
          <Button type="button" variant="outline" className="mt-4" onClick={() => void load()}>
            Try again
          </Button>
        </div>
      )}

      {!waiting && !error && summaries.length === 0 && (
        <div className="px-4 py-16 text-center md:px-6">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-border bg-card">
            <MessageSquare className="h-6 w-6 text-muted-foreground" />
          </div>
          <h2 className="mt-4 font-serif text-2xl font-bold">No conversations yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Find someone by username and start a private conversation. Every message is encrypted on
            your device before it leaves.
          </p>
          <Button asChild className="mt-5 h-12 gap-2 px-5">
            <Link to="/app/find">
              <Users className="h-4 w-4" />
              Find people
            </Link>
          </Button>
        </div>
      )}

      {!waiting && !error && summaries.length > 0 && filtered.length === 0 && (
        <div className="px-4 py-12 text-center md:px-6">
          <p className="font-serif text-xl font-bold">No matches</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Nothing matches “{query.trim()}”.
          </p>
          <Button type="button" variant="outline" className="mt-4" onClick={() => setQuery('')}>
            Clear search
          </Button>
        </div>
      )}

      {!waiting && !error && filtered.length > 0 && (
        <ul>
          {filtered.map((summary) => {
            const name = conversationName(summary);
            const isGroup = summary.type === 'group';
            const preview = previewFor(summary);
            const mine = summary.last_sender === user?.id;
            const unread = summary.unread_count > 0;
            return (
              <li key={summary.id}>
                <Link
                  to={`/app/chats/${summary.id}`}
                  // Warm the cache before the tap lands. pointerdown fires
                  // earlier than click, so on a phone the fetch is already in
                  // flight by the time the route changes.
                  onPointerEnter={() => user?.id && prefetchConversation(user.id, summary.id)}
                  onPointerDown={() => user?.id && prefetchConversation(user.id, summary.id)}
                  onFocus={() => user?.id && prefetchConversation(user.id, summary.id)}
                  onClick={() => markSwitchStart()}
                  className="flex min-h-[76px] items-center gap-3 border-b border-border px-4 py-3 transition-colors hover:bg-muted/60 md:px-6"
                >
                  {isGroup || !summary.peer_id ? (
                    <Avatar className="h-12 w-12 shrink-0 border border-border">
                      <AvatarImage src={avatarUrl(summary.avatar_url, 96) ?? undefined} alt="" />
                      <AvatarFallback className="bg-secondary text-secondary-foreground">
                        {isGroup ? <Users className="h-5 w-5" /> : initials(name)}
                      </AvatarFallback>
                    </Avatar>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Open ${name}'s profile`}
                      className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setProfileUserId(summary.peer_id);
                      }}
                    >
                      <Avatar className="h-12 w-12 border border-border">
                        <AvatarImage
                          src={avatarUrl(summary.peer_avatar_url, 96) ?? undefined}
                          alt=""
                        />
                        <AvatarFallback className="bg-secondary text-secondary-foreground">
                          {initials(name)}
                        </AvatarFallback>
                      </Avatar>
                    </button>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
                      <Lock className="h-3 w-3 shrink-0 text-muted-foreground/70" aria-label="End-to-end encrypted" />
                      <button
                        type="button"
                        aria-label={pinnedIds.includes(summary.id) ? 'Unpin chat' : 'Pin chat'}
                        aria-pressed={pinnedIds.includes(summary.id)}
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          void toggleChatPin(summary.id);
                        }}
                        className="shrink-0 rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
                      >
                        <Pin
                          className={cn(
                            'h-3.5 w-3.5',
                            pinnedIds.includes(summary.id) && 'fill-current text-primary',
                          )}
                        />
                      </button>
                      <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                        {relativeTime(summary.last_message_at)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2">
                      <p
                        className={cn(
                          'min-w-0 flex-1 truncate text-sm',
                          unread ? 'font-medium text-foreground' : 'text-muted-foreground',
                        )}
                      >
                        {mine && summary.last_type ? 'You: ' : ''}
                        {preview}
                      </p>
                      {unread && (
                        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-semibold tabular-nums text-accent-foreground">
                          {summary.unread_count > 99 ? '99+' : summary.unread_count}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog
        open={showWelcome}
        onOpenChange={(open) => {
          if (!open) dismissWelcome();
        }}
      >
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-balance">Welcome to MestaChat</DialogTitle>
            <DialogDescription className="text-pretty">
              Your conversations are end-to-end encrypted. Here is how to get going.
            </DialogDescription>
          </DialogHeader>
          <ul className="space-y-4 py-2">
            <li className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
                <MessageSquare className="h-4 w-4 text-foreground" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">Start a conversation</p>
                <p className="text-pretty text-sm text-muted-foreground">
                  Use the compose button to message anyone by their username.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
                <UserPlus className="h-4 w-4 text-foreground" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">Find your people</p>
                <p className="text-pretty text-sm text-muted-foreground">
                  Search for friends and start a group when you are ready.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
                <ShieldCheck className="h-4 w-4 text-foreground" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">Private by default</p>
                <p className="text-pretty text-sm text-muted-foreground">
                  Messages are encrypted on your device before they are sent.
                </p>
              </div>
            </li>
          </ul>
          <DialogFooter>
            <Button onClick={dismissWelcome} className="w-full md:w-auto">
              Get started
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
          <ProfilePopup
        userId={profileUserId}
        onOpenChange={(next) => {
          if (!next) setProfileUserId(null);
        }}
      />
</div>
  );
}
