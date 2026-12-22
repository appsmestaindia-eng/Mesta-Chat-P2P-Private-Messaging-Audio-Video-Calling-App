import { useCallback, useEffect, useState } from 'react';
import { BellOff, BellRing, Loader2, TriangleAlert } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/contexts/AuthContext';
import {
  currentSubscription,
  disablePush,
  enablePush,
  notificationPermission,
  pushSupported,
} from '@/lib/push';
import { fcmStatus, registerFcmToken, unregisterFcmToken } from '@/lib/fcm';
import { isNativeApp } from '@/lib/platform';
import { toast } from 'sonner';

type State = 'checking' | 'unsupported' | 'blocked' | 'off' | 'unsubscribed' | 'on';

const STATUS: Record<Exclude<State, 'checking'>, { label: string; hint: string; icon: typeof BellRing }> = {
  on: {
    label: 'On',
    hint: 'This device receives alerts for new messages and calls.',
    icon: BellRing,
  },
  off: {
    label: 'Off',
    hint: 'You will not be alerted when MestaChat is closed or in the background.',
    icon: BellOff,
  },
  unsubscribed: {
    label: 'Not subscribed',
    hint: 'Permission is granted, but this device has no active subscription. Turn it on to repair.',
    icon: BellOff,
  },
  blocked: {
    label: 'Blocked',
    hint: 'Your browser is blocking notifications for this site. Allow them in browser settings, then reload.',
    icon: TriangleAlert,
  },
  unsupported: {
    label: 'Unsupported',
    hint: 'This browser cannot receive push notifications. Install MestaChat to your home screen, or use Chrome or Edge.',
    icon: TriangleAlert,
  },
};

export function PushToggleCard() {
  const { user } = useAuth();
  const [state, setState] = useState<State>('checking');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    // Inside the APK the only transport is FCM. Web Push is not available in an
    // Android WebView, so the browser checks below must not run there.
    if (isNativeApp()) {
      const status = await fcmStatus();
      if (status.kind === 'active') setState('on');
      else if (status.kind === 'no-token') setState('unsupported');
      else if (status.kind === 'unregistered') setState('unsubscribed');
      else setState('blocked');
      return;
    }
    if (!pushSupported()) {
      setState('unsupported');
      return;
    }
    const permission = notificationPermission();
    if (permission === 'denied') {
      setState('blocked');
      return;
    }
    if (permission !== 'granted') {
      setState('off');
      return;
    }
    const subscription = await currentSubscription();
    setState(subscription ? 'on' : 'unsubscribed');
  }, []);

  useEffect(() => {
    void refresh();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refresh]);

  const toggle = async (next: boolean) => {
    if (!user) return;
    setBusy(true);
    if (isNativeApp()) {
      if (next) {
        const result = await registerFcmToken();
        if (!result.ok) toast.error(result.error);
        else toast.success('Android push is registered on this device.');
      } else {
        await unregisterFcmToken();
        toast.success('Android push is off for this device.');
      }
      await refresh();
      setBusy(false);
      return;
    }
    if (next) {
      const result = await enablePush(user.id);
      if (!result.ok) toast.error(result.error ?? 'Could not enable push notifications.');
      else toast.success('Push notifications are on.');
    } else {
      await disablePush();
      toast.success('Push notifications are off for this device.');
    }
    await refresh();
    setBusy(false);
  };

  const locked = state === 'checking' || state === 'blocked' || state === 'unsupported';
  const info = state === 'checking' ? null : STATUS[state];
  const nativeHint =
    state === 'on'
      ? 'Registered with Firebase on this device.'
      : state === 'unsubscribed'
        ? 'This device has a Firebase token but is not registered to your account.'
        : state === 'unsupported'
          ? 'Firebase has not issued a token on this device yet.'
          : state === 'blocked'
            ? 'The registration status could not be read.'
            : null;
  const Icon = info?.icon ?? BellRing;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Push notifications</CardTitle>
        <CardDescription className="text-sm">
          Alerts for new messages and calls on this device.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-3">
          <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <Label htmlFor="push-toggle" className="text-sm font-medium">
              {state === 'checking' ? 'Checking…' : info?.label}
            </Label>
            <p className="mt-0.5 text-xs text-muted-foreground text-pretty">
              {state === 'checking'
                ? 'Reading this device’s notification status.'
                : (isNativeApp() ? nativeHint : info?.hint)}
            </p>
          </div>
          {state === 'checking' ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
          ) : (
            <Switch
              id="push-toggle"
              checked={state === 'on'}
              disabled={busy || locked}
              onCheckedChange={(next) => void toggle(next)}
              aria-label="Push notifications"
            />
          )}
        </div>
      </CardContent>
    </Card>
  );
}
