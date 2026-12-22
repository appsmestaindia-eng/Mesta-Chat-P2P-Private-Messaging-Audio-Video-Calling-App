import { useEffect, useState } from 'react';
import { BellOff, BellRing, TriangleAlert } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { currentSubscription, enablePush, notificationPermission, pushSupported } from '@/lib/push';
import { fcmStatus } from '@/lib/fcm';
import { isNativeApp } from '@/lib/platform';
import { toast } from 'sonner';
import { notificationPromptPending } from './NotificationPrompt';

/**
 * Two transports, two activation paths, never mixed.
 *
 * Inside the Android APK the only thing that can deliver a notification is FCM.
 * Web Push is not available in an Android WebView, so the browser flow must not
 * run there — it would either claim the device is unsupported or offer an
 * "Enable" button that subscribes a service worker the APK does not have.
 *
 * In a browser or an installed PWA the reverse is true: FCM is unreachable and
 * Web Push is the only path.
 */
type State =
  | 'checking'
  | 'silent'
  | 'unsupported'
  | 'blocked'
  | 'off'
  | 'unsubscribed'
  | 'active';

type Props = {
  /** Unread messages across all conversations. The banner only nudges when
   *  there is actually something waiting, so it never nags an idle user. */
  unreadCount?: number;
};

const plural = (n: number) => (n === 1 ? '1 unread message' : `${n} unread messages`);

export function PushStatusBanner({ unreadCount = 0 }: Props) {
  const { user } = useAuth();
  const [state, setState] = useState<State>('checking');
  const [busy, setBusy] = useState(false);
  const native = isNativeApp();

  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      if (native) {
        const status = await fcmStatus();
        if (cancelled) return;
        if (status.kind === 'active') {
          setState('active');
          return;
        }
        // Native push problems are technical, not user-facing. A normal user
        // cannot act on a Firebase token explanation or a Retry button, so the
        // banner stays silent and the detail lives in Settings → Native
        // diagnostics. FCM registration itself is untouched.
        setState('silent');
        return;
      }

      if (!pushSupported()) {
        if (!cancelled) setState('unsupported');
        return;
      }
      const permission = notificationPermission();
      if (permission === 'denied') {
        if (!cancelled) setState('blocked');
        return;
      }
      if (permission !== 'granted') {
        // The first-run prompt owns this state; the banner only takes over
        // once that prompt has been dismissed.
        if (!cancelled) setState(notificationPromptPending() ? 'checking' : 'off');
        return;
      }
      const subscription = await currentSubscription();
      if (!cancelled) setState(subscription ? 'active' : 'unsubscribed');
    };

    void check();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [native]);

  if (
    !user ||
    state === 'checking' ||
    state === 'silent' ||
    state === 'active' ||
    unreadCount <= 0
  ) {
    return null;
  }

  const activate = async () => {
    setBusy(true);
    const result = await enablePush(user.id);
    setBusy(false);
    if (result.ok) {
      setState('active');
      toast.success('Push notifications are on.');
    } else {
      toast.error(result.error ?? 'Could not enable push notifications.');
    }
  };

  const copy = {
    unsupported: {
      icon: TriangleAlert,
      title: `${plural(unreadCount)} waiting`,
      body: 'This browser cannot receive alerts. Install MestaChat to your home screen, or open it in Chrome or Edge.',
      action: false,
      label: 'Enable',
    },
    blocked: {
      icon: BellOff,
      title: `${plural(unreadCount)} waiting — notifications are blocked`,
      body: 'Allow notifications for this site in your browser settings, then reload, so you are alerted when MestaChat is closed.',
      action: false,
      label: 'Enable',
    },
    off: {
      icon: BellOff,
      title: `${plural(unreadCount)} waiting`,
      body: 'Turn on notifications so new messages reach you when MestaChat is closed or in the background.',
      action: true,
      label: 'Enable',
    },
    unsubscribed: {
      icon: BellRing,
      title: `${plural(unreadCount)} waiting — this device is not subscribed`,
      body: 'Permission is granted, but this device has no active subscription, so alerts will not arrive.',
      action: true,
      label: 'Enable',
    },
  } as const;

  const info = copy[state as keyof typeof copy];
  const Icon = info.icon;

  return (
    <div className="flex w-full items-start gap-3 border-b border-border bg-primary/5 px-4 py-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground">{info.title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{info.body}</p>
      </div>
      {info.action && (
        <Button size="sm" className="shrink-0" onClick={() => void activate()} disabled={busy}>
          {busy ? 'Working…' : info.label}
        </Button>
      )}
    </div>
  );
}
