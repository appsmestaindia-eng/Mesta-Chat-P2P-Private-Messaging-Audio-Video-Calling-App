import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  CircleDot,
  Heart,
  Image as ImageIcon,
  MessageCircleReply,
  MessageSquare,
  Mic,
  Phone,
  ShieldAlert,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/services/db';
import {
  clearReadEvents,
  dismissEvent,
  fetchNotificationEvents,
  fetchUnreadCount,
  markAllEventsRead,
  markEventRead,
  type NotificationCategory,
  type NotificationEvent,
} from '@/services/notifications';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const ICONS: Record<NotificationCategory, typeof Bell> = {
  messages: MessageSquare,
  media: ImageIcon,
  voice: Mic,
  groups: Users,
  audio_calls: Phone,
  video_calls: Video,
  movements: CircleDot,
  story_replies: MessageCircleReply,
  story_likes: Heart,
  group_invites: UserPlus,
  security: ShieldAlert,
};

function relative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function NotificationCenterPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState<NotificationEvent[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [rows, count] = await Promise.all([
        fetchNotificationEvents(user.id),
        fetchUnreadCount(user.id),
      ]);
      setEvents(rows);
      setUnread(count);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  // New events arrive from the same backend that sends the push, so the centre
  // and the notification tray never disagree.
  useEffect(() => {
    if (!user) return;
    const channel = db
      .channel(`notifications:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notification_events',
          filter: `user_id=eq.${user.id}`,
        },
        () => void load(),
      )
      .subscribe();
    return () => {
      void db.removeChannel(channel);
    };
  }, [user, load]);

  const open = async (event: NotificationEvent) => {
    // Read only when the activity is actually opened.
    if (!event.read_at) {
      await markEventRead(event.id);
      setEvents((prev) =>
        prev.map((row) => (row.id === event.id ? { ...row, read_at: new Date().toISOString() } : row)),
      );
      setUnread((prev) => Math.max(0, prev - 1));
    }
    navigate(event.deep_link);
  };

  const markAll = async () => {
    if (!user) return;
    await markAllEventsRead(user.id);
    setEvents((prev) => prev.map((row) => ({ ...row, read_at: row.read_at ?? new Date().toISOString() })));
    setUnread(0);
  };

  const clearRead = async () => {
    if (!user) return;
    await clearReadEvents(user.id);
    setEvents((prev) => prev.filter((row) => !row.read_at));
  };

  const groups = useMemo(() => {
    const today: NotificationEvent[] = [];
    const earlier: NotificationEvent[] = [];
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    for (const event of events) {
      if (new Date(event.created_at) >= start) today.push(event);
      else earlier.push(event);
    }
    return { today, earlier };
  }, [events]);

  const renderRow = (event: NotificationEvent) => {
    const Icon = ICONS[event.category] ?? Bell;
    return (
      <li key={event.id}>
        <div
          className={cn(
            'flex w-full items-start gap-3 rounded-xl border border-border bg-card p-3 text-left transition-colors',
            !event.read_at && 'border-primary/30 bg-primary/5',
          )}
        >
          <button
            type="button"
            onClick={() => void open(event)}
            className="flex min-w-0 flex-1 items-start gap-3 text-left"
          >
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Icon className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold text-foreground">{event.title}</span>
                {!event.read_at && <span className="size-2 shrink-0 rounded-full bg-primary" />}
              </span>
              <span className="mt-0.5 block text-sm text-muted-foreground">{event.body}</span>
              <span className="mt-1 block text-xs text-muted-foreground">{relative(event.created_at)}</span>
            </span>
          </button>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => {
              void dismissEvent(event.id);
              setEvents((prev) => prev.filter((row) => row.id !== event.id));
              if (!event.read_at) setUnread((prev) => Math.max(0, prev - 1));
            }}
            className="shrink-0 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted"
          >
            Dismiss
          </button>
        </div>
      </li>
    );
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4 md:p-6">
      <header className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-balance text-xl font-bold text-foreground md:text-2xl">Notifications</h1>
          <p className="text-pretty text-sm text-muted-foreground">
            {unread > 0 ? `${unread} unread` : 'You are all caught up'}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" size="sm" onClick={() => void markAll()} disabled={unread === 0}>
            <CheckCheck className="mr-1 size-4" aria-hidden />
            Mark all read
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void clearRead()}>
            Clear read
          </Button>
        </div>
      </header>

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((key) => (
            <div key={key} className="h-20 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-10 text-center">
          <Bell className="mx-auto size-8 text-muted-foreground" aria-hidden />
          <p className="mt-3 text-sm font-medium text-foreground">No notifications yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Messages, calls and Movement activity will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.today.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold text-muted-foreground">Today</h2>
              <ul className="space-y-2">{groups.today.map(renderRow)}</ul>
            </section>
          )}
          {groups.earlier.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold text-muted-foreground">Earlier</h2>
              <ul className="space-y-2">{groups.earlier.map(renderRow)}</ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
