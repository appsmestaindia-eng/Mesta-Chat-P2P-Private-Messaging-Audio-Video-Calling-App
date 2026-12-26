/**
 * The parts of the Android app (android/) that the page has to cooperate with:
 * notification actions and screen capture. Everything here is a no-op elsewhere.
 */

interface AndroidBridge {
  takeAction?: (kind: string) => string | null;
  startScreenShare?: () => void;
  stopScreenShare?: () => void;
  replyResult?: (conversationId: string, text: string, sent: boolean) => void;
  actionDone?: () => void;
  keepReply?: (payload: string) => void;
  chatActionDone?: (id: string) => void;
  keepChatAction?: (payload: string) => void;
  pageShown?: () => void;
  setOpenChat?: (conversationId: string) => void;
  setMutedChat?: (conversationId: string, until: number) => void;
  setCallActive?: (active: boolean) => void;
  callsShown?: () => void;
  takeShare?: () => string | null;
  readShare?: (index: number, offset: number) => string;
  clearShare?: () => void;
  beginShareFile?: (name: string, mime: string) => boolean;
  appendShareFile?: (base64: string) => boolean;
  openShareSheet?: (title: string, text: string) => boolean;
  pushStatus?: () => string;
  setPushUser?: (userId: string) => void;
  setDarkTheme?: (dark: boolean) => void;
}

export function bridge(): AndroidBridge | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { MestaNative?: AndroidBridge }).MestaNative ?? null;
}

export function hasNativeScreenShare(): boolean {
  return typeof bridge()?.startScreenShare === 'function';
}

/** Delivers tapped notification actions, including one that launched the app. */
export function onNativeAction(
  kind: 'reply' | 'call' | 'open' | 'chat',
  handler: (payload: Record<string, unknown>) => void,
): () => void {
  const take = () => {
    // Several replies can be waiting. The limit guards against a broken bridge.
    for (let i = 0; i < 20; i += 1) {
      const raw = bridge()?.takeAction?.(kind);
      if (!raw) return;
      try {
        handler(JSON.parse(raw) as Record<string, unknown>);
      } catch {
        // A malformed action is dropped.
      }
    }
  };
  window.addEventListener('mesta:native-action', take);
  take();
  return () => window.removeEventListener('mesta:native-action', take);
}

/** Tells the notification whether a reply typed into it was sent. */
export function reportReply(conversationId: string, text: string, sent: boolean): void {
  bridge()?.replyResult?.(conversationId, text, sent);
}

export function reportActionDone(): void {
  bridge()?.actionDone?.();
}

/** The chat on screen needs no notification; pass '' on leaving it. */
export function setOpenChat(conversationId: string): void {
  bridge()?.setOpenChat?.(conversationId);
}

export function setNativeMute(conversationId: string, until: string | null): void {
  bridge()?.setMutedChat?.(conversationId, until ? Date.parse(until) : 0);
}

/** Links this phone to the account the server sends to; '' on sign-out. */
export function setPushUser(userId: string): void {
  bridge()?.setPushUser?.(userId);
}

export function setNativeTheme(dark: boolean): void {
  bridge()?.setDarkTheme?.(dark);
}

/** The call list is on screen, so missed-call notifications can go. */
export function callsShown(): void {
  bridge()?.callsShown?.();
}

export function setCallActive(active: boolean): void {
  bridge()?.setCallActive?.(active);
}

export interface PushStatus {
  notifications: boolean;
  fullScreenCalls: boolean;
  batteryUnrestricted: boolean;
  token: boolean;
  /** Registered with OneSignal, which is what the server sends through. */
  oneSignal?: boolean;
  lastPushAt: number;
  lastPushType: string;
}

export function nativePushStatus(): PushStatus | null {
  try {
    const raw = bridge()?.pushStatus?.();
    return raw ? (JSON.parse(raw) as PushStatus) : null;
  } catch {
    return null;
  }
}

/** Android WebView has no getDisplayMedia, so build one from native frames. */
function nativeDisplayMedia(): Promise<MediaStream> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    let track: CanvasCaptureMediaStreamTrack | null = null;
    let stream: MediaStream | null = null;
    let latest: ImageBitmap | null = null;
    let decoding = false;
    let repaint = 0;

    const paint = () => {
      if (!context || !latest) return;
      context.drawImage(latest, 0, 0);
      track?.requestFrame();
    };

    const cleanup = () => {
      window.clearInterval(repaint);
      window.removeEventListener('mesta:screen-started', started);
      window.removeEventListener('mesta:screen-denied', denied);
      window.removeEventListener('mesta:screen-stopped', stopped);
      delete (window as unknown as { __mestaFrame?: unknown }).__mestaFrame;
    };

    const denied = () => {
      cleanup();
      reject(new Error('Screen sharing was cancelled.'));
    };

    const stopped = () => {
      cleanup();
      // track.stop() does not fire `ended`, and the call code listens for it.
      track?.dispatchEvent(new Event('ended'));
    };

    const started = () => {
      stream = canvas.captureStream(0);
      track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack;
      const stop = track.stop.bind(track);
      track.stop = () => {
        cleanup();
        stop();
        bridge()?.stopScreenShare?.();
      };
      // A still screen produces no new frames; repaint so late joiners see it.
      repaint = window.setInterval(paint, 500);
      resolve(stream);
    };

    (window as unknown as { __mestaFrame?: (data: string) => void }).__mestaFrame = (data) => {
      if (decoding) return;
      decoding = true;
      const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
      void createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }))
        .then((bitmap) => {
          latest?.close();
          latest = bitmap;
          if (canvas.width !== bitmap.width) canvas.width = bitmap.width;
          if (canvas.height !== bitmap.height) canvas.height = bitmap.height;
          paint();
        })
        .finally(() => {
          decoding = false;
        });
    };

    window.addEventListener('mesta:screen-started', started);
    window.addEventListener('mesta:screen-denied', denied);
    window.addEventListener('mesta:screen-stopped', stopped);
    bridge()?.startScreenShare?.();
  });
}

export function installAndroidApp(): void {
  if (!hasNativeScreenShare()) return;
  if (navigator.mediaDevices) navigator.mediaDevices.getDisplayMedia = nativeDisplayMedia;

  // Tapping a notification body opens its screen without reloading the app,
  // which would drop a live call.
  onNativeAction('open', ({ url }) => {
    if (typeof url !== 'string' || !url.startsWith('/') || url.startsWith('//')) return;
    // Wait until the router has mounted and is listening.
    window.setTimeout(() => {
      window.history.pushState(null, '', url);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, 500);
  });
}
