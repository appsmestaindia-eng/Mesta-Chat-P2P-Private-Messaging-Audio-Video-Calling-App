import { useEffect, useState } from 'react';
import { Download, Share, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import {
  getInstallEvent,
  isIos,
  isStandalone,
  promptInstall,
  subscribeInstall,
  subscribeInstalled,
} from '@/lib/installPrompt';
import type { InstallEvent } from '@/lib/installPrompt';
import { getPlatform } from '@/lib/platform';
import type { Platform } from '@/lib/platform';

/**
 * A persistent "Install app" affordance. It stays on screen while the app is
 * running in a browser tab, so switching from the website to the installed app
 * is always one tap away instead of buried in a browser menu.
 */
export function InstallAppButton({ hidden = false }: { hidden?: boolean }) {
  const [event, setEvent] = useState<InstallEvent | null>(getInstallEvent());
  const [installed, setInstalled] = useState(isStandalone());
  const [platform, setPlatform] = useState<Platform>(() => getPlatform());
  const [busy, setBusy] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => subscribeInstall(setEvent), []);
  useEffect(() => subscribeInstalled(() => setInstalled(true)), []);

  // A wrapper may inject its bridge after the first paint, and a PWA can be
  // installed while the tab stays open. Re-check rather than trusting the
  // value captured at mount.
  useEffect(() => {
    const recheck = () => setPlatform(getPlatform());
    recheck();
    window.addEventListener('pageshow', recheck);
    window.addEventListener('mesta:native-ready', recheck);
    document.addEventListener('visibilitychange', recheck);
    const timers = [250, 1000, 3000].map((ms) => window.setTimeout(recheck, ms));
    return () => {
      window.removeEventListener('pageshow', recheck);
      window.removeEventListener('mesta:native-ready', recheck);
      document.removeEventListener('visibilitychange', recheck);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  // Not rendered at all outside a plain browser tab — no CSS hiding, no
  // invisible node, nothing for a wrapper to reveal.
  if (hidden || installed || platform !== 'browser') return null;

  const ios = isIos();

  const install = async () => {
    if (ios || !event) {
      setHelpOpen(true);
      return;
    }
    setBusy(true);
    try {
      const outcome = await promptInstall();
      if (outcome === 'accepted') {
        setInstalled(true);
        toast.success('MestaChat is installing.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="fixed bottom-[calc(5rem+var(--inset-bottom))] right-3 z-40 md:bottom-[calc(1.5rem+var(--inset-bottom))] md:right-6">
        <Button
          size="sm"
          className="h-11 rounded-full px-4 shadow-lg"
          onClick={() => void install()}
          disabled={busy}
        >
          <Download className="mr-2 h-4 w-4" />
          {busy ? 'Opening…' : 'Install app'}
        </Button>
      </div>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-balance">
              <Smartphone className="h-5 w-5 shrink-0 text-primary" />
              Install MestaChat
            </DialogTitle>
            <DialogDescription className="text-pretty">
              Open MestaChat like an app — full screen, faster launch, and notifications that
              arrive even when the tab is closed.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3">
            {ios ? (
              <Share className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            ) : (
              <Download className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            )}
            <p className="text-pretty text-sm text-muted-foreground">
              {ios ? (
                <>
                  Tap the Share button in Safari, then choose{' '}
                  <span className="font-medium text-foreground">Add to Home Screen</span>.
                </>
              ) : (
                <>
                  Open your browser menu and choose{' '}
                  <span className="font-medium text-foreground">Install app</span> or{' '}
                  <span className="font-medium text-foreground">Add to Home screen</span>.
                </>
              )}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
