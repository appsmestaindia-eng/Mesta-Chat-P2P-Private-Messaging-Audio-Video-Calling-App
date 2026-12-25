import { Clock, Eye, Heart, ImagePlus, Loader2, Mic, Plus, Send, Trash2, Type, Video, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { EditorErrorBoundary } from '@/components/movements/editor/EditorErrorBoundary';
import { type MediaEditorOutput, MovementEditor } from '@/components/movements/editor/MovementEditor';
import { normalizeDoc } from '@/components/movements/editor/core';
import MovementCardStack, { type CardEntry, movementLabel } from '@/components/movements/MovementCardStack';
import { MovementLikeButton } from '@/components/movements/MovementLikeButton';
import MovementReplyDialog from '@/components/movements/MovementReplyDialog';
import { MovementSettingsDialog } from '@/components/movements/MovementSettingsDialog';
import { type CameraCapturedMedia, MovementsCameraModal } from '@/components/movements/MovementsCameraModal';
import StorySticker from '@/components/movements/StorySticker';
import type { ViewerItem } from '@/components/movements/StoryViewer';
import StoryViewer from '@/components/movements/StoryViewer';
import type { VideoEditResult } from '@/components/movements/VideoStoryEditor';
import VideoStoryEditor from '@/components/movements/VideoStoryEditor';
import AudioMovementComposer from '@/components/movements/AudioMovementComposer';
import MovementUploadRing from '@/components/movements/MovementUploadRing';
import TextMovementComposer, {
  DEFAULT_TEXT_STYLE,
  type TextMovementStyle,
} from '@/components/movements/TextMovementComposer';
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
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { warmUpCamera } from '@/lib/cameraStream';
import { decryptMessage, encryptMessage } from '@/lib/e2ee';
import { snapshotFile } from '@/lib/fileSnapshot';
import AudiencePicker, {
  audienceOptionsFor,
  defaultAudienceFor,
  resolveAudience,
} from '@/components/movements/AudiencePicker';
import { movementRing } from '@/lib/movementRing';
import { refreshUnreadStories } from '@/lib/storyUnread';
import { cn } from '@/lib/utils';
import { checkVideoFile, formatDuration } from '@/lib/videoLimits';
import type { StoryLike, StoryViewer as ViewerRow } from '@/services/api';
import {
  createStory,
  createStoryPoll,
  createStoryQuestion,
  deleteStory,
  fetchConversationSummaries,
  fetchMyStoryLikes,
  fetchMyStoryViews,
  fetchPublicProfiles,
  fetchStories,
  fetchStoryLikeCount,
  fetchStoryViewers,
  recordStoryView,
  sendMessage,
  toggleStoryLike,
} from '@/services/api';
import { db } from '@/services/db';
import {
  fetchMovementInteractionFlags,
  fetchMovementSettings,
  sendMovementReply,
  type MovementAudience,
  type MovementSettings,
} from '@/services/movementSettings';
import {
  avatarUrl,
  deleteMedia,
  downloadEncryptedMedia,
  uploadEncryptedMedia,
} from '@/services/storage';
import { fetchMutedStoryAuthors } from '@/services/storyPrivacy';
import type { ConversationSummary, MediaMeta, Story } from '@/types/types';

interface Person {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string;
  status: string;
  last_seen_at: string;
  created_at: string;
}

interface StoryMeta extends MediaMeta {
  conversation_id?: string;
  kind?: 'image' | 'video' | 'audio' | 'text';
  duration?: number;
  text?: string;
  name?: string;
  size?: number;
  text_style?: TextMovementStyle;
}

const BACKGROUNDS = [
  { id: 'ink', label: 'Ink', className: 'bg-primary text-primary-foreground' },
  { id: 'accent', label: 'Accent', className: 'bg-accent text-accent-foreground' },
  { id: 'muted', label: 'Paper', className: 'bg-muted text-foreground' },
] as const;

function backgroundClass(id: string): string {
  return BACKGROUNDS.find((item) => item.id === id)?.className ?? BACKGROUNDS[0].className;
}

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function relativeTime(iso: string, now: number): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const seconds = Math.floor(diff / 1000);
  if (seconds < 45) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

function storyMeta(story: Story): StoryMeta | null {
  if (!story.media_meta) return null;
  return story.media_meta as unknown as StoryMeta;
}

export default function MovementsPage() {
  const { user, profile } = useAuth();

  const [stories, setStories] = useState<Story[]>([]);
  const [summaries, setSummaries] = useState<ConversationSummary[]>([]);
  const [authors, setAuthors] = useState<Map<string, Person>>(new Map());
  const [viewedIds, setViewedIds] = useState<Set<string>>(new Set());
  const [mutedAuthors, setMutedAuthors] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const [composerOpen, setComposerOpen] = useState(false);
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [mediaEditorOpen, setMediaEditorOpen] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const [editorMedia, setEditorMedia] = useState<CameraCapturedMedia | null>(null);
  const [caption, setCaption] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [background, setBackground] = useState<string>('ink');
  const [stickerType, setStickerType] = useState<'none' | 'poll' | 'question'>('none');
  const [stickerQuestion, setStickerQuestion] = useState('');
  const [stickerOptions, setStickerOptions] = useState<string[]>(['', '']);
  const [stickerPrompt, setStickerPrompt] = useState('');
  const [posting, setPosting] = useState(false);
  const [movementSettings, setMovementSettings] = useState<MovementSettings | null>(null);
  const [audience, setAudience] = useState<MovementAudience | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const [videoCandidate, setVideoCandidate] = useState<File | null>(null);
  const [videoResult, setVideoResult] = useState<VideoEditResult | null>(null);
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [movementMode, setMovementMode] = useState<'photo' | 'video' | 'text' | 'audio'>('photo');
  const [textValue, setTextValue] = useState('');
  const [textStyle, setTextStyle] = useState<TextMovementStyle>(DEFAULT_TEXT_STYLE);
  const [audioFile, setAudioFile] = useState<File | null>(null);

  const [viewerItems, setViewerItems] = useState<ViewerItem[] | null>(null);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [viewerAuthor, setViewerAuthor] = useState<string>('');
  const [viewerAuthorId, setViewerAuthorId] = useState<string>('');
  const [viewerPosted, setViewerPosted] = useState<string>('');
  const [viewers, setViewers] = useState<ViewerRow[]>([]);
  /** Always points at the newest audience refresh, for the realtime channel. */
  const refreshAudienceRef = useRef<() => Promise<void>>(async () => {});
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Story | null>(null);
  const [soundDefault, setSoundDefault] = useState(true);
  const [canLike, setCanLike] = useState(false);
  const [canReply, setCanReply] = useState(false);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [likeBusy, setLikeBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const objectUrlsRef = useRef<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  // Backend-confirmed views for this session. Mirrors `viewedIds` so the view
  // recorder can dedupe without waiting for a re-render.
  const viewedRef = useRef<Set<string>>(new Set());
  const pendingViewsRef = useRef<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rows, conversations, seen] = await Promise.all([
        fetchStories(),
        fetchConversationSummaries(),
        fetchMyStoryViews(),
      ]);
      setStories(rows);
      void fetchMovementSettings()
        .then((next) => setSoundDefault(next.video_sound_default))
        .catch(() => undefined);
      setSummaries(conversations);
      setViewedIds(new Set(seen));
      viewedRef.current = new Set(seen);
      void refreshUnreadStories();
      void fetchMutedStoryAuthors()
        .then((ids) => setMutedAuthors(new Set(ids)))
        .catch(() => undefined);
      const authorIds = Array.from(new Set(rows.map((row) => row.user_id)));
      if (authorIds.length) {
        const profiles = (await fetchPublicProfiles(authorIds)) as Person[];
        setAuthors(new Map(profiles.map((item) => [item.id, item])));
      } else {
        setAuthors(new Map());
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Movements could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!user) return;
    const channel = db
      .channel('movements-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'stories' }, () => {
        void load();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'story_views' }, (payload) => {
        const row = payload.new as { story_id?: string; viewer_id?: string } | null;
        if (row?.viewer_id === user.id && row.story_id) {
          viewedRef.current.add(row.story_id);
          setViewedIds((prev) => new Set(prev).add(row.story_id as string));
        }
        void refreshAudience();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'story_likes' }, () => {
        // The channel is created once, so it must reach the current callback
        // rather than the one captured at mount time.
        void refreshAudienceRef.current();
      })
      .subscribe();
    return () => {
      void db.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, load]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(
    () => () => {
      for (const url of objectUrlsRef.current) URL.revokeObjectURL(url);
      objectUrlsRef.current = [];
    },
    [],
  );

  const directConversations = useMemo(
    () => summaries.filter((summary) => summary.type === 'direct'),
    [summaries],
  );

  // A Movement is encrypted with whichever conversation the publisher happened
  // to pick. The viewer may not be a member of that conversation, so the key
  // cannot be derived and the download is refused by RLS. Try every
  // conversation the viewer shares with the author until one decrypts.
  const candidateConversations = useCallback(
    (story: Story): string[] => {
      const meta = storyMeta(story);
      const ordered: string[] = [];
      const push = (id?: string | null) => {
        if (id && !ordered.includes(id)) ordered.push(id);
      };
      if (story.media_path) {
        const parts = story.media_path.split('/');
        if (parts.length >= 2) {
          push(parts[1]);
        }
      }
      push(meta?.conversation_id);
      push(directConversations.find((item) => item.peer_id === story.user_id)?.id);
      for (const item of directConversations) push(item.id);
      return ordered;
    },
    [directConversations],
  );

  const conversationForStory = useCallback(
    (story: Story): string | null => {
      const meta = storyMeta(story);
      if (meta?.conversation_id) return meta.conversation_id;
      if (story.media_path) {
        const parts = story.media_path.split('/');
        if (parts.length >= 2 && parts[1]) return parts[1];
      }
      // If conversation_id is not in metadata, check direct conversations matching the story author or peer
      const match = directConversations.find((item) => item.peer_id === story.user_id);
      if (match) return match.id;
      return directConversations[0]?.id ?? null;
    },
    [directConversations],
  );

  const groups = useMemo(() => {
    const map = new Map<string, Story[]>();
    for (const story of stories) {
      const list = map.get(story.user_id) ?? [];
      list.push(story);
      map.set(story.user_id, list);
    }
    return Array.from(map.entries())
      .filter(([userId]) => userId === user?.id || !mutedAuthors.has(userId))
      .map(([userId, items]) => ({
        userId,
        items: [...items].sort(
          (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
        ),
      }))
      .sort((a, b) => {
        if (a.userId === user?.id) return -1;
        if (b.userId === user?.id) return 1;
        return new Date(b.items[0].created_at).getTime() - new Date(a.items[0].created_at).getTime();
      });
  }, [stories, user?.id]);

  const [cardIndex, setCardIndex] = useState(0);
  const [searchParams, setSearchParams] = useSearchParams();
  const deepLinkStoryId = searchParams.get('story');
  const [cardMedia, setCardMedia] = useState<Record<string, string>>({});
  const [cardCaptions, setCardCaptions] = useState<Record<string, string>>({});
  const [cardMediaError, setCardMediaError] = useState<Record<string, string>>({});
  const cardLoadingRef = useRef<Set<string>>(new Set());
  const cardLoadedRef = useRef<Set<string>>(new Set());
  const cardMediaRef = useRef<Record<string, string>>({});
  const cardUrlsRef = useRef<string[]>([]);

  const cardEntries = useMemo(() => {
    const list: (CardEntry & { story: Story })[] = [];
    const ordered = [...groups].sort((a, b) => {
      if (a.userId === user?.id) return -1;
      if (b.userId === user?.id) return 1;
      const aNew = Math.max(...a.items.map((item) => new Date(item.created_at).getTime()));
      const bNew = Math.max(...b.items.map((item) => new Date(item.created_at).getTime()));
      return bNew - aNew;
    });

    for (const group of ordered) {
      const mine = group.userId === user?.id;
      const person = authors.get(group.userId);
      const name = mine
        ? profile?.display_name || profile?.username || 'You'
        : person?.display_name || person?.username || 'Someone';
      const avatar = mine ? (profile?.avatar_url ?? null) : (person?.avatar_url ?? null);
      const items = [...group.items].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );

      items.forEach((story, i) => {
        const meta = storyMeta(story);
        list.push({
          id: story.id,
          authorId: group.userId,
          story,
          mediaUrl: cardMedia[story.id] ?? null,
          kind:
            meta?.kind === 'video'
              ? 'video'
              : meta?.kind === 'audio'
                ? 'audio'
                : meta?.kind === 'text'
                  ? 'text'
                  : 'image',
          caption: cardCaptions[story.id] ?? '',
          locked: false,
          hasMedia: Boolean(story.media_path),
          mediaError: cardMediaError[story.id] ?? null,
          authorName: mine ? 'Your Movement' : name,
          authorAvatar: avatarUrl(avatar, 96),
          postedLabel: relativeTime(story.created_at, now),
          segmentIndex: i,
          segmentCount: items.length,
          isMine: mine,
          overlay: meta?.overlay ? normalizeDoc(meta.overlay) : null,
        });
      });
    }

    return list;
  }, [groups, cardMedia, cardMediaError, cardCaptions, authors, profile, user?.id, now]);

  const ensureCard = useCallback(
    async (story: Story) => {
      if (cardLoadedRef.current.has(story.id) || cardLoadingRef.current.has(story.id)) return;
      cardLoadingRef.current.add(story.id);
      let settled = false;
      try {
        const conversationId = conversationForStory(story);
        const meta = storyMeta(story);
        // The conversation list can still be loading on first paint. Bail out
        // without marking the card as loaded so the effect retries as soon as
        // the conversation becomes known.
        if (!conversationId) {
          // The conversation list may still be loading. Retry when it arrives,
          // but never leave the card spinning forever if it never does.
          window.setTimeout(() => {
            setCardMediaError((prev) =>
              prev[story.id] || cardMediaRef.current[story.id]
                ? prev
                : { ...prev, [story.id]: 'This Movement is not linked to a chat yet.' },
            );
          }, 8000);
          return;
        }
        try {
          const text = await decryptMessage(conversationId, story.ciphertext, story.iv);
          setCardCaptions((prev) =>
            prev[story.id] === text ? prev : { ...prev, [story.id]: text },
          );
        } catch {
          /* caption stays empty */
        }
        if (!story.media_path) {
          settled = true;
          return;
        }
        if (!meta?.iv) {
          setCardMediaError((prev) => ({
            ...prev,
            [story.id]: 'Media metadata is missing for this Movement.',
          }));
          return;
        }
        const mime =
          typeof meta.mime === 'string' && meta.mime
            ? meta.mime
            : meta.kind === 'video'
              ? 'video/mp4'
              : 'image/jpeg';
        let lastError = 'Media could not be downloaded.';
        const candidates = candidateConversations(story);
        for (const candidate of candidates) {
          for (let attempt = 0; attempt < 2; attempt += 1) {
            try {
              const blob = await Promise.race([
                downloadEncryptedMedia(candidate, story.media_path, meta.iv, mime),
                new Promise<never>((_, reject) =>
                  window.setTimeout(
                    () => reject(new Error('The media download timed out.')),
                    12000,
                  ),
                ),
              ]);
              if (!blob || blob.size === 0) throw new Error('The decrypted media was empty.');
              const url = URL.createObjectURL(blob);
              cardUrlsRef.current.push(url);
              cardMediaRef.current[story.id] = url;
              setCardMedia((prev) => ({ ...prev, [story.id]: url }));
              setCardMediaError((prev) => {
                if (!(story.id in prev)) return prev;
                const next = { ...prev };
                delete next[story.id];
                return next;
              });
              settled = true;
              return;
            } catch (err) {
              lastError = err instanceof Error ? err.message : lastError;
              await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
            }
          }
        }
        setCardMediaError((prev) => ({ ...prev, [story.id]: lastError }));
      } finally {
        cardLoadingRef.current.delete(story.id);
        if (settled) cardLoadedRef.current.add(story.id);
      }
    },
    [conversationForStory, candidateConversations],
  );

  const activeCardId = cardEntries[cardIndex]?.id ?? null;
  const nextCardId = cardEntries[cardIndex + 1]?.id ?? null;
  const entriesRef = useRef(cardEntries);
  entriesRef.current = cardEntries;

  // Hard guarantee: a card that still has no image and no error after the
  // bounded pipeline time is marked failed so the spinner can never run
  // forever. Retry clears the error and re-enters the pipeline.
  useEffect(() => {
    const pending = cardEntries.filter(
      (entry) => entry.hasMedia && !entry.mediaUrl && !entry.mediaError,
    );
    if (!pending.length) return;
    const timer = window.setTimeout(() => {
      setCardMediaError((prev) => {
        const next = { ...prev };
        for (const entry of pending) {
          if (!next[entry.id] && !cardMediaRef.current[entry.id]) {
            next[entry.id] = 'The photo took too long to load.';
          }
        }
        return next;
      });
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [cardEntries]);

  const retryCard = useCallback(
    (id: string) => {
      cardLoadedRef.current.delete(id);
      setCardMediaError((prev) => {
        if (!(id in prev)) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
      const story = entriesRef.current.find((entry) => entry.id === id)?.story;
      if (story) void ensureCard(story);
    },
    [ensureCard],
  );

  useEffect(() => {
    return () => {
      for (const url of cardUrlsRef.current) URL.revokeObjectURL(url);
      cardUrlsRef.current = [];
    };
  }, []);

  useEffect(() => {
    const list = entriesRef.current;
    const current = list.find((entry) => entry.id === activeCardId);
    const upcoming = list.find((entry) => entry.id === nextCardId);
    if (current) void ensureCard(current.story);
    if (upcoming) void ensureCard(upcoming.story);
    // Self-healing: any card that is rendered with media but has neither an
    // image nor an error must enter the pipeline, even if it is not the
    // current or next card. Relying on the active index alone left cards
    // spinning forever whenever the index and the rendered list disagreed.
    for (const entry of cardEntries) {
      if (entry.hasMedia && !entry.mediaUrl && !entry.mediaError) {
        void ensureCard(entry.story);
      }
    }
  }, [activeCardId, nextCardId, ensureCard, cardEntries]);

  useEffect(() => {
    if (cardIndex > cardEntries.length - 1) {
      setCardIndex(Math.max(0, cardEntries.length - 1));
    }
  }, [cardEntries.length, cardIndex]);

  // A chat reply deep-links to one exact Movement. Matching is by id, so a
  // Movement from the same account can never be opened by mistake.
  useEffect(() => {
    if (!deepLinkStoryId || cardEntries.length === 0) return;
    const target = cardEntries.findIndex((entry) => entry.id === deepLinkStoryId);
    if (target >= 0) setCardIndex(target);
    setSearchParams({}, { replace: true });
  }, [deepLinkStoryId, cardEntries, setSearchParams]);

  const [cardLiked, setCardLiked] = useState<Set<string>>(new Set());
  const [cardLikeBusy, setCardLikeBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void fetchMyStoryLikes()
      .then((ids) => {
        if (!cancelled) setCardLiked(new Set(ids));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user]);

  const likeBusyRef = useRef(false);

  const likeCard = async (entry: CardEntry) => {
    if (likeBusyRef.current) return;
    likeBusyRef.current = true;
    setCardLikeBusy(entry.id);
    try {
      const result = await toggleStoryLike(entry.id);
      const row = (Array.isArray(result) ? result[0] : result) as { liked?: boolean } | null;
      const nextLiked = Boolean(row?.liked);
      setCardLiked((prev) => {
        const next = new Set(prev);
        if (nextLiked) next.add(entry.id);
        else next.delete(entry.id);
        return next;
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'That like could not be saved.');
    } finally {
      likeBusyRef.current = false;
      setCardLikeBusy(null);
    }
  };

  const [replyCard, setReplyCard] = useState<CardEntry | null>(null);
  const [replyBlocked, setReplyBlocked] = useState<string | null>(null);
  const [replySending, setReplySending] = useState(false);

  const replyMessageIdRef = useRef<string | null>(null);

  const openReply = (entry: CardEntry) => {
    if (entry.isMine) return;
    replyMessageIdRef.current = crypto.randomUUID();
    setReplyCard(entry);
    setReplyBlocked(null);
    void fetchMovementInteractionFlags(entry.authorId)
      .then((flags) => {
        if (!flags.can_reply) {
          setReplyBlocked('This person is not accepting replies to this movement.');
        }
      })
      .catch(() => undefined);
  };

  const submitCardReply = async (text: string) => {
    const entry = replyCard;
    if (!entry || !user || replySending) return;
    const conversationId = directConversations.find((item) => item.peer_id === entry.authorId)?.id;
    if (!conversationId) {
      toast.error('There is no direct conversation with this person yet.');
      return;
    }
    const messageId = replyMessageIdRef.current ?? crypto.randomUUID();
    replyMessageIdRef.current = messageId;
    setReplySending(true);
    try {
      const { ciphertext, iv } = await encryptMessage(conversationId, text);
      let lastError: unknown = null;
      // The server treats a repeated message id as the same send, so a retry can
      // never create a second reply.
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          await sendMovementReply(entry.id, conversationId, ciphertext, iv, messageId);
          lastError = null;
          break;
        } catch (err) {
          lastError = err;
          await new Promise((resolve) => setTimeout(resolve, 600));
        }
      }
      if (lastError) throw lastError;
      toast.success('Reply sent privately.');
      setReplyCard(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The reply could not be sent.');
    } finally {
      setReplySending(false);
    }
  };

  const openCard = (entry: CardEntry) => {
    const group = groups.find((item) => item.items.some((story) => story.id === entry.id));
    if (!group) return;
    void openGroup(group.userId, group.items, entry.id);
  };

  const authorName = (userId: string): string => {
    if (userId === user?.id) return profile?.display_name || profile?.username || 'You';
    const person = authors.get(userId);
    return person?.display_name || person?.username || 'Someone';
  };

  const authorAvatar = (userId: string): string | null => {
    if (userId === user?.id) return profile?.avatar_url ?? null;
    return authors.get(userId)?.avatar_url ?? null;
  };

  const activeStory = viewerItems?.[viewerIndex]?.story ?? null;
  const activeIsMine = Boolean(activeStory && activeStory.user_id === user?.id);

  // Permissions come from the server for the author of the open Movement, so a
  // tampered client cannot reveal a Like or Reply control the author disabled.
  useEffect(() => {
    if (!activeStory || !user) {
      setCanLike(false);
      setCanReply(false);
      setLiked(false);
      setLikeCount(0);
      return;
    }
    if (activeStory.user_id === user.id) {
      setCanLike(false);
      setCanReply(false);
      setLiked(false);
      void fetchStoryLikeCount(activeStory.id)
        .then(setLikeCount)
        .catch(() => setLikeCount(0));
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const flags = await fetchMovementInteractionFlags(activeStory.user_id);
        if (cancelled) return;
        setCanLike(flags.can_like);
        setCanReply(flags.can_reply);
        if (!flags.can_like) {
          setLiked(false);
          setLikeCount(0);
          return;
        }
        const [count, mine] = await Promise.all([
          fetchStoryLikeCount(activeStory.id),
          fetchMyStoryLikes(),
        ]);
        if (cancelled) return;
        setLikeCount(count);
        setLiked(mine.includes(activeStory.id));
      } catch {
        if (!cancelled) {
          setCanLike(false);
          setCanReply(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeStory, user]);

  const like = async () => {
    if (!activeStory || likeBusy || !canLike) return;
    setLikeBusy(true);
    try {
      const result = await toggleStoryLike(activeStory.id);
      const row = (Array.isArray(result) ? result[0] : result) as { liked?: boolean } | null;
      const nextLiked = Boolean(row?.liked);
      setLiked(nextLiked);
      setLikeCount((value) => Math.max(0, value + (nextLiked ? 1 : -1)));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'That like could not be saved.');
    } finally {
      setLikeBusy(false);
    }
  };

  const refreshAudience = useCallback(async () => {
    const story = viewerItems?.[viewerIndex]?.story;
    if (!story || story.user_id !== user?.id) return;
    try {
      const nextViewers = await fetchStoryViewers(story.id);
      setViewers(nextViewers);
    } catch {
      /* owner-only data; ignore failures */
    }
  }, [viewerItems, viewerIndex, user?.id]);

  useEffect(() => {
    refreshAudienceRef.current = refreshAudience;
  }, [refreshAudience]);

  useEffect(() => {
    if (!activeStory || activeStory.user_id !== user?.id) {
      setViewers([]);
      return;
    }
    void refreshAudience();
  }, [activeStory, user?.id, refreshAudience]);


  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void fetchMovementSettings()
      .then((settings) => {
        if (cancelled) return;
        setMovementSettings(settings);
        setAudience((prev) => prev ?? defaultAudienceFor(settings.view_audience));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user]);

  const audienceOptions = movementSettings
    ? audienceOptionsFor(movementSettings.view_audience)
    : [];
  const effectiveAudience = movementSettings
    ? resolveAudience(audience, movementSettings.view_audience)
    : null;

  // One publish at a time. A second Share tap while the first upload is still
  // in flight must not create a duplicate Movement.
  const publishRef = useRef(false);

  const openComposer = () => {
    if (!directConversations.length) {
      toast.error('Start a direct chat first — movements are encrypted with a conversation key.');
      return;
    }
    // Start acquiring the stream on the tap itself, then open the modal. The
    // permission prompt and sensor warm-up overlap with the first render.
    warmUpCamera('environment');
    setCameraModalOpen(true);
  };

  const handleCameraCapture = (media: CameraCapturedMedia) => {
    setCameraModalOpen(false);
    setEditorMedia(media);
    setMediaEditorOpen(true);
  };

  const handleEditorShare = async (output: MediaEditorOutput) => {
    if (!user) return;
    if (publishRef.current) return;
    const conversationId = directConversations[0]?.id;
    if (!conversationId) {
      toast.error('Start a direct chat first — movements are encrypted with a conversation key.');
      return;
    }
    if (!output.file || output.file.size === 0) {
      toast.error('The edited media is empty. Try again.');
      return;
    }

    publishRef.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    setPosting(true);
    setUploadProgress(0);
    try {
      setUploadProgress(5); // Preparing / Compressing
      const { ciphertext, iv } = await encryptMessage(conversationId, output.caption);
      setUploadProgress(15); // Encrypting

      // The media type comes from the file itself, not from editor state that
      // may already have been cleared.
      const isVideo = output.file.type.startsWith('video/');
      const uploaded = await uploadEncryptedMedia(
        conversationId,
        user.id,
        output.file,
        {},
        (fraction) => setUploadProgress(Math.round(20 + fraction * 70)),
        controller.signal,
      );
      if (!uploaded.path) throw new Error('The media upload did not return a storage path.');
      setUploadProgress(90);

      let overlay = output.overlay;
      if (output.audioFile) {
        const audioUpload = await uploadEncryptedMedia(conversationId, user.id, output.audioFile, {});
        overlay = {
          ...overlay,
          audio: overlay.audio
            ? { ...overlay.audio, path: audioUpload.path, iv: audioUpload.meta.iv }
            : null,
        };
      }

      const mediaMeta: StoryMeta = {
        ...uploaded.meta,
        conversation_id: conversationId,
        kind: isVideo ? 'video' : 'image',
        overlay,
      };

      setUploadProgress(95); // Finalizing / Publishing
      await createStory({
        ciphertext,
        iv,
        media_path: uploaded.path,
        media_meta: mediaMeta,
        background: 'ink',
        audience: effectiveAudience,
      });

      setUploadProgress(100);
      // Only now is the Movement real. The editor stays open on any failure so
      // the user can retry without losing their composition.
      setMediaEditorOpen(false);
      setEditorMedia(null);
      toast.success('Your movement is live for 24 hours.');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The movement could not be published.');
    } finally {
      publishRef.current = false;
      abortRef.current = null;
      setPosting(false);
      setUploadProgress(0);
    }
  };

  const post = async () => {
    if (!user) return;
    if (publishRef.current) return;
    const conversationId = directConversations[0]?.id;
    if (!conversationId) {
      toast.error('Start a direct chat first — movements are encrypted with a conversation key.');
      return;
    }
    const text = movementMode === 'text' ? textValue.trim() : caption.trim();
    if (movementMode === 'text' && !text) {
      toast.error('Write something before publishing.');
      return;
    }
    if (movementMode === 'audio' && !audioFile) {
      toast.error('Record or choose an audio file first.');
      return;
    }
    if (movementMode !== 'text' && movementMode !== 'audio' && !text && !file && !videoResult) {
      toast.error('Write a caption, attach a photo or record a video.');
      return;
    }

    setPosting(true);
    setUploadProgress(0);
    try {
      const { ciphertext, iv } = await encryptMessage(conversationId, text);

      if (movementMode === 'text') {
        setUploadProgress(60);
        await createStory({
          ciphertext,
          iv,
          media_path: null,
          media_meta: {
            conversation_id: conversationId,
            kind: 'text',
            text_style: textStyle,
          } as unknown as MediaMeta,
          background,
          audience: effectiveAudience,
        });
        setUploadProgress(100);
        setComposerOpen(false);
        setTextValue('');
        toast.success('Your movement is live for 24 hours.');
        await load();
        return;
      }

      let mediaPath: string | null = null;
      let mediaMeta: StoryMeta = { conversation_id: conversationId };

      if (movementMode === 'audio' && audioFile) {
        setUploadProgress(20);
        const uploaded = await uploadEncryptedMedia(conversationId, user.id, audioFile, {}, (fraction) => setUploadProgress(Math.round(5 + fraction * 85)));
        mediaPath = uploaded.path;
        mediaMeta = {
          ...uploaded.meta,
          conversation_id: conversationId,
          kind: 'audio',
          name: audioFile.name,
          size: audioFile.size,
        };
        setUploadProgress(70);
      } else if (file) {
        setUploadProgress(20);
        const uploaded = await uploadEncryptedMedia(conversationId, user.id, file, {}, (fraction) => setUploadProgress(Math.round(5 + fraction * 85)));
        mediaPath = uploaded.path;
        mediaMeta = { ...uploaded.meta, conversation_id: conversationId, kind: 'image' };
        setUploadProgress(70);
      } else if (videoResult) {
        setUploadProgress(20);
        const videoFile = new File([videoResult.blob], `movement-${Date.now()}.webm`, {
          type: videoResult.blob.type || 'video/webm',
        });
        const uploaded = await uploadEncryptedMedia(conversationId, user.id, videoFile, {}, (fraction) => setUploadProgress(Math.round(5 + fraction * 85)));
        mediaPath = uploaded.path;
        mediaMeta = {
          ...uploaded.meta,
          conversation_id: conversationId,
          kind: 'video',
          duration: videoResult.duration,
          text: videoResult.text,
        };
        setUploadProgress(70);
      }

      const storyId = await createStory({
        ciphertext,
        iv,
        media_path: mediaPath,
        media_meta: mediaMeta,
        background,
        audience: effectiveAudience,
      });

      if (stickerType === 'poll') {
        const options = stickerOptions.map((option) => option.trim()).filter(Boolean);
        if (stickerQuestion.trim() && options.length >= 2) {
          await createStoryPoll(storyId, stickerQuestion.trim(), options);
        }
      } else if (stickerType === 'question' && stickerPrompt.trim()) {
        await createStoryQuestion(storyId, stickerPrompt.trim());
      }

      setUploadProgress(100);

      toast.success('Your movement is live for 24 hours.');
      setComposerOpen(false);
      setCaption('');
      setFile(null);
      setVideoResult(null);
      setBackground('ink');
      setStickerType('none');
      setStickerQuestion('');
      setStickerOptions(['', '']);
      setStickerPrompt('');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The movement could not be published.');
    } finally {
      publishRef.current = false;
      setPosting(false);
      setUploadProgress(0);
    }
  };

  const openGroup = async (userId: string, items: Story[], startId?: string) => {
    for (const url of objectUrlsRef.current) URL.revokeObjectURL(url);
    objectUrlsRef.current = [];

    const built: ViewerItem[] = [];
    for (const story of items) {
      const conversationId = conversationForStory(story);
      const meta = storyMeta(story);
      let captionText = '';
      let locked = false;
      let mediaUrl: string | null = null;

      if (!conversationId) {
        locked = true;
      } else {
        try {
          captionText = await decryptMessage(conversationId, story.ciphertext, story.iv);
        } catch (err) {
          locked = err instanceof Error && err.message === 'KEY_UNAVAILABLE';
        }
        if (story.media_path && meta?.iv) {
          try {
            const mime =
              typeof meta.mime === 'string' && meta.mime
                ? meta.mime
                : meta.kind === 'video'
                  ? 'video/mp4'
                  : 'image/jpeg';
            const blob = await downloadEncryptedMedia(
              conversationId,
              story.media_path,
              meta.iv,
              mime,
            );
            mediaUrl = URL.createObjectURL(blob);
            objectUrlsRef.current.push(mediaUrl);
          } catch {
            mediaUrl = null;
          }
        }
      }

      built.push({
        story,
        caption: captionText,
        mediaUrl,
        kind: meta?.kind === 'video' ? 'video' : 'image',
        locked,
      });
    }

    setViewerAuthor(authorName(userId));
    setViewerAuthorId(userId);
    setViewerItems(built);
    const startAt = startId ? built.findIndex((item) => item.story.id === startId) : 0;
    setViewerIndex(startAt > 0 ? startAt : 0);
    setViewerPosted(relativeTime(items[0].created_at, Date.now()));
  };

  const closeViewer = () => {
    for (const url of objectUrlsRef.current) URL.revokeObjectURL(url);
    objectUrlsRef.current = [];
    setViewerItems(null);
    setViewerIndex(0);
    setViewers([]);
    setReplyText('');
  };

  /**
   * A movement counts as viewed only once the backend holds a `story_views`
   * row for it — never a UI-only flag.
   *
   * Own movements are recorded too, so the "Your Movement" ring clears exactly
   * like everyone else's. `record_story_view` is idempotent
   * (`on conflict (story_id, viewer_id) do nothing`), and the ref guards stop
   * repeat RPCs when the same movement is opened again and again.
   */
  const markViewed = useCallback(
    (storyId: string) => {
      if (!user) return;
      if (viewedRef.current.has(storyId) || pendingViewsRef.current.has(storyId)) return;
      pendingViewsRef.current.add(storyId);
      void recordStoryView(storyId)
        .then(() => {
          viewedRef.current.add(storyId);
          setViewedIds((prev) => {
            if (prev.has(storyId)) return prev;
            const next = new Set(prev);
            next.add(storyId);
            return next;
          });
          void refreshUnreadStories();
        })
        .catch(() => undefined)
        .finally(() => {
          pendingViewsRef.current.delete(storyId);
        });
    },
    [user],
  );

  const activeCard = cardEntries[cardIndex];
  const activeCardReady = Boolean(activeCard && (!activeCard.hasMedia || activeCard.mediaUrl));

  useEffect(() => {
    if (!activeCardId || !activeCardReady) return;
    markViewed(activeCardId);
  }, [activeCardId, activeCardReady, markViewed]);

  const sendReply = async (text: string) => {
    const body = text.trim();
    if (!body || !user || sendingReply || !activeStory) return;
    if (!canReply) {
      toast.error('This person is not accepting replies to this movement.');
      return;
    }
    const conversationId = directConversations.find((item) => item.peer_id === viewerAuthorId)?.id;
    if (!conversationId) {
      toast.error('There is no direct conversation with this person yet.');
      return;
    }
    setSendingReply(true);
    try {
      const { ciphertext, iv } = await encryptMessage(conversationId, body);
      await sendMovementReply(activeStory.id, conversationId, ciphertext, iv);
      setReplyText('');
      toast.success('Reply sent privately.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The reply could not be sent.');
    } finally {
      setSendingReply(false);
    }
  };

  const removeStory = async (story: Story) => {
    setDeleting(true);
    try {
      await deleteStory(story.id);
      if (story.media_path) {
        await deleteMedia(story.media_path).catch(() => undefined);
      }
      toast.success('Movement deleted.');
      setPendingDelete(null);
      closeViewer();
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The movement could not be deleted.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="border-b border-border px-4 pb-4 pt-5 md:px-6">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-serif text-2xl font-bold tracking-tight md:text-3xl">Movements</h1>
          <div className="flex shrink-0 items-center gap-1">
            <MovementSettingsDialog />
            <Button
              type="button"
              className="h-12 gap-1.5 px-4"
              onPointerDown={() => warmUpCamera('environment')}
              onClick={openComposer}
              aria-label="New movement"
            >
              <Plus className="h-4 w-4" />
              <span className="md:hidden">New</span>
              <span className="hidden md:inline">New movement</span>
            </Button>
          </div>
        </div>
      </div>

      {!loading && error && (
        <div className="px-4 py-14 text-center md:px-6">
          <p className="font-serif text-xl font-bold">Movements unavailable</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{error}</p>
          <Button type="button" variant="outline" className="mt-4 h-12" onClick={() => void load()}>
            Try again
          </Button>
        </div>
      )}

      {!loading && !error && (
        <section className="pt-3">
          <MovementCardStack
            entries={cardEntries}
            index={cardIndex}
            onIndexChange={setCardIndex}
            onOpen={openCard}
            onCompose={openComposer}
            onLike={likeCard}
            onReply={openReply}
            onDelete={(entry) => {
              const target = stories.find((item) => item.id === entry.id);
              if (target) setPendingDelete(target);
            }}
            onRetryMedia={retryCard}
            likedIds={cardLiked}
            likeBusyId={cardLikeBusy}
            suspended={Boolean(viewerItems)}
          />
        </section>
      )}

      {/* In-app Camera Modal with rear default, switch, photo/video, gallery on left */}
      <MovementsCameraModal
        open={cameraModalOpen}
        onClose={() => setCameraModalOpen(false)}
        onCapture={handleCameraCapture}
      />

      {/* Media Editor Modal with crop/rotate, drawing, text overlay, caption, preview and Share */}
      {editorMedia && (
        <EditorErrorBoundary onRetry={() => setEditorKey((value) => value + 1)}>
        <MovementEditor
          key={editorKey}
          open={mediaEditorOpen}
          file={editorMedia.file}
          kind={editorMedia.kind}
          previewUrl={editorMedia.previewUrl}
          onCancel={() => {
            setMediaEditorOpen(false);
            setCameraModalOpen(true);
          }}
          onShare={(output) => void handleEditorShare(output)}
          onCancelUpload={() => abortRef.current?.abort()}
          audience={effectiveAudience ?? 'everyone'}
          audienceOptions={audienceOptions}
          onAudienceChange={setAudience}
          posting={posting}
          uploadProgress={uploadProgress}
        />
        </EditorErrorBoundary>
      )}

      <Dialog open={composerOpen} onOpenChange={setComposerOpen}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">New movement</DialogTitle>
            <DialogDescription>
              Encrypted with your conversation key and erased after 24 hours.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="movement-caption" className="ed-meta block">
                Caption
              </label>
              <Textarea
                id="movement-caption"
                value={caption}
                onChange={(event) => setCaption(event.target.value)}
                placeholder="A line worth keeping for a day…"
                maxLength={280}
                rows={4}
                className="resize-none"
              />
              <p className="text-right text-xs text-muted-foreground">{caption.length}/280</p>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  { id: 'photo', label: 'Photo', Icon: ImagePlus },
                  { id: 'video', label: 'Video', Icon: Video },
                  { id: 'text', label: 'Text', Icon: Type },
                  { id: 'audio', label: 'Audio', Icon: Mic },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMovementMode(id)}
                  className={
                    movementMode === id
                      ? 'flex flex-col items-center gap-1 rounded-lg border border-primary bg-primary/10 px-1 py-2 text-xs font-medium text-primary'
                      : 'flex flex-col items-center gap-1 rounded-lg border border-border px-1 py-2 text-xs font-medium text-muted-foreground hover:bg-accent'
                  }
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>

            {movementMode === 'text' && (
              <TextMovementComposer
                value={textValue}
                style={textStyle}
                onChange={setTextValue}
                onStyleChange={setTextStyle}
              />
            )}

            {movementMode === 'audio' && (
              <AudioMovementComposer file={audioFile} onChange={setAudioFile} />
            )}

            {movementMode === 'photo' && (
            <div className="space-y-2">
              <span className="ed-meta block">Photo</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  const next = event.target.files?.[0] ?? null;
                  event.target.value = '';
                  if (!next) return;
                  // Copy the bytes now, while the picker grant is still valid.
                  void snapshotFile(next)
                    .then((snap) => {
                      setFile(snap);
                      setVideoResult(null);
                    })
                    .catch(() => {
                      toast.error('That photo could not be read. Please pick it again.');
                    });
                }}
              />

              <span className="ed-meta mt-3 block">Video</span>
              <input
                id="movement-video"
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(event) => {
                  const next = event.target.files?.[0] ?? null;
                  event.target.value = '';
                  if (!next) return;
                  setVideoBusy(true);
                  setVideoError(null);
                  void checkVideoFile(next)
                    .then((result) => {
                      if (!result.ok) {
                        setVideoCandidate(null);
                        setVideoError(result.error ?? 'This video cannot be used.');
                        return;
                      }
                      setFile(null);
                      setVideoCandidate(next);
                    })
                    .finally(() => setVideoBusy(false));
                }}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 gap-2"
                  disabled={videoBusy}
                  onClick={() => document.getElementById('movement-video')?.click()}
                >
                  {videoBusy ? 'Checking…' : videoResult ? 'Replace video' : 'Choose video'}
                </Button>
                {videoResult && (
                  <Button type="button" variant="ghost" className="h-10" onClick={() => setVideoResult(null)}>
                    Remove
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Up to 100 MB and 2 minutes long.
                {videoResult ? ` Selected: ${formatDuration(videoResult.duration)}.` : ''}
              </p>
              {videoError && <p className="text-xs text-destructive">{videoError}</p>}
              {videoResult && (
                <div className="flex items-center gap-2 rounded-md border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
                  <Video className="h-4 w-4 shrink-0" />
                  Trimmed clip ready — {formatDuration(videoResult.duration)}
                  {videoResult.text ? ' with text overlay' : ''}.
                </div>
              )}

              {previewUrl ? (
                <div className="relative overflow-hidden rounded-md border border-border">
                  <img src={previewUrl} alt="Selected photo preview" className="max-h-48 w-full object-cover" />
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    className="absolute right-2 top-2 h-9 w-9"
                    aria-label="Remove photo"
                    onClick={() => setFile(null)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="h-12 w-full gap-2"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus className="h-4 w-4" />
                  Attach a photo
                </Button>
              )}
              <p className="text-xs text-muted-foreground">
                Media is encrypted on this device before upload. Maximum 25 MB for photos.
              </p>
            </div>
            )}

            <div className="space-y-2">
              <span className="ed-meta block">Sticker</span>
              <div className="grid grid-cols-3 gap-2">
                {(['none', 'poll', 'question'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={stickerType === option}
                    onClick={() => setStickerType(option)}
                    className={cn(
                      'h-10 rounded-md border text-xs font-medium capitalize transition-colors',
                      stickerType === option
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card text-foreground hover:bg-muted',
                    )}
                  >
                    {option === 'none' ? 'None' : option}
                  </button>
                ))}
              </div>

              {stickerType === 'poll' && (
                <div className="space-y-2 rounded-md border border-border bg-muted/40 p-3">
                  <Input
                    value={stickerQuestion}
                    onChange={(event) => setStickerQuestion(event.target.value)}
                    placeholder="Ask a question…"
                    maxLength={120}
                    className="h-10"
                  />
                  {stickerOptions.map((option, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <Input
                        value={option}
                        onChange={(event) =>
                          setStickerOptions((prev) =>
                            prev.map((entry, position) =>
                              position === index ? event.target.value : entry,
                            ),
                          )
                        }
                        placeholder={`Option ${index + 1}`}
                        maxLength={60}
                        className="h-10"
                      />
                      {stickerOptions.length > 2 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-10 w-10 shrink-0"
                          aria-label={`Remove option ${index + 1}`}
                          onClick={() =>
                            setStickerOptions((prev) => prev.filter((_, position) => position !== index))
                          }
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                  {stickerOptions.length < 4 && (
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 w-full"
                      onClick={() => setStickerOptions((prev) => [...prev, ''])}
                    >
                      Add option
                    </Button>
                  )}
                  <p className="text-xs text-muted-foreground">
                    One vote per person. Only you will see the results.
                  </p>
                </div>
              )}

              {stickerType === 'question' && (
                <div className="space-y-2 rounded-md border border-border bg-muted/40 p-3">
                  <Input
                    value={stickerPrompt}
                    onChange={(event) => setStickerPrompt(event.target.value)}
                    placeholder="Ask me anything…"
                    maxLength={120}
                    className="h-10"
                  />
                  <p className="text-xs text-muted-foreground">
                    Answers are private — only you can read them.
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <span className="ed-meta block">Background</span>
              <div className="grid grid-cols-3 gap-2">
                {BACKGROUNDS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={background === option.id}
                    onClick={() => setBackground(option.id)}
                    className={cn(
                      'flex h-12 items-center justify-center rounded-md border text-xs font-medium transition-colors',
                      option.className,
                      background === option.id
                        ? 'border-foreground ring-2 ring-ring ring-offset-2 ring-offset-background'
                        : 'border-border',
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {audienceOptions.length > 0 && (
              <div className="space-y-1.5">
                <span className="ed-meta block">Who can see this</span>
                <AudiencePicker
                  value={effectiveAudience ?? audienceOptions[0].value}
                  options={audienceOptions}
                  onChange={setAudience}
                  disabled={posting}
                />
              </div>
            )}

            {posting && <MovementUploadRing progress={uploadProgress} />}
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-12"
              onClick={() => setComposerOpen(false)}
              disabled={posting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="h-12 gap-2"
              onClick={() => void post()}
              disabled={posting || (!caption.trim() && !file && !videoResult)}
            >
              {posting && <Loader2 className="h-4 w-4 animate-spin" />}
              Publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(videoCandidate)}
        onOpenChange={(open) => {
          if (!open) setVideoCandidate(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">Preview and trim</DialogTitle>
            <DialogDescription>
              Play the clip, choose the segment, add text, then share. Nothing uploads until you confirm.
            </DialogDescription>
          </DialogHeader>
          {videoCandidate && (
            <VideoStoryEditor
              file={videoCandidate}
              onCancel={() => setVideoCandidate(null)}
              onConfirm={(result) => {
                setVideoResult(result);
                setVideoCandidate(null);
                toast.success('Clip ready. Press Publish to share it.');
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <MovementReplyDialog
        open={Boolean(replyCard)}
        onOpenChange={(next) => {
          if (!next) setReplyCard(null);
        }}
        authorName={replyCard?.authorName ?? 'this person'}
        movementLabel={replyCard ? movementLabel(replyCard.segmentIndex) : 'Movement'}
        blockedReason={replyBlocked}
        sending={replySending}
        onSend={(text) => void submitCardReply(text)}
      />

      {viewerItems && (
        <StoryViewer
          items={viewerItems}
          index={viewerIndex}
          authorName={viewerAuthor}
          authorAvatar={authorAvatar(viewerAuthorId)}
          postedLabel={relativeTime(viewerItems[viewerIndex]?.story.created_at ?? new Date().toISOString(), now)}
          isOwner={activeIsMine}
          viewers={viewers}
          loadingViewers={false}
          onIndexChange={(next) => {
            setViewerIndex(next);
            setViewerPosted(relativeTime(viewerItems[next].story.created_at, Date.now()));
          }}
          onClose={closeViewer}
          onViewed={markViewed}
          onDelete={activeIsMine && activeStory ? () => setPendingDelete(activeStory) : undefined}
          soundDefault={soundDefault}
          footer={
            <div className="space-y-2">
              {activeStory && (
                <StorySticker storyId={activeStory.id} isOwner={activeIsMine} />
              )}
              {!activeIsMine && canLike && (
                <div className="flex items-center gap-2">
                  <MovementLikeButton
                    liked={liked}
                    count={likeCount}
                    busy={likeBusy}
                    onToggle={() => void like()}
                  />
                </div>
              )}

              {!activeIsMine && canReply && (
                <form
                  className="flex items-center gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void sendReply(replyText);
                  }}
                >
                  <Input
                    value={replyText}
                    onChange={(event) => setReplyText(event.target.value)}
                    placeholder={`Reply to ${viewerAuthor} privately…`}
                    maxLength={500}
                    className="h-11 border-white/25 bg-white/10 text-white placeholder:text-white/50"
                  />
                  <Button
                    type="submit"
                    size="icon"
                    className="h-11 w-11 shrink-0"
                    disabled={!replyText.trim() || sendingReply}
                    aria-label="Send reply"
                  >
                    {sendingReply ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </form>
              )}
            </div>
          }
        />
      )}


      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif text-2xl">Delete this movement?</AlertDialogTitle>
            <AlertDialogDescription>
              It disappears immediately for everyone who could see it. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="h-12" disabled={deleting}>
              Keep it
            </AlertDialogCancel>
            <AlertDialogAction
              className="h-12 gap-2 bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleting}
              onClick={(event) => {
                event.preventDefault();
                if (pendingDelete) void removeStory(pendingDelete);
              }}
            >
              {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
