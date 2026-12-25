import { blockUser, fetchBlockedUsers, unblockUser } from '@/services/privacy';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarClock,
  BellOff,
  BellRing,
  Check,
  Flag,
  Eraser,
  KeyRound,
  Link2,
  Settings,
  Loader2,
  LogOut,
  CheckSquare,
  MoreVertical,
  Phone,
  Search,
  Timer,
  UserPlus,
  Users,
  Video,
  Mic,
  MicOff,
} from 'lucide-react';
import { fetchConversation, fetchActiveGroupCall, type GroupCall } from '@/services/api';
import { ProfilePopup } from '@/components/profile/ProfilePopup';
import { GroupInfoDialog } from '@/components/profile/GroupInfoDialog';
import { ScheduledMessagesSheet } from '@/components/chat/ScheduledMessagesSheet';
import { ChatBackgroundCustomizer } from '@/components/chat/ChatBackgroundCustomizer';
import { ChatBackgroundScopeDialog } from '@/components/chat/ChatBackgroundScopeDialog';
import { useChatBackground } from '@/hooks/useChatBackground';
import {
  applyBackgroundToCache,
  emitBackgroundChange,
  writeCachedBackgrounds,
  type ChatBackground,
  type ChatBackgroundScope,
} from '@/lib/chatBackground';
import { saveChatBackground } from '@/services/chatBackgrounds';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ImageLightbox } from '@/components/common/ImageLightbox';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { useCall } from '@/contexts/CallContext';
import {
  addGroupMembers,
  leaveConversation,
  searchUsers,
  submitReport,
  updateConversation,
  type MemberRow,
} from '@/services/api';
import { distributeConversationKey, getConversationKey, rotateConversationKey } from '@/lib/e2ee';
import { clearChatForMe } from '@/services/chatTools';
import { avatarUrl } from '@/services/storage';
import ConversationMuteMenu, { describeMute } from '@/components/chat/ConversationMuteMenu';
import { useGroupCall } from '@/contexts/GroupCallContext';
import { usePeerPresence } from '@/hooks/usePeerPresence';
import { formatLastSeen } from '@/lib/formatLastSeen';
import { cn } from '@/lib/utils';
import type { Conversation } from '@/types/types';

const DISAPPEARING_OPTIONS = [
  { value: 0, label: 'Off', hint: 'Messages stay until someone deletes them.' },
  { value: 3600, label: '1 hour', hint: 'Messages vanish one hour after they are sent.' },
  { value: 86400, label: '24 hours', hint: 'Messages vanish one day after they are sent.' },
  { value: 604800, label: '7 days', hint: 'Messages vanish one week after they are sent.' },
];

const REPORT_CATEGORIES = [
  { value: 'spam', label: 'Spam or scam' },
  { value: 'harassment', label: 'Harassment or abuse' },
  { value: 'impersonation', label: 'Impersonation' },
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'other', label: 'Something else' },
];

interface ChatHeaderProps {
  conversation: Conversation;
  members: MemberRow[];
  currentUserId: string;
  onMembersChanged: (addedIds?: string[]) => void;
  onKeyRotated: () => void;
  onDisappearingChanged: (seconds: number) => void;
  mutedUntil: string | null;
  onMuteChange: (until: string | null) => void;
  /** False when the group restricts call starts to owner and admins. */
  canStartCalls?: boolean;
}

/** Structural view of the public profile columns this header renders. */
interface ChatProfile {
  id?: string | null;
  display_name?: string | null;
  username?: string | null;
  avatar_url?: string | null;
  last_seen_at?: string | null;
  /** null means the owner's online_status setting hides presence from us. */
  is_online?: boolean | null;
}

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/**
 * "Last seen" text only. It must never claim "Online" — that word belongs to
 * the presence channel alone, otherwise the header and the direct-transfer
 * gate can disagree again.
 */
export function ChatHeader({
  conversation,
  members,
  currentUserId,
  onMembersChanged,
  onKeyRotated,
  onDisappearingChanged,
  mutedUntil,
  onMuteChange,
  canStartCalls = true,
}: ChatHeaderProps) {
  const navigate = useNavigate();
  const { startCall, phase, preCallMuted } = useCall();
  const { startGroupCall, joinActiveCall, phase: groupPhase } = useGroupCall();

  // Anchors the desktop mute popover to the three-dot button, which stays
  // mounted after the parent menu closes.
  const menuAnchorRef = useRef<HTMLButtonElement>(null);

  const [muteOpen, setMuteOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [rotateOpen, setRotateOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [nickOpen, setNickOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [scopeOpen, setScopeOpen] = useState(false);
  const [pendingBackground, setPendingBackground] = useState<ChatBackground | null>(null);
  const [savingBackground, setSavingBackground] = useState(false);
  const [backgroundError, setBackgroundError] = useState<string | null>(null);
  const [nickDraft, setNickDraft] = useState('');
  const [blockOpen, setBlockOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);

  const [search, setSearch] = useState('');
  const [results, setResults] = useState<ChatProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);

  const [category, setCategory] = useState(REPORT_CATEGORIES[0].value);
  const [details, setDetails] = useState('');
  const [reporting, setReporting] = useState(false);

  const [disappearing, setDisappearing] = useState(conversation.disappearing_seconds);
  const [savingTimer, setSavingTimer] = useState(false);
  const [timerLoading, setTimerLoading] = useState(false);
  const [timerError, setTimerError] = useState<string | null>(null);
  const [rotating, setRotating] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const isGroup = conversation.type === 'group';
  const { background: chatBackground, rows: backgroundRows } = useChatBackground(
    conversation.id,
    isGroup,
  );

  // The draft only reaches the database once a scope is confirmed, so closing
  // the scope dialog is a true cancel rather than a silent "this chat" apply.
  const applyBackground = async (scope: ChatBackgroundScope) => {
    if (!pendingBackground) return;
    setSavingBackground(true);
    setBackgroundError(null);
    try {
      const target = scope === 'chat' ? conversation.id : null;
      await saveChatBackground(scope, target, pendingBackground);
      writeCachedBackgrounds(
        applyBackgroundToCache(backgroundRows, scope, target, pendingBackground),
      );
      emitBackgroundChange();
      setScopeOpen(false);
      setPendingBackground(null);
    } catch (applyError) {
      setBackgroundError(
        applyError instanceof Error ? applyError.message : 'The background could not be saved.',
      );
    } finally {
      setSavingBackground(false);
    }
  };

  // A group call can be running without this member being in it. Poll the
  // server so the header offers Join instead of starting a second call.
  const [activeGroupCall, setActiveGroupCall] = useState<GroupCall | null>(null);
  useEffect(() => {
    if (!isGroup) {
      setActiveGroupCall(null);
      return;
    }
    let cancelled = false;
    const load = () => {
      fetchActiveGroupCall(conversation.id)
        .then((row) => {
          if (!cancelled) setActiveGroupCall(row);
        })
        .catch(() => undefined);
    };
    void load();
    const timer = window.setInterval(load, 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [conversation.id, isGroup]);
  const peer = useMemo(
    () => (members.find((member) => member.user_id !== currentUserId)?.profile ?? null) as ChatProfile | null,
    [members, currentUserId],
  );
  const [nickname, setNickname] = useState<string | null>(null);
  const title = isGroup
    ? conversation.title || 'Group conversation'
    : nickname || peer?.display_name || peer?.username || 'Direct message';
  const avatar = isGroup ? conversation.avatar_url : peer?.avatar_url ?? null;
  const presence = usePeerPresence(isGroup ? null : (peer?.id ?? null));
  const subtitle = isGroup
    ? `${members.length} ${members.length === 1 ? 'member' : 'members'}`
    : presence.online
      ? 'Online'
      : presence.lastSeenAt
        ? formatLastSeen(presence.lastSeenAt, new Date(presence.now))
        : '';
  const peerId = isGroup ? null : (peer?.id ?? null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [groupInfoOpen, setGroupInfoOpen] = useState(false);
  const [scheduledOpen, setScheduledOpen] = useState(false);

  useEffect(() => {
    if (!currentUserId || !peerId) {
      setBlocked(false);
      return;
    }
    let active = true;
    fetchBlockedUsers(currentUserId)
      .then((rows) => {
        if (!active) return;
        setBlocked(rows.some((row) => (row as { blocked_id?: string }).blocked_id === peerId));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [currentUserId, peerId]);

  useEffect(() => {
    if (!peerId || !currentUserId) {
      setNickname(null);
      return;
    }
    setNickname(window.localStorage.getItem(`mesta:nick:${currentUserId}:${peerId}`));
  }, [peerId, currentUserId]);

  useEffect(() => {
    setDisappearing(conversation.disappearing_seconds);
  }, [conversation.disappearing_seconds]);

  useEffect(() => {
    if (!addOpen) return;
    const query = search.trim();
    if (query.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    let active = true;
    setSearching(true);
    const timer = window.setTimeout(() => {
      searchUsers(query)
        .then((rows) => {
          if (active) setResults(rows as ChatProfile[]);
        })
        .catch(() => {
          if (active) setResults([]);
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [search, addOpen]);

  const existingIds = useMemo(() => new Set(members.map((member) => member.user_id)), [members]);
  const candidates = results.filter(
    (profile) => profile.id && !existingIds.has(profile.id) && profile.id !== currentUserId,
  );

  const toggleSelected = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id]));
  };

  const handleAddMembers = async () => {
    if (!selected.length) return;
    setAdding(true);
    try {
      const requested = selected;
      const added = await addGroupMembers(conversation.id, requested);
      // Nothing was inserted (everyone selected was already a member). Say so
      // instead of claiming a success that did not happen.
      if (added === 0) {
        toast.info('Those people are already in this group.');
        onMembersChanged();
        return;
      }
      try {
        const key = await getConversationKey(conversation.id);
        if (key) await distributeConversationKey(conversation.id, key);
      } catch {
        /* the key is wrapped for new devices the next time a member opens the chat */
      }
      toast.success(`${added} ${added === 1 ? 'member' : 'members'} added.`);
      setSelected([]);
      setSearch('');
      setResults([]);
      setAddOpen(false);
      // The ids go up first so the header count moves now; the full list
      // reloads behind it.
      onMembersChanged(requested);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Members could not be added.');
    } finally {
      setAdding(false);
    }
  };

  const handleRotate = async () => {
    setRotating(true);
    try {
      await rotateConversationKey(conversation.id);
      toast.success('A fresh encryption key is now in use for new messages.');
      onKeyRotated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The encryption key could not be rotated.');
    } finally {
      setRotating(false);
    }
  };

  const handleReport = async () => {
    setReporting(true);
    try {
      await submitReport({
        reported_user_id: peerId,
        category,
        details: details.trim(),
      });
      toast.success('Report submitted for review.');
      setDetails('');
      setCategory(REPORT_CATEGORIES[0].value);
      setReportOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The report could not be submitted.');
    } finally {
      setReporting(false);
    }
  };

  const handleLeave = async () => {
    setLeaving(true);
    try {
      await leaveConversation(conversation.id);
      toast.success('You left the conversation.');
      navigate('/app');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'You could not leave the conversation.');
      setLeaving(false);
    }
  };

  // The popup must show what the server actually holds, not what this device
  // last rendered. A failed read is surfaced instead of silently showing OFF.
  const openTimer = async () => {
    setTimerOpen(true);
    setTimerError(null);
    setTimerLoading(true);
    try {
      const fresh = await fetchConversation(conversation.id);
      if (fresh) {
        const seconds = fresh.disappearing_seconds ?? 0;
        setDisappearing(seconds);
        onDisappearingChanged(seconds);
      }
    } catch (err) {
      setTimerError(
        err instanceof Error
          ? `Could not load the saved setting: ${err.message}`
          : 'Could not load the saved setting.',
      );
    } finally {
      setTimerLoading(false);
    }
  };

  const handleSaveTimer = async () => {
    setSavingTimer(true);
    setTimerError(null);
    try {
      const saved = await updateConversation(conversation.id, {
        disappearing_seconds: disappearing,
      });
      // Trust the row the database returned, not the value we sent.
      if (saved.disappearing_seconds !== disappearing) {
        throw new Error('The server stored a different value. Please try again.');
      }
      setDisappearing(saved.disappearing_seconds);
      onDisappearingChanged(saved.disappearing_seconds);
      toast.success(
        saved.disappearing_seconds === 0
          ? 'Disappearing messages turned off.'
          : 'Disappearing messages updated.',
      );
      setTimerOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The setting could not be saved.';
      setTimerError(message);
      toast.error(message);
    } finally {
      setSavingTimer(false);
    }
  };

  const callBusy = phase !== 'idle';

  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b border-border bg-background px-2 md:px-5">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-11 w-11 shrink-0 md:hidden"
        onClick={() => navigate('/app')}
        aria-label="Back to chats"
      >
        <ArrowLeft className="h-5 w-5" />
      </Button>

      {peerId ? (
        <button
          type="button"
          aria-label={`Open ${title}'s profile`}
          className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setProfileOpen(true);
          }}
        >
          <Avatar className="h-10 w-10 border border-border">
            <AvatarImage src={avatarUrl(avatar ?? null, 96) ?? undefined} alt="" />
            <AvatarFallback className="bg-secondary text-secondary-foreground">
              {initials(title)}
            </AvatarFallback>
          </Avatar>
        </button>
      ) : (
        <button
          type="button"
          className="shrink-0 rounded-full"
          aria-label={isGroup ? 'Open group info' : title}
          disabled={!isGroup}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            if (isGroup) setGroupInfoOpen(true);
          }}
        >
          <Avatar className="h-10 w-10 border border-border">
            <AvatarImage src={avatarUrl(avatar ?? null, 96) ?? undefined} alt="" />
            <AvatarFallback className="bg-secondary text-secondary-foreground">
              {isGroup ? <Users className="h-4 w-4" /> : initials(title)}
            </AvatarFallback>
          </Avatar>
        </button>
      )}

      <div className="min-w-0 flex-1">
        {isGroup ? (
          <button
            type="button"
            className="block max-w-full truncate text-left font-serif text-base font-bold leading-tight md:text-lg"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setGroupInfoOpen(true);
            }}
          >
            {title}
          </button>
        ) : (
          <p className="truncate font-serif text-base font-bold leading-tight md:text-lg">{title}</p>
        )}
        {subtitle || (mutedUntil && new Date(mutedUntil).getTime() > Date.now()) ? (
          <p className="flex items-center gap-1 truncate text-[11px] text-muted-foreground">
            {subtitle ? <span className="truncate">{subtitle}</span> : null}
            {mutedUntil && new Date(mutedUntil).getTime() > Date.now() && (
              <BellOff className="h-3 w-3 shrink-0" aria-label="Notifications muted" />
            )}
          </p>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        {isGroup && activeGroupCall && groupPhase === 'idle' ? (
          <Button
            type="button"
            size="sm"
            className="h-9 gap-1.5 rounded-full px-3"
            onClick={() => void joinActiveCall(conversation.id)}
          >
            <Phone className="h-4 w-4" />
            Join
          </Button>
        ) : (
          <>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-11 w-11"
              onClick={() =>
                void (isGroup
                  ? startGroupCall(conversation.id, 'audio', { muted: preCallMuted })
                  : startCall(conversation.id, 'audio', { muted: preCallMuted }))
              }
              disabled={callBusy || groupPhase !== 'idle' || !canStartCalls}
              aria-label={
                !canStartCalls
                  ? 'Only group admins can start calls'
                  : isGroup
                    ? 'Start group voice call'
                    : 'Start voice call'
              }
            >
              <span className="relative inline-flex">
                <Phone className="h-5 w-5" />
                {isGroup && (
                  <Users
                    className="absolute -bottom-1.5 -right-1.5 h-3 w-3 rounded-full bg-card"
                    aria-hidden="true"
                  />
                )}
              </span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-11 w-11"
              onClick={() =>
                void (isGroup
                  ? startGroupCall(conversation.id, 'video', { muted: preCallMuted })
                  : startCall(conversation.id, 'video', { muted: preCallMuted }))
              }
              disabled={callBusy || groupPhase !== 'idle' || !canStartCalls}
              aria-label={
                !canStartCalls
                  ? 'Only group admins can start calls'
                  : isGroup
                    ? 'Start group video call'
                    : 'Start video call'
              }
            >
              <span className="relative inline-flex">
                <Video className="h-5 w-5" />
                {isGroup && (
                  <Users
                    className="absolute -bottom-1.5 -right-1.5 h-3 w-3 rounded-full bg-card"
                    aria-hidden="true"
                  />
                )}
              </span>
            </Button>
          </>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="hidden h-11 w-11 md:flex"
          onClick={() => void openTimer()}
          aria-label="Disappearing messages"
        >
          <Timer className="h-5 w-5" />
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              ref={menuAnchorRef}
              type="button"
              variant="ghost"
              size="icon"
              className="h-11 w-11"
              aria-label="Conversation options"
            >
              <MoreVertical className="h-5 w-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuItem onSelect={() => setScheduledOpen(true)}>
              <CalendarClock className="mr-2 h-4 w-4" />
              Scheduled messages
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => window.dispatchEvent(new CustomEvent('mesta:select-messages'))}
            >
              <CheckSquare className="mr-2 h-4 w-4" />
              Select messages
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setMembersOpen(true)}>
              <Users className="mr-2 h-4 w-4" />
              View members
            </DropdownMenuItem>
            {isGroup && (
              <DropdownMenuItem onSelect={() => navigate(`/app/chats/${conversation.id}/invite`)}>
                <Link2 className="h-4 w-4" />
                Invite link
              </DropdownMenuItem>
            )}
            {isGroup && (
              <DropdownMenuItem onSelect={() => navigate(`/app/chats/${conversation.id}/settings`)}>
                <Settings className="h-4 w-4" />
                Group settings
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => setClearOpen(true)}>
              <Eraser className="h-4 w-4" />
              Clear chat
            </DropdownMenuItem>
            {isGroup && (
              <DropdownMenuItem onSelect={() => setAddOpen(true)}>
                <UserPlus className="mr-2 h-4 w-4" />
                Add members
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => void openTimer()}>
              <Timer className="mr-2 h-4 w-4" />
              Disappearing messages
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setRotateOpen(true)}>
              <KeyRound className="mr-2 h-4 w-4" />
              Rotate encryption key
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => {
                // The dropdown unmounts its content on select, so the mute
                // panel is mounted by the header instead. A short delay lets
                // the dropdown finish closing before the new layer appears.
                window.setTimeout(() => setMuteOpen(true), 120);
              }}
            >
              {mutedUntil && new Date(mutedUntil).getTime() > Date.now() ? (
                <BellOff className="mr-2 h-4 w-4" />
              ) : (
                <BellRing className="mr-2 h-4 w-4" />
              )}
              <span className="flex-1">Mute notifications</span>
              {mutedUntil && new Date(mutedUntil).getTime() > Date.now() && (
                <span className="text-[11px] text-muted-foreground">{describeMute(mutedUntil)}</span>
              )}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {!isGroup && peerId && (
              <>
                <DropdownMenuItem
                  onSelect={() => {
                    setNickDraft(nickname ?? '');
                    setNickOpen(true);
                  }}
                >
                  Set nickname
                </DropdownMenuItem>
                {blocked ? (
                  <DropdownMenuItem
                    onSelect={() => {
                      if (!currentUserId || !peerId) return;
                      void unblockUser(currentUserId, peerId)
                        .then(() => {
                          setBlocked(false);
                          toast.success('User unblocked.');
                        })
                        .catch((err) =>
                          toast.error(
                            err instanceof Error ? err.message : 'Could not unblock this user.',
                          ),
                        );
                    }}
                  >
                    Unblock user
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onSelect={() => setBlockOpen(true)}>Block user</DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => setThemeOpen(true)}>Chat background</DropdownMenuItem>
              </>
            )}
            <DropdownMenuItem onSelect={() => setReportOpen(true)}>
              <Flag className="mr-2 h-4 w-4" />
              Report user
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => setLeaveOpen(true)}
              className="text-destructive focus:text-destructive"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Leave conversation
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <ConversationMuteMenu
          open={muteOpen}
          onOpenChange={setMuteOpen}
          anchorRef={menuAnchorRef}
          conversationId={conversation.id}
          userId={currentUserId}
          mutedUntil={mutedUntil}
          onChange={onMuteChange}
        />
      </div>

      {/* Members */}
      <Dialog
        open={membersOpen}
        onOpenChange={(open) => {
          setMembersOpen(open);
          // Re-read on open so the count is what the database holds now, not
          // what it held when the chat was first opened.
          if (open) onMembersChanged();
        }}
      >
        <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-md">
          <DialogHeader className="shrink-0">
            <DialogTitle className="flex items-center gap-2 font-serif">
              Members
              <Badge variant="secondary" className="text-[11px] font-medium">
                {members.length}
              </Badge>
            </DialogTitle>
            <DialogDescription>
              {members.length} {members.length === 1 ? 'person has' : 'people have'} access to this
              conversation.
            </DialogDescription>
          </DialogHeader>
          <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
            {members.map((member) => {
              const profile = member.profile as ChatProfile | null;
              const name = profile?.display_name || profile?.username || 'Member';
              return (
                <li key={member.user_id} className="flex items-center gap-3 py-3">
                  <Avatar className="h-10 w-10 border border-border">
                    <AvatarImage src={avatarUrl(profile?.avatar_url ?? null, 80) ?? undefined} alt="" />
                    <AvatarFallback className="bg-secondary text-xs text-secondary-foreground">
                      {initials(name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {name}
                      {member.user_id === currentUserId && (
                        <span className="ml-1.5 text-xs text-muted-foreground">(you)</span>
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      @{profile?.username ?? 'member'}
                    </p>
                  </div>
                  {member.role === 'owner' && (
                    <Badge variant="secondary" className="shrink-0 text-[10px] uppercase tracking-wider">
                      Owner
                    </Badge>
                  )}
                </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>

      {/* Add members */}
      <Dialog
        open={addOpen}
        onOpenChange={(open) => {
          setAddOpen(open);
          if (!open) {
            setSearch('');
            setResults([]);
            setSelected([]);
          }
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif">Add members</DialogTitle>
            <DialogDescription>
              Search by username or display name. New members receive the conversation key on their
              next visit.
            </DialogDescription>
          </DialogHeader>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search people"
              className="h-11 pl-9"
            />
          </div>
          <div className="max-h-64 overflow-y-auto">
            {searching && (
              <p className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Searching…
              </p>
            )}
            {!searching && search.trim().length >= 2 && candidates.length === 0 && (
              <p className="py-4 text-sm text-muted-foreground">No people found.</p>
            )}
            {!searching && search.trim().length < 2 && (
              <p className="py-4 text-sm text-muted-foreground">Type at least two characters.</p>
            )}
            <ul className="divide-y divide-border">
              {candidates.map((profile) => {
                const id = profile.id as string;
                const name = profile.display_name || profile.username || 'Member';
                const isSelected = selected.includes(id);
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => toggleSelected(id)}
                      className="flex min-h-12 w-full items-center gap-3 py-2 text-left"
                    >
                      <Avatar className="h-9 w-9 border border-border">
                        <AvatarImage src={avatarUrl(profile.avatar_url ?? null, 72) ?? undefined} alt="" />
                        <AvatarFallback className="bg-secondary text-xs text-secondary-foreground">
                          {initials(name)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          @{profile.username ?? 'member'}
                        </span>
                      </span>
                      <span
                        className={cn(
                          'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                          isSelected
                            ? 'border-accent bg-accent text-accent-foreground'
                            : 'border-border',
                        )}
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => void handleAddMembers()}
              disabled={!selected.length || adding}
            >
              {adding && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Add {selected.length || ''}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Disappearing messages */}
      <Dialog open={timerOpen} onOpenChange={setTimerOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif">Disappearing messages</DialogTitle>
            <DialogDescription>
              New messages in this conversation disappear for everyone after the selected time.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            {DISAPPEARING_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setDisappearing(option.value)}
                className={cn(
                  'flex min-h-12 items-start gap-3 rounded-md border px-3 py-2.5 text-left transition-colors',
                  disappearing === option.value
                    ? 'border-accent bg-accent/5'
                    : 'border-border hover:bg-muted',
                )}
              >
                <span
                  className={cn(
                    'mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                    disappearing === option.value ? 'border-accent bg-accent' : 'border-border',
                  )}
                >
                  {disappearing === option.value && (
                    <span className="h-1.5 w-1.5 rounded-full bg-accent-foreground" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{option.label}</span>
                  <span className="block text-xs text-muted-foreground">{option.hint}</span>
                </span>
              </button>
            ))}
          </div>
          {timerError && (
            <p className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive">
              {timerError} Tap Save to retry.
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setTimerOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => void handleSaveTimer()}
              disabled={savingTimer || timerLoading}
            >
              {savingTimer && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Report */}
      <ChatBackgroundCustomizer
        open={themeOpen}
        onOpenChange={setThemeOpen}
        initial={chatBackground}
        onApply={(background) => {
          setPendingBackground(background);
          setThemeOpen(false);
          setScopeOpen(true);
        }}
      />
      <ChatBackgroundScopeDialog
        open={scopeOpen}
        onOpenChange={(next) => {
          setScopeOpen(next);
          if (!next) setPendingBackground(null);
        }}
        isGroup={isGroup}
        saving={savingBackground}
        error={backgroundError}
        onConfirm={(scope) => void applyBackground(scope)}
      />
      <Dialog open={nickOpen} onOpenChange={setNickOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
          <DialogHeader>
            <DialogTitle>Set nickname</DialogTitle>
            <DialogDescription>
              Only you will see this name for the contact.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={nickDraft}
            onChange={(event) => setNickDraft(event.target.value)}
            placeholder="Nickname"
            className="px-3"
            autoFocus
          />
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setNickOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!peerId) return;
                const trimmed = nickDraft.trim();
                const key = `mesta:nick:${currentUserId}:${peerId}`;
                if (trimmed) {
                  window.localStorage.setItem(key, trimmed);
                  setNickname(trimmed);
                } else {
                  window.localStorage.removeItem(key);
                  setNickname(null);
                }
                setNickOpen(false);
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={clearOpen} onOpenChange={setClearOpen}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Clear this chat?</AlertDialogTitle>
            <AlertDialogDescription>
              Every message in this conversation will be hidden for you. Other participants keep their copy.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!currentUserId) return;
                void clearChatForMe(conversation.id, currentUserId)
                  .then((count) => toast.success(`${count} messages cleared.`))
                  .catch((err) =>
                    toast.error(err instanceof Error ? err.message : 'Could not clear the chat.'),
                  );
              }}
            >
              Clear chat
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={blockOpen} onOpenChange={setBlockOpen}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Block this contact?</AlertDialogTitle>
            <AlertDialogDescription>
              They will not be able to message or call you. You can unblock them later in Settings.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!peerId) return;
                void blockUser(currentUserId, peerId)
                  .then(() => setBlocked(true))
                  .catch(() => undefined);
              }}
            >
              Block
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif">Report user</DialogTitle>
            <DialogDescription>
              Reports are reviewed by moderators. Message contents stay encrypted and are not
              included.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            {REPORT_CATEGORIES.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setCategory(option.value)}
                className={cn(
                  'flex min-h-11 items-center gap-3 rounded-md border px-3 text-left text-sm transition-colors',
                  category === option.value
                    ? 'border-accent bg-accent/5 font-medium'
                    : 'border-border hover:bg-muted',
                )}
              >
                <span
                  className={cn(
                    'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                    category === option.value ? 'border-accent bg-accent' : 'border-border',
                  )}
                >
                  {category === option.value && (
                    <span className="h-1.5 w-1.5 rounded-full bg-accent-foreground" />
                  )}
                </span>
                {option.label}
              </button>
            ))}
          </div>
          <Textarea
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            placeholder="Add any details that help the review (optional)"
            rows={3}
            className="resize-none"
          />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setReportOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void handleReport()} disabled={reporting}>
              {reporting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Submit report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rotate key */}
      <AlertDialog open={rotateOpen} onOpenChange={setRotateOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif">Rotate encryption key?</AlertDialogTitle>
            <AlertDialogDescription>
              A fresh key will be generated and wrapped for every member device. New messages use the
              new key; messages already on this device stay readable, but other devices may not be
              able to open older messages until they receive the previous key.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleRotate()} disabled={rotating}>
              {rotating ? 'Rotating…' : 'Rotate key'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Leave */}
      <AlertDialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif">Leave this conversation?</AlertDialogTitle>
            <AlertDialogDescription>
              You will stop receiving new messages. Your existing messages stay with the remaining
              members.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleLeave()}
              disabled={leaving}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {leaving ? 'Leaving…' : 'Leave'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <ScheduledMessagesSheet
        open={scheduledOpen}
        onOpenChange={setScheduledOpen}
        conversationId={conversation.id}
      />

      <ProfilePopup
        userId={profileOpen ? peerId : null}
        onOpenChange={(next) => {
          if (!next) setProfileOpen(false);
        }}
      />
      {isGroup ? (
        <GroupInfoDialog
          open={groupInfoOpen}
          onOpenChange={setGroupInfoOpen}
          conversationId={conversation.id}
          name={title}
          description={null}
          avatarUrl={avatarUrl(avatar ?? null, 256)}
          myRole={members.find((m) => m.user_id === currentUserId)?.role ?? 'member'}
          onManage={() => {
            setGroupInfoOpen(false);
            navigate(`/app/chats/${conversation.id}/settings`);
          }}
        />
      ) : null}
      <ImageLightbox
        src={avatarUrl(avatar ?? null, 1024)}
        alt={title}
        open={photoOpen}
        onOpenChange={setPhotoOpen}
      />
    </header>
  );
}

