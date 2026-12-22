import { useEffect, useState } from 'react';
import { BellRing, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import { currentSubscription, enablePush, notificationPermission, pushSupported } from '@/lib/push';
import { toast } from 'sonner';

const DISMISS_KEY = 'mesta:notif-prompt-dismissed';
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;
const SHOW_DELAY_MS = 2500;

function snoozed(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const at = Number(raw);
    return Number.isFinite(at) && Date.now() - at < SNOOZE_MS;
  } catch {
    return false;
  }
}

/**
 * True while the first-run prompt is still the thing that should ask. The chat
 * list banner uses this so the two never appear at the same time.
 */
export function notificationPromptPending(): boolean {
  if (!pushSupported()) return false;
  if (notificationPermission() !== 'default') return false;
  return !snoozed();
}

/**
 * Asks for notification permission at a moment the user can act on it.
 *
 * Browsers only show the permission dialog in response to a gesture, so this
 * cannot fire on load — it waits for the app to settle, then offers a button.
 * A "Not now" answer is remembered for a week so the prompt never nags.
 */
export function NotificationPrompt() {
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    if (!pushSupported()) return;
    if (notificationPermission() !== 'default') return;
    if (snoozed()) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (!cancelled) setOpen(true);
    }, SHOW_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [user]);

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* private mode — the prompt simply reappears next session */
    }
    setOpen(false);
  };

  const activate = async () => {
    if (!user) return;
    setBusy(true);
    setError(null);
    const result = await enablePush(user.id);
    setBusy(false);
    if (result.ok) {
      setOpen(false);
      toast.success('Notifications are on. You will be alerted when MestaChat is closed.');
      return;
    }
    // A denied permission cannot be re-requested from the page.
    if (notificationPermission() === 'denied') {
      setError(
        'Notifications are blocked for this site. Allow them in your browser settings, then reload.',
      );
      return;
    }
    setError(result.error ?? 'Notifications could not be enabled.');
  };

  // A granted permission with no subscription means the device silently lost
  // its endpoint; the banner on the chat list repairs that case.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void currentSubscription().then((sub) => {
      if (!cancelled && sub) setOpen(false);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const body = (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3 rounded-lg bg-muted p-3">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="text-xs text-muted-foreground">
          Notifications carry no message content and no encryption keys. Only the sender name and a
          generic alert are sent to the push service.
        </p>
      </div>
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-col gap-2">
        <Button onClick={() => void activate()} disabled={busy} className="h-11 w-full">
          {busy ? 'Enabling…' : 'Allow notifications'}
        </Button>
        <Button variant="ghost" onClick={dismiss} disabled={busy} className="h-11 w-full">
          Not now
        </Button>
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={(next) => (next ? setOpen(true) : dismiss())}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-6">
          <SheetHeader className="text-left">
            <SheetTitle className="flex items-center gap-2">
              <BellRing className="h-5 w-5 text-primary" />
              Turn on notifications
            </SheetTitle>
            <SheetDescription>
              Get alerted to new messages and calls even when MestaChat is closed.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-4">{body}</div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : dismiss())}>
      <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BellRing className="h-5 w-5 text-primary" />
            Turn on notifications
          </DialogTitle>
          <DialogDescription>
            Get alerted to new messages and calls even when MestaChat is closed.
          </DialogDescription>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}
