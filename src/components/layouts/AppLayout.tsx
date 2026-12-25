import { setNativeMute, setPushUser } from '@/lib/androidApp';
import {
  Bell,
  CircleDot,
  HelpCircle,
  Lock,
  LogOut,
  MessageSquare,
  Phone,
  Search,
  Settings,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { CallOverlay } from '@/components/call/CallOverlay';
import GroupCallOverlay from '@/components/call/GroupCallOverlay';
import { Logo } from '@/components/common/Logo';
import { NotificationPrompt } from '@/components/notifications/NotificationPrompt';
import { InstallAppButton } from '@/components/pwa/InstallAppButton';
import { TransferDock } from '@/components/chat/TransferDock';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/contexts/AuthContext';
import { usePresence } from '@/hooks/use-presence';
import { useScheduledDispatcher } from '@/hooks/use-scheduled-dispatcher';
import { useAlertSound } from '@/hooks/useAlertSound';
import { useUnreadNotifications } from '@/hooks/useUnreadNotifications';
import { useUnseenMovements } from '@/hooks/useUnseenMovements';
import { avatarCacheVersion, subscribeAvatarCache } from '@/lib/avatarCache';
import { supabase } from '@/db/supabase';
import { startDeliveryAck } from '@/lib/deliveryAck';
import { startOutboxSync } from '@/lib/outboxSync';
import { startLastSeen, stopLastSeen } from '@/lib/lastSeen';
import { syncPushSubscription } from '@/lib/push';
import { startFcmTokenSync, unregisterFcmToken } from '@/lib/fcm';
import { isWebToApp, registerWebToAppDevice, unregisterWebToAppDevice, whenAppReady } from '@/lib/webtoapp';
import {
  hasPushTokenMethod,
  isFreeWebToApk,
  onPushToken,
  registerFreeWebToApkDevice,
  unregisterFreeWebToApkDevice,
} from '@/lib/freewebtoapk';
import { fetchSecretSettings } from '@/lib/secretChats';
import { refreshUnreadStories, useUnreadStories } from '@/lib/storyUnread';
import { cn } from '@/lib/utils';
import { fetchSessions, registerSession } from '@/services/privacy';
import { avatarUrl } from '@/services/storage';
import DailyFeedbackDialog from '@/components/feedback/DailyFeedbackDialog';

const NAV = [
  { to: '/app', label: 'Chats', icon: MessageSquare, end: true },
  { to: '/app/find', label: 'Find', icon: Search, end: false },
  { to: '/app/calls', label: 'Calls', icon: Phone, end: false },
  { to: '/app/movements', label: 'Movements', icon: CircleDot, end: false },
  { to: '/app/profile', label: 'Profile', icon: User, end: false },
  { to: '/app/privacy', label: 'Privacy', icon: ShieldCheck, end: false },
];

/** Mobile bottom bar stays minimal: Chats, Calls, Profile. */
const BOTTOM_NAV = [
  { to: '/app', label: 'Chats', icon: MessageSquare, end: true },
  { to: '/app/find', label: 'Find', icon: Search, end: false },
  { to: '/app/calls', label: 'Calls', icon: Phone, end: false },
  { to: '/app/movements', label: 'Movements', icon: CircleDot, end: false },
  { to: '/app/profile', label: 'Profile', icon: User, end: false },
];

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function AppLayout() {
  // Avatars are signed URLs fetched asynchronously. Re-rendering the layout
  // when the cache fills re-renders <Outlet />, so every page picks up the
  // resolved URLs without each call site needing its own subscription.
  useSyncExternalStore(subscribeAvatarCache, avatarCacheVersion, avatarCacheVersion);
  const { user, profile, signOut } = useAuth();
  const unreadStories = useUnreadStories();
  useAlertSound();
  // Join the shared presence channel for the whole session, not just while a
  // chat is open. The header and the direct-transfer gate both read it.
  usePresence();
  // Keep `profiles.last_seen_at` fresh for the whole session. Presence answers
  // "connected now"; this answers "last actually here", and it must survive a
  // background tab rather than dropping with the socket.
  useEffect(() => {
    startLastSeen();
    return () => stopLastSeen();
  }, []);
  useScheduledDispatcher();
  const unreadActivity = useUnreadNotifications();
  const hasUnseenMovements = useUnseenMovements();
  const location = useLocation();
  const navigate = useNavigate();

  // Secret Chats activation. The logo no longer navigates; it counts taps inside
  // a short window and opens the vault once the configured threshold is reached.
  const tapRef = useRef<{ count: number; last: number }>({ count: 0, last: 0 });
  const tapCountRef = useRef(3);

  useEffect(() => {
    if (!user) return;
    void fetchSecretSettings(user.id).then((s) => {
      tapCountRef.current = s.tap_count;
    });
  }, [user]);

  const handleLogoTap = () => {
    const now = Date.now();
    const state = tapRef.current;
    // A gap longer than the window starts a fresh count.
    state.count = now - state.last > 1200 ? 1 : state.count + 1;
    state.last = now;
    if (state.count >= tapCountRef.current) {
      state.count = 0;
      navigate('/app/secret');
    }
  };

  const sessionChecked = useRef<string | null>(null);
  useEffect(() => {
    const userId = profile?.id;
    if (!userId || sessionChecked.current === userId) return;
    sessionChecked.current = userId;
    const agent = typeof navigator === 'undefined' ? '' : navigator.userAgent;
    const label = /Android|iPhone|iPad|iPod|Mobile/i.test(agent) ? 'Mobile device' : 'Desktop device';
    const SID_KEY = 'mesta:sid';
    void (async () => {
      try {
        const stored = localStorage.getItem(SID_KEY);
        if (stored) {
          const rows = await fetchSessions(userId);
          const mine = rows.find((row) => row.id === stored);
          if (mine?.revoked_at) {
            localStorage.removeItem(SID_KEY);
            await signOut();
            navigate('/');
            return;
          }
        }
        const id = await registerSession(userId, label, agent);
        if (id) localStorage.setItem(SID_KEY, id);
      } catch {
        // Session bookkeeping must never block the app shell.
      }
    })();
  }, [profile?.id, signOut, navigate]);

  // Only the conversation itself is a full-height, non-scrolling screen.
  // Sub-pages such as /settings and /invite must scroll normally.
  const isChatRoom = /^\/app\/chats\/[^/]+$/.test(location.pathname);

  // Repairs a push subscription whose VAPID key no longer matches the one the
  // browser subscribed with. Without this, every send fails with 403 and the
  // user silently stops receiving notifications.
  const pushSynced = useRef<string | null>(null);
  useEffect(() => {
    const userId = profile?.id;
    if (!userId || pushSynced.current === userId) return;
    pushSynced.current = userId;
    void syncPushSubscription(userId);
  }, [profile?.id]);

  // Messages written offline go out from any screen, not only from their chat.
  useEffect(() => {
    if (!profile?.id) return;
    return startOutboxSync(profile.id);
  }, [profile?.id]);

  // Acknowledges delivery for every conversation this device can see, so the
  // sender gets double grey ticks without the recipient opening the chat.
  useEffect(() => {
    const userId = profile?.id;
    if (!userId) return;
    return startDeliveryAck(userId);
  }, [profile?.id]);

  // Registers the APK's FCM token and follows Firebase's refresh callback.
  // A no-op in a browser, where there is no bridge.
  useEffect(() => {
    if (!profile?.id) return;
    setPushUser(profile.id);
    // Quiet hours are checked on the server against this phone's own clock.
    void supabase
      .from('notification_preferences')
      .update({ timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } as never)
      .eq('user_id', profile.id)
      .then();
    // Mutes chosen earlier or on another device apply on this phone too.
    void supabase
      .from('conversation_members')
      .select('conversation_id, muted_until')
      .eq('user_id', profile.id)
      .then(({ data }) => {
        for (const row of data ?? []) setNativeMute(row.conversation_id, row.muted_until);
      });
    return startFcmTokenSync();
  }, [profile?.id]);

  // Registers the WebToApp push token. Separate from FCM on purpose: the two
  // tokens are different credentials for different senders, and a build only
  // ever has one of them.
  useEffect(() => {
    if (!profile?.id || !isWebToApp()) return;
    whenAppReady(() => {
      void registerWebToAppDevice();
    });
  }, [profile?.id]);

  // FreeWebToApk: registers the real FCM token once the builder exposes
  // `getPushToken` on the bridge, and re-registers on every native refresh.
  // A no-op on the current APK, which has no token method.
  useEffect(() => {
    if (!profile?.id || !isFreeWebToApk() || !hasPushTokenMethod()) return;
    void registerFreeWebToApkDevice();
    return onPushToken(() => void registerFreeWebToApkDevice());
  }, [profile?.id]);

  const handleSignOut = async () => {
    // Retire this device's token before the session ends, otherwise the next
    // account on the same phone inherits the previous user's notifications.
    await unregisterFcmToken();
    await unregisterWebToAppDevice();
    await unregisterFreeWebToApkDevice();
    await signOut();
    navigate('/');
  };

  useEffect(() => {
    void refreshUnreadStories();
    const onFocus = () => void refreshUnreadStories();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  const navItems = (onNavigate?: () => void) =>
    NAV.map((item) => (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        onClick={onNavigate}
        className={({ isActive }) =>
          cn(
            'flex min-h-12 items-center gap-3 rounded-md px-3 text-sm transition-colors',
            isActive
              ? 'bg-secondary font-medium text-foreground'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )
        }
      >
        <span className="relative shrink-0">
          <item.icon className="h-4 w-4" />
          {item.to === '/app/movements' && unreadStories > 0 && (
            <span
              className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-accent ring-2 ring-background"
              aria-label={`${unreadStories} unread ${unreadStories === 1 ? 'movement' : 'movements'}`}
            />
          )}
        </span>
        <span className="truncate">{item.label}</span>
      </NavLink>
    ));


  return (
    <div className="flex h-[var(--app-height,100dvh)] w-full overflow-hidden bg-background">

      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-card md:flex">
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3 pt-4">{navItems()}</nav>
        <div className="border-t border-border p-3">
          {profile?.is_super_admin === true && (
            <NavLink
              to="/admin"
              className="flex min-h-12 items-center gap-3 rounded-md px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span className="truncate">Super Admin</span>
            </NavLink>
          )}
          <NavLink
            to="/app/notifications"
            className="flex min-h-12 items-center gap-3 rounded-md px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Bell className="h-4 w-4 shrink-0" />
            <span className="truncate">Notifications</span>
          </NavLink>
          <NavLink
            to="/app/settings"
            className="flex min-h-12 items-center gap-3 rounded-md px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span className="truncate">Settings</span>
          </NavLink>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span className="truncate">Sign out</span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className={cn(
            'sticky top-0 z-30 flex shrink-0 items-center gap-2 border-b border-border bg-background/95 px-3 pt-[var(--inset-top)] backdrop-blur md:min-h-16 md:px-6',
            isChatRoom ? 'hidden min-h-12 md:flex' : 'min-h-14',
          )}
        >

          <button
            type="button"
            className="flex min-w-0 shrink-0 items-center gap-2 rounded-md px-1 py-1"
            aria-label="MestaChat"
            onClick={handleLogoTap}
          >
            <Logo size="sm" name="Mesta Chat" />
          </button>


          <div className="flex min-w-0 flex-1" />

          <div className="flex shrink-0 items-center gap-1">
            <Button variant="ghost" size="icon" asChild aria-label="Activity notifications">
              <NavLink to="/app/activity" className="relative">
                <Bell className="h-5 w-5" />
                {unreadActivity > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground">
                    {unreadActivity > 99 ? '99+' : unreadActivity}
                  </span>
                )}
              </NavLink>
            </Button>
            <Button variant="ghost" size="icon" asChild aria-label="Settings">
              <NavLink to="/app/settings">
                <Settings className="h-4 w-4" />
              </NavLink>
            </Button>
          </div>
        </header>

        <main
          className={cn(
            'flex min-w-0 flex-1 flex-col',
            isChatRoom ? 'overflow-hidden' : 'overflow-y-auto overflow-x-hidden',
          )}
        >
          <Outlet />
          <DailyFeedbackDialog />
        </main>

        {!isChatRoom && (
          <nav className="flex shrink-0 border-t border-border bg-card pb-[var(--inset-bottom)] md:hidden">
            {BOTTOM_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className="flex min-h-14 flex-1 flex-col items-center justify-center gap-1"
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        'relative flex h-7 w-12 items-center justify-center rounded-full transition-colors',
                        isActive ? 'bg-accent/15 text-accent' : 'text-muted-foreground',
                      )}
                    >
                      <item.icon className="h-5 w-5" />
                      {item.to === '/app/movements' && hasUnseenMovements && (
                        <span
                          aria-label="Unseen movements"
                          className="absolute right-2.5 top-0.5 h-1.5 w-1.5 rounded-full bg-accent"
                        />
                      )}
                    </span>
                    <span
                      className={cn(
                        'text-[11px] leading-none',
                        isActive ? 'font-semibold text-accent' : 'text-muted-foreground',
                      )}
                    >
                      {item.label}
                    </span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        )}
      </div>

      <CallOverlay />
      <GroupCallOverlay />
      <NotificationPrompt />
      <InstallAppButton hidden={isChatRoom} />
      <TransferDock />
    </div>
  );
}
