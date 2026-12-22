import {
  Ban,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Inbox,
  Gift,
  Loader2,
  MessageSquare,
  MoreHorizontal,
  QrCode,
  Search,
  Send,
  ShieldCheck,
  UserPlus,
  UserRoundX,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import QRCodeDataUrl from '@/components/ui/qrcodedataurl';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import {
  createConversation,
  fetchConversationSummaries,
  fetchPublicProfiles,
  leaveConversation,
  searchUsers,
} from '@/services/api';
import {
  blockUser,
  DISCOVERABILITY_OPTIONS,
  fetchFriendRequests,
  fetchPrivacySettings,
  respondFriendRequest,
  savePrivacySettings,
  sendFriendRequest,
  searchPeople,
} from '@/services/privacy';
import { avatarUrl } from '@/services/storage';
import type {
  Discoverability,
  FriendRequestRow,
  VisibleProfile,
} from '@/types/privacy.types';
import type { ConversationSummary, PublicProfile } from '@/types/types';
import { buildInvite, shareInvite } from '@/lib/inviteMessage';
import { ensureReferralCode, referralUrl } from '@/services/referrals';

/** Shape shared by the public_profiles view and the privacy RPCs. */
interface Person {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  status?: string;
  last_seen_at?: string | null;
  created_at?: string;
  message_policy?: 'everyone' | 'friend_request';
}

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/** public_profiles columns are nullable — normalise them into a Person. */
function toPerson(row: PublicProfile): Person | null {
  if (!row.id || !row.username) return null;
  return {
    id: row.id,
    username: row.username,
    display_name: row.display_name ?? row.username,
    avatar_url: row.avatar_url,
    bio: row.bio,
    status: row.status ?? 'active',
    last_seen_at: row.last_seen_at,
    created_at: row.created_at ?? '',
  };
}

interface FriendActionProps {
  outgoing: boolean;
  incoming?: FriendRequestRow;
  onAccept?: (row: FriendRequestRow) => void;
  /** True when the target requires an accepted friend request before chatting. */
  requiresRequest?: boolean;
  onAdd?: () => void;
  adding?: boolean;
  className?: string;
}

/**
 * Reflects an existing friend request in either direction. There is deliberately no
 * "Add friend" action: messaging permissions decide who may start a chat, so a friend
 * request is never a precondition for talking to someone.
 */
function FriendAction({
  outgoing,
  incoming,
  onAccept,
  requiresRequest,
  onAdd,
  adding,
  className,
}: FriendActionProps) {
  if (incoming) {
    return (
      <Button
        type="button"
        className={cn('h-11 gap-2 md:px-4', className)}
        onClick={() => onAccept?.(incoming)}
      >
        <Check className="h-4 w-4" />
        Accept request
      </Button>
    );
  }
  if (outgoing) {
    return (
      <Button
        type="button"
        variant="outline"
        disabled
        className={cn('h-11 gap-2 md:px-4', className)}
        onClick={() => undefined}
      >
        <Check className="h-4 w-4" />
        Request sent
      </Button>
    );
  }
  if (requiresRequest && onAdd) {
    return (
      <Button
        type="button"
        variant="outline"
        className={cn('h-11 gap-2 md:px-4', className)}
        onClick={onAdd}
        disabled={adding}
      >
        {adding ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <UserPlus className="h-4 w-4" />
        )}
        Add friend
      </Button>
    );
  }
  return null;
}

export default function FindFriendsPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Person[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);

  const [contacts, setContacts] = useState<ConversationSummary[]>([]);
  const [contactsLoading, setContactsLoading] = useState(true);
  const [contactsError, setContactsError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<ConversationSummary | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);

  const [discoverability, setDiscoverability] = useState<Discoverability>('everyone');
  const [privacyLoading, setPrivacyLoading] = useState(true);
  const [savingDiscoverability, setSavingDiscoverability] = useState(false);

  const [requests, setRequests] = useState<FriendRequestRow[]>([]);
  const [requestPeople, setRequestPeople] = useState<Record<string, Person>>({});
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [requestsError, setRequestsError] = useState<string | null>(null);
  const [requestBusyId, setRequestBusyId] = useState<string | null>(null);
  const [addBusyId, setAddBusyId] = useState<string | null>(null);


  const [sentIds, setSentIds] = useState<string[]>([]);
  const [blockedIds, setBlockedIds] = useState<string[]>([]);
  const [blockBusyId, setBlockBusyId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const GROUP_LIMIT = 100;
  const [selected, setSelected] = useState<Person[]>([]);
  const [groupOpen, setGroupOpen] = useState(false);
  const groupMode = new URLSearchParams(window.location.search).get('group') === '1';
  const [groupName, setGroupName] = useState('');
  const [creating, setCreating] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const requestRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadContacts = useCallback(async () => {
    setContactsLoading(true);
    try {
      const rows = await fetchConversationSummaries();
      if (!mountedRef.current) return;
      setContacts(rows.filter((row) => row.type === 'direct'));
      setContactsError(null);
    } catch (err) {
      if (!mountedRef.current) return;
      setContactsError(err instanceof Error ? err.message : 'Contacts could not be loaded.');
    } finally {
      if (mountedRef.current) setContactsLoading(false);
    }
  }, []);

  const loadPrivacy = useCallback(async () => {
    if (!user?.id) {
      setPrivacyLoading(false);
      return;
    }
    setPrivacyLoading(true);
    try {
      const settings = await fetchPrivacySettings(user.id);
      if (!mountedRef.current) return;
      setDiscoverability(settings?.discoverability ?? 'everyone');
    } catch {
      // A missing settings row is not fatal — the default stays in place.
    } finally {
      if (mountedRef.current) setPrivacyLoading(false);
    }
  }, [user?.id]);

  const loadRequests = useCallback(async () => {
    if (!user?.id) {
      setRequestsLoading(false);
      return;
    }
    setRequestsLoading(true);
    try {
      const rows = await fetchFriendRequests(user.id);
      const pending = rows.filter((row) => row.status === 'pending');
      const otherIds = Array.from(
        new Set(pending.map((row) => (row.sender_id === user.id ? row.receiver_id : row.sender_id))),
      );
      let people: Record<string, Person> = {};
      if (otherIds.length) {
        try {
          const profiles = await fetchPublicProfiles(otherIds);
          people = profiles.reduce<Record<string, Person>>((acc, row) => {
            const person = toPerson(row);
            if (person) acc[person.id] = person;
            return acc;
          }, {});
        } catch {
          // Names fall back to a neutral label when the profile lookup fails.
        }
      }
      if (!mountedRef.current) return;
      setRequests(pending);
      setRequestPeople(people);
      setRequestsError(null);
    } catch (err) {
      if (!mountedRef.current) return;
      setRequestsError(err instanceof Error ? err.message : 'Friend requests could not be loaded.');
    } finally {
      if (mountedRef.current) setRequestsLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadContacts();
  }, [loadContacts]);

  useEffect(() => {
    void loadPrivacy();
  }, [loadPrivacy]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const runSearch = useCallback(
    async (term: string) => {
      const requestId = requestRef.current + 1;
      requestRef.current = requestId;

      // Email addresses are private account data — discovery is username-only.
      if (term.includes('@')) {
        setResults([]);
        setSearching(false);
        setSearchError('Search by username only. Email addresses are private and cannot be searched.');
        return;
      }

      setSearching(true);
      try {
        let rows: Person[] = [];
        try {
          rows = await searchPeople(term);
        } catch {
          // Fall back to the public profile index if the privacy RPC is unavailable.
          const legacy = await searchUsers(term);
          rows = legacy.map(toPerson).filter((row): row is Person => row !== null);
        }
        if (!mountedRef.current || requestRef.current !== requestId) return;
        setResults(rows.filter((row) => row.id !== user?.id));
        setSearchError(null);
      } catch (err) {
        if (!mountedRef.current || requestRef.current !== requestId) return;
        setResults([]);
        setSearchError(err instanceof Error ? err.message : 'Search is unavailable right now.');
      } finally {
        if (mountedRef.current && requestRef.current === requestId) setSearching(false);
      }
    },
    [user?.id],
  );

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      requestRef.current += 1;
      setResults([]);
      setSearching(false);
      setSearchError(null);
      return;
    }
    const timer = window.setTimeout(() => {
      void runSearch(trimmed);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [query, runSearch]);

  const incomingRequests = useMemo(
    () => requests.filter((row) => row.receiver_id === user?.id),
    [requests, user?.id],
  );
  const outgoingRequests = useMemo(
    () => requests.filter((row) => row.sender_id === user?.id),
    [requests, user?.id],
  );
  const outgoingIds = useMemo(
    () => new Set(outgoingRequests.map((row) => row.receiver_id)),
    [outgoingRequests],
  );
  const incomingBySender = useMemo(() => {
    const map = new Map<string, FriendRequestRow>();
    incomingRequests.forEach((row) => map.set(row.sender_id, row));
    return map;
  }, [incomingRequests]);

  const visibleResults = useMemo(
    () => results.filter((row) => !blockedIds.includes(row.id)),
    [results, blockedIds],
  );
  const changeDiscoverability = async (value: Discoverability) => {
    if (!user?.id) return;
    const previous = discoverability;
    setDiscoverability(value);
    setSavingDiscoverability(true);
    try {
      await savePrivacySettings(user.id, { discoverability: value });
      toast.success('Discoverability updated.');
    } catch (err) {
      if (mountedRef.current) setDiscoverability(previous);
      toast.error(err instanceof Error ? err.message : 'That setting could not be saved.');
    } finally {
      if (mountedRef.current) setSavingDiscoverability(false);
    }
  };

  const copyUsername = async () => {
    const handle = profile?.username;
    if (!handle) return;
    try {
      await navigator.clipboard.writeText(`@${handle}`);
      setCopied(true);
      toast.success('Username copied.');
      window.setTimeout(() => {
        if (mountedRef.current) setCopied(false);
      }, 2000);
    } catch {
      toast.error('Copy failed — select the username manually.');
    }
  };

  /**
   * Contacts are derived from direct conversations, so removing one means leaving that
   * conversation. leave_conversation deletes only the caller's membership row: the other
   * person keeps their membership and contact entry, and no message rows are touched.
   */
  const removeContact = async () => {
    if (!removing) return;
    setRemoveBusy(true);
    try {
      await leaveConversation(removing.id);
      if (!mountedRef.current) return;
      setContacts((prev) => prev.filter((row) => row.id !== removing.id));
      toast.success('Removed from contacts');
      setRemoving(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The contact could not be removed.');
    } finally {
      if (mountedRef.current) setRemoveBusy(false);
    }
  };

  const blockPerson = async (person: { id: string; username?: string }) => {
    if (!user?.id) return;
    setBlockBusyId(person.id);
    try {
      await blockUser(user.id, person.id);
      if (!mountedRef.current) return;
      setBlockedIds((prev) => (prev.includes(person.id) ? prev : [...prev, person.id]));
      setSelected((prev) => prev.filter((row) => row.id !== person.id));
      setRequests((prev) => prev.filter((row) => row.sender_id !== person.id && row.receiver_id !== person.id));
      toast.success(person.username ? `@${person.username} is blocked.` : 'Person blocked.');
      void loadRequests();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'That person could not be blocked.');
    } finally {
      if (mountedRef.current) setBlockBusyId(null);
    }
  };

  const handleAddFriend = async (person: Person) => {
    if (!user) return;
    setAddBusyId(person.id);
    try {
      await sendFriendRequest(user.id, person.id);
      if (!mountedRef.current) return;
      setRequests((prev) => [
        ...prev,
        {
          id: `local-${person.id}`,
          sender_id: user.id,
          receiver_id: person.id,
          status: 'pending',
          message: '',
          created_at: new Date().toISOString(),
          responded_at: null,
        } as FriendRequestRow,
      ]);
      toast.success('Friend request sent.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The request could not be sent.');
    } finally {
      if (mountedRef.current) setAddBusyId(null);
    }
  };

  const handleRequest = async (row: FriendRequestRow, status: 'accepted' | 'rejected') => {
    setRequestBusyId(row.id);
    try {
      await respondFriendRequest(row.id, status);
      if (!mountedRef.current) return;
      setRequests((prev) => prev.filter((item) => item.id !== row.id));
      toast.success(status === 'accepted' ? 'Friend request accepted.' : 'Friend request declined.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The request could not be updated.');
    } finally {
      if (mountedRef.current) setRequestBusyId(null);
    }
  };

  const withdrawRequest = async (row: FriendRequestRow) => {
    setRequestBusyId(row.id);
    try {
      await respondFriendRequest(row.id, 'rejected');
      if (!mountedRef.current) return;
      setRequests((prev) => prev.filter((item) => item.id !== row.id));
      toast.success('Friend request withdrawn.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The request could not be withdrawn.');
    } finally {
      if (mountedRef.current) setRequestBusyId(null);
    }
  };

  const isSelected = (id: string) => selected.some((person) => person.id === id);

  const toggleSelected = (person: Person) => {
    setSelected((prev) => {
      if (prev.some((item) => item.id === person.id)) {
        return prev.filter((item) => item.id !== person.id);
      }
      if (prev.length >= GROUP_LIMIT - 1) {
        toast.error(`A group can hold ${GROUP_LIMIT} people including you.`);
        return prev;
      }
      return [...prev, person];
    });
  };

  const startDirect = async (person: Person) => {
    setPendingId(person.id);
    try {
      const conversationId = await createConversation('direct', null, [person.id]);
      navigate(`/app/chats/${conversationId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The conversation could not be opened.');
    } finally {
      if (mountedRef.current) setPendingId(null);
    }
  };

  const createGroup = async () => {
    const name = groupName.trim();
    if (!name) {
      toast.error('Give the group a name first.');
      return;
    }
    if (!selected.length) {
      toast.error('Add at least one person to the group.');
      return;
    }
    setCreating(true);
    try {
      const conversationId = await createConversation(
        'group',
        name,
        selected.map((person) => person.id),
      );
      toast.success(`“${name}” is ready.`);
      setGroupOpen(false);
      setGroupName('');
      setSelected([]);
      navigate(`/app/chats/${conversationId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The group could not be created.');
    } finally {
      if (mountedRef.current) setCreating(false);
    }
  };

  const searchingActive = query.trim().length > 0;
  const username = profile?.username ?? '';

  const handleInvite = async () => {
    if (inviting) return;
    setInviting(true);
    try {
      const code = await ensureReferralCode();
      const invite = buildInvite(profile?.display_name ?? '', referralUrl(code));
      const result = await shareInvite(invite);
      if (result === 'copied') toast.success('Invite copied — paste it anywhere');
      if (result === 'failed') toast.error('Could not share the invite');
    } catch {
      toast.error('Could not create your invite link');
    } finally {
      setInviting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="border-b border-border px-4 pb-5 pt-6 md:px-6">
        <p className="ed-meta">Discovery</p>
        <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight md:text-4xl">Find friends</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Mesta finds people by username only — never by phone number, email or address book. Type a
          handle to begin a private correspondence.
        </p>
        <div className="sig-masthead-rule mt-4" />
        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by @username"
            aria-label="Search people by username"
            autoComplete="off"
            spellCheck={false}
            className="h-12 pl-9 pr-10"
          />
          {searching && (
            <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
          )}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Email addresses are never searchable and never shown on a profile.
        </p>
      </div>
      {searchingActive && (
        <section aria-live="polite">
          <div className="flex items-baseline justify-between gap-3 px-4 pt-5 md:px-6">
            <h2 className="font-serif text-xl font-bold">Search results</h2>
            {!searching && !searchError && (
              <span className="ed-meta">
                {visibleResults.length} {visibleResults.length === 1 ? 'person' : 'people'}
              </span>
            )}
          </div>

          {searching && (
            <ul className="mt-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <li
                  key={index}
                  className="flex items-center gap-3 border-b border-border px-4 py-4 md:px-6"
                >
                  <Skeleton className="h-12 w-12 shrink-0 rounded-full" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-1/3" />
                    <Skeleton className="h-3 w-2/3" />
                  </div>
                </li>
              ))}
            </ul>
          )}

          {!searching && searchError && (
            <div className="px-4 py-10 text-center md:px-6">
              <p className="font-serif text-lg font-bold">Search unavailable</p>
              <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{searchError}</p>
              <Button
                type="button"
                variant="outline"
                className="mt-4 h-12"
                onClick={() => void runSearch(query.trim())}
              >
                Try again
              </Button>
            </div>
          )}

          {!searching && !searchError && visibleResults.length === 0 && (
            <div className="px-4 py-12 text-center md:px-6">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-border bg-card">
                <Search className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="mt-4 font-serif text-xl font-bold">No one matches</p>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                No account uses “{query.trim()}”. Usernames are exact — check the spelling or ask your
                friend for their handle.
              </p>

              <div className="mx-auto mt-6 max-w-sm rounded-xl border border-border bg-card p-5 text-left">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
                    <Gift className="h-5 w-5 text-primary" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-serif text-base font-bold text-balance">
                      Can&apos;t find the person you&apos;re looking for?
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground text-pretty">
                      Maybe they haven&apos;t joined Mesta Chat yet. Invite them now!
                    </p>
                  </div>
                </div>
                <Button
                  onClick={() => void handleInvite()}
                  disabled={inviting}
                  className="mt-4 w-full"
                >
                  {inviting ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Gift className="mr-2 h-4 w-4" />
                  )}
                  Invite Now
                </Button>
              </div>
            </div>
          )}

          {!searching && !searchError && visibleResults.length > 0 && (
            <ul className="mt-3">
              {visibleResults.map((person) => {
                const chosen = isSelected(person.id);
                const incoming = incomingBySender.get(person.id);
                const outgoing = outgoingIds.has(person.id) || sentIds.includes(person.id);
                return (
                  <li key={person.id} className="border-b border-border px-4 py-4 md:px-6">
                    <div className="flex items-start gap-3">
                      <Avatar className="h-12 w-12 shrink-0 border border-border">
                        <AvatarImage src={avatarUrl(person.avatar_url, 96) ?? undefined} alt="" />
                        <AvatarFallback className="bg-secondary text-secondary-foreground">
                          {initials(person.display_name || person.username)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{person.display_name}</p>
                        <p className="truncate text-sm text-muted-foreground">@{person.username}</p>
                        {person.bio && (
                          <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                            {person.bio}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 md:flex md:flex-wrap md:pl-[60px]">
                      {person.message_policy === 'friend_request' && !outgoing && !incoming ? (
                        <FriendAction
                          outgoing={false}
                          requiresRequest
                          onAdd={() => void handleAddFriend(person)}
                          adding={addBusyId === person.id}
                        />
                      ) : (
                        <Button
                          type="button"
                          className="h-11 gap-2 md:px-4"
                          onClick={() => void startDirect(person)}
                          disabled={pendingId === person.id}
                        >
                          {pendingId === person.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <MessageSquare className="h-4 w-4" />
                          )}
                          Message
                        </Button>
                      )}
                      <FriendAction
                        outgoing={outgoing}
                        incoming={incoming}
                        onAccept={(row) => void handleRequest(row, 'accepted')}
                      />
                      <Button
                        type="button"
                        variant={chosen ? 'secondary' : 'outline'}
                        className="h-11 gap-2 md:px-4"
                        onClick={() => toggleSelected(person)}
                        aria-pressed={chosen}
                      >
                        {chosen ? <Check className="h-4 w-4" /> : <Users className="h-4 w-4" />}
                        {chosen ? 'In group' : 'Add to group'}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-11 gap-2 text-muted-foreground md:px-4"
                        onClick={() => void blockPerson(person)}
                        disabled={blockBusyId === person.id}
                      >
                        {blockBusyId === person.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Ban className="h-4 w-4" />
                        )}
                        Block
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <section className="grid gap-3 border-b border-border px-4 py-5 md:grid-cols-2 md:px-6">
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-secondary text-secondary-foreground">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="ed-meta">Privacy</p>
              <h2 className="mt-0.5 font-serif text-lg font-bold">Who can find me?</h2>
            </div>
          </div>
          {privacyLoading ? (
            <Skeleton className="mt-3 h-11 w-full" />
          ) : (
            <div className="mt-3">
              <Select
                value={discoverability}
                onValueChange={(value) => void changeDiscoverability(value as Discoverability)}
                disabled={savingDiscoverability}
              >
                <SelectTrigger className="h-11 w-full" aria-label="Who can find me">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DISCOVERABILITY_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {savingDiscoverability
                  ? 'Saving…'
                  : 'Email addresses and phone numbers are never exposed. People reach you by @username only.'}
              </p>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-secondary text-secondary-foreground">
              <QrCode className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="ed-meta">Share</p>
              <h2 className="mt-0.5 font-serif text-lg font-bold">Your username</h2>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <div className="shrink-0 rounded-md border border-border bg-background p-1.5">
              {username ? (
                <QRCodeDataUrl text={username} width={88} color="#111111" backgroundColor="#ffffff" />
              ) : (
                <Skeleton className="h-[88px] w-[88px]" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-serif text-lg font-bold">@{username || '…'}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Scan to add you on Mesta.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-2 h-10 w-full gap-2"
                onClick={() => void copyUsername()}
                disabled={!username}
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy username'}
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="flex items-baseline justify-between gap-3 px-4 pt-5 md:px-6">
          <h2 className="font-serif text-xl font-bold">Your contacts</h2>
          {!contactsLoading && !contactsError && contacts.length > 0 && (
            <span className="ed-meta">
              {contacts.length} {contacts.length === 1 ? 'contact' : 'contacts'}
            </span>
          )}
        </div>

        {contactsLoading && (
          <ul className="mt-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <li
                key={index}
                className="flex items-center gap-3 border-b border-border px-4 py-4 md:px-6"
              >
                <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-1/3" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
              </li>
            ))}
          </ul>
        )}

        {!contactsLoading && contactsError && (
          <div className="px-4 py-10 text-center md:px-6">
            <p className="font-serif text-lg font-bold">Contacts unavailable</p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{contactsError}</p>
            <Button
              type="button"
              variant="outline"
              className="mt-4 h-12"
              onClick={() => void loadContacts()}
            >
              Try again
            </Button>
          </div>
        )}

        {!contactsLoading && !contactsError && contacts.length === 0 && (
          <div className="px-4 py-12 text-center md:px-6">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-border bg-card">
              <Users className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="mt-4 font-serif text-xl font-bold">No contacts yet</p>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              People you exchange direct messages with appear here. Search a username above to send
              the first note.
            </p>
          </div>
        )}

        {!contactsLoading && !contactsError && contacts.length > 0 && (
          <ul className="mt-3">
            {contacts.map((contact) => {
              const name = contact.peer_display_name || contact.peer_username || 'Direct message';
              return (
                <li
                  key={contact.id}
                  className="flex items-center border-b border-border transition-colors hover:bg-muted/60"
                >
                  <Link
                    to={`/app/chats/${contact.id}`}
                    className="flex min-h-[68px] min-w-0 flex-1 items-center gap-3 px-4 py-3 md:px-6"
                  >
                    <Avatar className="h-11 w-11 shrink-0 border border-border">
                      <AvatarImage src={avatarUrl(contact.peer_avatar_url, 88) ?? undefined} alt="" />
                      <AvatarFallback className="bg-secondary text-secondary-foreground">
                        {initials(name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{name}</p>
                      {contact.peer_username && (
                        <p className="truncate text-sm text-muted-foreground">
                          @{contact.peer_username}
                        </p>
                      )}
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </Link>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="mr-2 h-11 w-11 shrink-0"
                        aria-label={`Options for ${name}`}
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        className="gap-2 text-destructive focus:text-destructive"
                        onSelect={() => setRemoving(contact)}
                      >
                        <UserRoundX className="h-4 w-4" />
                        Remove from contacts
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-4 border-t border-border">
          <div className="flex items-baseline justify-between gap-3 px-4 pt-5 md:px-6">
            <h2 className="font-serif text-xl font-bold">Friend requests</h2>
            {!requestsLoading && !requestsError && requests.length > 0 && (
              <span className="ed-meta">
                {requests.length} pending
              </span>
            )}
          </div>

          {requestsLoading && (
            <ul className="mt-3">
              {Array.from({ length: 2 }).map((_, index) => (
                <li
                  key={index}
                  className="flex items-center gap-3 border-b border-border px-4 py-4 md:px-6"
                >
                  <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-1/3" />
                    <Skeleton className="h-3 w-1/4" />
                  </div>
                </li>
              ))}
            </ul>
          )}

          {!requestsLoading && requestsError && (
            <div className="px-4 py-8 text-center md:px-6">
              <p className="font-serif text-lg font-bold">Requests unavailable</p>
              <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{requestsError}</p>
              <Button
                type="button"
                variant="outline"
                className="mt-4 h-12"
                onClick={() => void loadRequests()}
              >
                Try again
              </Button>
            </div>
          )}

          {!requestsLoading && !requestsError && requests.length === 0 && (
            <div className="px-4 py-8 text-center md:px-6">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-border bg-card">
                <Inbox className="h-5 w-5 text-muted-foreground" />
              </div>
              <p className="mt-3 font-serif text-lg font-bold">No pending requests</p>
              <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">
                Requests you send and receive wait here until someone answers.
              </p>
            </div>
          )}

          {!requestsLoading && !requestsError && requests.length > 0 && (
            <div className="mt-3">
              {incomingRequests.length > 0 && (
                <div>
                  <p className="ed-meta px-4 md:px-6">Waiting for you</p>
                  <ul>
                    {incomingRequests.map((row) => {
                      const person = requestPeople[row.sender_id];
                      const name = person?.display_name || person?.username || 'Someone';
                      return (
                        <li key={row.id} className="border-b border-border px-4 py-4 md:px-6">
                          <div className="flex items-start gap-3">
                            <Avatar className="h-11 w-11 shrink-0 border border-border">
                              <AvatarImage
                                src={avatarUrl(person?.avatar_url ?? null, 88) ?? undefined}
                                alt=""
                              />
                              <AvatarFallback className="bg-secondary text-secondary-foreground">
                                {initials(name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium">{name}</p>
                              <p className="truncate text-sm text-muted-foreground">
                                {person?.username ? `@${person.username}` : 'Username unavailable'}
                              </p>
                              {row.message && (
                                <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                                  {row.message}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2 md:pl-[56px]">
                            <Button
                              type="button"
                              className="h-11 flex-1 gap-2 md:flex-none md:px-4"
                              onClick={() => void handleRequest(row, 'accepted')}
                              disabled={requestBusyId === row.id}
                            >
                              {requestBusyId === row.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Check className="h-4 w-4" />
                              )}
                              Accept
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              className="h-11 flex-1 gap-2 md:flex-none md:px-4"
                              onClick={() => void handleRequest(row, 'rejected')}
                              disabled={requestBusyId === row.id}
                            >
                              <X className="h-4 w-4" />
                              Reject
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              className="h-11 gap-2 text-muted-foreground md:px-4"
                              onClick={() =>
                                void blockPerson({ id: row.sender_id, username: person?.username })
                              }
                              disabled={blockBusyId === row.sender_id}
                            >
                              {blockBusyId === row.sender_id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Ban className="h-4 w-4" />
                              )}
                              Block
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {outgoingRequests.length > 0 && (
                <div className={incomingRequests.length > 0 ? 'mt-4' : ''}>
                  <p className="ed-meta px-4 md:px-6">Sent by you</p>
                  <ul>
                    {outgoingRequests.map((row) => {
                      const person = requestPeople[row.receiver_id];
                      const name = person?.display_name || person?.username || 'Someone';
                      return (
                        <li key={row.id} className="border-b border-border px-4 py-4 md:px-6">
                          <div className="flex items-start gap-3">
                            <Avatar className="h-11 w-11 shrink-0 border border-border">
                              <AvatarImage
                                src={avatarUrl(person?.avatar_url ?? null, 88) ?? undefined}
                                alt=""
                              />
                              <AvatarFallback className="bg-secondary text-secondary-foreground">
                                {initials(name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium">{name}</p>
                              <p className="truncate text-sm text-muted-foreground">
                                {person?.username ? `@${person.username}` : 'Username unavailable'}
                              </p>
                              <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                                <Send className="h-3 w-3" />
                                Awaiting their answer
                              </p>
                            </div>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2 md:pl-[56px]">
                            <Button
                              type="button"
                              variant="outline"
                              className="h-11 flex-1 gap-2 md:flex-none md:px-4"
                              onClick={() => void withdrawRequest(row)}
                              disabled={requestBusyId === row.id}
                            >
                              {requestBusyId === row.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <X className="h-4 w-4" />
                              )}
                              Withdraw
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </section>


      {(selected.length > 0 || groupMode) && (
        <div className="sticky bottom-20 z-20 px-4 pt-6 md:bottom-4 md:px-6">
          <div className="rounded-lg border border-border bg-card p-3 shadow-md">
            <div className="flex items-center justify-between gap-2">
              <p className="ed-meta">
                {selected.length} {selected.length === 1 ? 'person' : 'people'} selected
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-9 px-2 text-xs"
                onClick={() => setSelected([])}
              >
                Clear
              </Button>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {selected.map((person) => (
                <span
                  key={person.id}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-secondary pl-1 pr-1 text-xs text-secondary-foreground"
                >
                  <Avatar className="h-7 w-7">
                    <AvatarImage src={avatarUrl(person.avatar_url, 56) ?? undefined} alt="" />
                    <AvatarFallback className="bg-background text-[10px] text-foreground">
                      {initials(person.display_name || person.username)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="max-w-[8rem] truncate">{person.display_name}</span>
                  <button
                    type="button"
                    onClick={() => toggleSelected(person)}
                    aria-label={`Remove ${person.display_name} from the group`}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>
            <Button
              type="button"
              className="mt-3 h-12 w-full gap-2"
              onClick={() => setGroupOpen(true)}
            >
              <Users className="h-4 w-4" />
              Create group
            </Button>
          </div>
        </div>
      )}

      <Dialog open={groupOpen} onOpenChange={setGroupOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">New group</DialogTitle>
            <DialogDescription>
              {selected.length} {selected.length === 1 ? 'person' : 'people'} will join you, out of a
              maximum of {GROUP_LIMIT} members. The group key is wrapped for each member device.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label htmlFor="group-name" className="ed-meta block">
              Group name
            </label>
            <Input
              id="group-name"
              value={groupName}
              onChange={(event) => setGroupName(event.target.value)}
              placeholder="The Sunday letter"
              maxLength={60}
              className="h-12"
              autoFocus
            />
            <p className="text-xs text-muted-foreground">{groupName.trim().length}/60 characters</p>
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-12"
              onClick={() => setGroupOpen(false)}
              disabled={creating}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="h-12 gap-2"
              onClick={() => void createGroup()}
              disabled={creating || !groupName.trim() || !selected.length}
            >
              {creating && <Loader2 className="h-4 w-4 animate-spin" />}
              Create group
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={Boolean(removing)} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Remove from contacts?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes {removing?.peer_display_name || removing?.peer_username || 'this person'} from
              your contact list. Their account is untouched, they keep you in their contacts, and you are
              not blocking them. You will no longer see this conversation in your list.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removeBusy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={removeBusy}
              onClick={(event) => {
                event.preventDefault();
                void removeContact();
              }}
            >
              {removeBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
