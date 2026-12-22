import { isNativeApp } from '@/lib/platform';

export type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

let deferred: InstallEvent | null = null;
const subscribers = new Set<(event: InstallEvent | null) => void>();
const installedSubscribers = new Set<() => void>();

function publish(event: InstallEvent | null) {
  deferred = event;
  subscribers.forEach((fn) => fn(event));
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    // Inside the native wrapper the prompt is meaningless: the app is already
    // installed. Swallow it so no install UI can be triggered from it.
    event.preventDefault();
    if (isNativeApp()) return;
    publish(event as InstallEvent);
  });
  window.addEventListener('appinstalled', () => {
    publish(null);
    installedSubscribers.forEach((fn) => fn());
  });
}

export function getInstallEvent(): InstallEvent | null {
  return deferred;
}

export function subscribeInstall(fn: (event: InstallEvent | null) => void): () => void {
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}

export function subscribeInstalled(fn: () => void): () => void {
  installedSubscribers.add(fn);
  return () => {
    installedSubscribers.delete(fn);
  };
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const media = window.matchMedia('(display-mode: standalone)').matches;
  const ios = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return media || ios;
}

export function isIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

/**
 * Opens the browser's install prompt. Returns `unavailable` when the browser
 * has not offered one — the caller should show manual instructions instead.
 */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const event = deferred;
  if (!event) return 'unavailable';
  try {
    await event.prompt();
    const choice = await event.userChoice;
    publish(null);
    return choice.outcome;
  } catch {
    publish(null);
    return 'dismissed';
  }
}
