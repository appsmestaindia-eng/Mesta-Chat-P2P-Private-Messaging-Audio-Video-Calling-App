/**
 * The `window.MestaNative` surface, in two independent halves.
 *
 * 1. Downloads — chunked hand-off of a Blob to native storage, so a large file
 *    never has to cross the bridge as one base64 string.
 * 2. Diagnostics — what the wrapper actually exposes, so a missing FCM bridge
 *    can be identified on the device instead of guessed at from a build log.
 */

const CHUNK_SIZE = 512 * 1024;

export type SaveOutcome =
  | { kind: 'native'; location: string }
  | { kind: 'failed'; message: string }
  | { kind: 'browser' };

interface DownloadBridge {
  beginDownload?: (filename: string, mime: string, size: number) => string | null;
  appendDownloadChunk?: (token: string, base64: string) => boolean;
  finishDownload?: (token: string) => string | null;
  abortDownload?: (token: string) => void;
  downloadAllowed?: () => boolean;
  askDownloadPermission?: () => void;
}

/** Android 9 and older ask the user once before a file can be saved. */
async function storageAllowed(bridge: DownloadBridge): Promise<boolean> {
  if (!bridge.downloadAllowed || !bridge.askDownloadPermission) return true;
  if (bridge.downloadAllowed()) return true;
  await new Promise<void>((resolve) => {
    window.addEventListener('mesta:storage-answer', () => resolve(), { once: true });
    bridge.askDownloadPermission!();
  });
  return bridge.downloadAllowed();
}

function downloadBridge(): DownloadBridge | null {
  const bridge = (window as unknown as { MestaNative?: DownloadBridge }).MestaNative;
  if (!bridge) return null;
  if (typeof bridge.beginDownload !== 'function') return null;
  if (typeof bridge.appendDownloadChunk !== 'function') return null;
  if (typeof bridge.finishDownload !== 'function') return null;
  if (typeof bridge.abortDownload !== 'function') return null;
  return bridge;
}

export function hasNativeDownload(): boolean {
  return downloadBridge() !== null;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

/**
 * Saves a Blob to the device. Uses the native chunked bridge when the wrapper
 * provides one, otherwise falls back to a normal browser download.
 */
export async function saveLocalBlob(
  blob: Blob,
  filename: string,
  mime: string,
  onProgress?: (sent: number, total: number) => void,
): Promise<SaveOutcome> {
  const bridge = downloadBridge();

  if (!bridge) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    return { kind: 'browser' };
  }

  if (!(await storageAllowed(bridge))) {
    return {
      kind: 'failed',
      message: 'Allow Storage for Mesta Chat in the phone settings to save files.',
    };
  }

  const token = bridge.beginDownload!(filename, mime, blob.size);
  if (!token) return { kind: 'failed', message: 'The device could not start the download.' };

  let sent = 0;
  for (let offset = 0; offset < blob.size; offset += CHUNK_SIZE) {
    const slice = blob.slice(offset, Math.min(offset + CHUNK_SIZE, blob.size));
    const bytes = new Uint8Array(await slice.arrayBuffer());
    if (!bridge.appendDownloadChunk!(token, toBase64(bytes))) {
      bridge.abortDownload!(token);
      return { kind: 'failed', message: 'The file could not be saved. Check the free space on this phone.' };
    }
    sent += bytes.length;
    onProgress?.(sent, blob.size);
  }

  const result = bridge.finishDownload!(token);
  if (!result) return { kind: 'failed', message: 'The device did not report where the file was saved.' };
  if (result.startsWith('error:')) return { kind: 'failed', message: result.slice('error:'.length).trim() || 'The file could not be saved.' };
  return { kind: 'native', location: result };
}

/* ------------------------------------------------------------------ */
/* Diagnostics                                                         */
/* ------------------------------------------------------------------ */

export type BridgeMethod = {
  name: string;
  present: boolean;
  type: string;
  sample?: string;
};

export type BridgeCandidate = {
  global: string;
  present: boolean;
  type: string;
  methods: BridgeMethod[];
};

export type BridgeReport = {
  userAgent: string;
  href: string;
  contract: BridgeCandidate;
  candidates: BridgeCandidate[];
  discovered: BridgeCandidate[];
  webPush: {
    serviceWorker: boolean;
    pushManager: boolean;
    notification: boolean;
    permission: string;
    subscription: boolean;
  };
  displayMode: { standalone: boolean; fullscreen: boolean };
};

/** The exact surface `src/lib/fcm.ts` needs. */
export const BRIDGE_CONTRACT = [
  'getFcmToken',
  'deleteFcmToken',
  'requestNotificationPermission',
  'getDeviceId',
  'getAppId',
  'getAppVersion',
] as const;

/** Globals known wrappers register. Absence of all of them is the finding. */
const CANDIDATE_GLOBALS = [
  'MestaNative',
  'Android',
  'AndroidBridge',
  'WebToApp',
  'webtoapp',
  'WTApp',
  'WTBridge',
  'Capacitor',
  'ReactNativeWebView',
  'webkit',
] as const;

function mask(value: string): string {
  if (value.length <= 16) return value;
  return `${value.slice(0, 10)}…(${value.length} chars)`;
}

function safeCall(fn: () => unknown): string {
  try {
    const value = fn();
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (typeof value === 'string') return mask(value);
    if (typeof value === 'boolean' || typeof value === 'number') return String(value);
    return typeof value;
  } catch (err) {
    return `threw: ${err instanceof Error ? err.message : String(err)}`;
  }
}

function describe(global: string, value: unknown): BridgeCandidate {
  const type = value === null ? 'null' : typeof value;
  if (value === null || value === undefined || (type !== 'object' && type !== 'function')) {
    return { global, present: value !== undefined, type, methods: [] };
  }

  const target = value as Record<string, unknown>;
  const names = new Set<string>(BRIDGE_CONTRACT);
  for (const key of Object.keys(target)) {
    if (/token|bridge|native|device|app|version|permission/i.test(key)) names.add(key);
  }

  const methods: BridgeMethod[] = [...names].map((name) => {
    let member: unknown;
    try {
      member = target[name];
    } catch {
      return { name, present: false, type: 'unreadable' };
    }
    const memberType = typeof member;
    const present = member !== undefined && member !== null;
    return {
      name,
      present,
      type: memberType,
      sample: memberType === 'function' ? safeCall(() => (member as () => unknown)()) : undefined,
    };
  });

  return { global, present: true, type, methods };
}

/**
 * Bounded scan for bridge-like globals the builder may have named something we
 * did not guess. Only objects exposing at least one function whose name looks
 * bridge-related are reported, so the list stays short enough to read.
 */
function discover(): BridgeCandidate[] {
  const found: BridgeCandidate[] = [];
  let keys: string[];
  try {
    keys = Object.keys(window);
  } catch {
    return found;
  }

  for (const key of keys.slice(0, 400)) {
    if ((CANDIDATE_GLOBALS as readonly string[]).includes(key)) continue;
    let value: unknown;
    try {
      value = (window as unknown as Record<string, unknown>)[key];
    } catch {
      continue;
    }
    if (!value || typeof value !== 'object') continue;

    let names: string[];
    try {
      names = Object.keys(value as Record<string, unknown>);
    } catch {
      continue;
    }
    const bridgeLike = names.filter((name) => {
      if (!/token|bridge|native|device|appversion|fcm|push/i.test(name)) return false;
      try {
        return typeof (value as Record<string, unknown>)[name] === 'function';
      } catch {
        return false;
      }
    });
    if (bridgeLike.length === 0) continue;

    found.push({
      global: key,
      present: true,
      type: 'object',
      methods: bridgeLike.slice(0, 12).map((name) => ({
        name,
        present: true,
        type: 'function',
        sample: safeCall(() => ((value as Record<string, unknown>)[name] as () => unknown)()),
      })),
    });
  }

  return found;
}

export function inspectNativeBridge(): BridgeReport {
  const win = window as unknown as Record<string, unknown>;
  const nav = navigator as Navigator & { standalone?: boolean };

  const candidates = CANDIDATE_GLOBALS.map((name) => describe(name, win[name]));
  const contract = describe('MestaNative', win.MestaNative);

  const media = (query: string) => {
    try {
      return window.matchMedia?.(query)?.matches === true;
    } catch {
      return false;
    }
  };

  return {
    userAgent: navigator.userAgent,
    href: window.location.href,
    contract,
    candidates,
    discovered: discover(),
    webPush: {
      serviceWorker: 'serviceWorker' in navigator,
      pushManager: 'PushManager' in window,
      notification: 'Notification' in window,
      permission: 'Notification' in window ? Notification.permission : 'unsupported',
      subscription: false,
    },
    displayMode: {
      standalone: media('(display-mode: standalone)') || nav.standalone === true,
      fullscreen: media('(display-mode: fullscreen)'),
    },
  };
}

/* ------------------------------------------------------------------ */
/* WebToApp's own JavaScript API                                       */
/* ------------------------------------------------------------------ */

/**
 * webtoapp.design does not register a `MestaNative` object. It injects a set of
 * global functions after page load instead. These are the ones documented at
 * webtoapp.design/blog/documentation that matter for push.
 */
export type WebToAppApi = {
  getAppPlatform: string;
  executeWhenAppReady: boolean;
  getNotificationToken: boolean;
  notificationPermissionsGranted: boolean;
  requestNotificationPermissions: boolean;
  oneSignalLogin: boolean;
  oneSignalLogout: boolean;
};

export function inspectWebToApp(): WebToAppApi {
  const win = window as unknown as Record<string, unknown>;
  const has = (name: string) => typeof win[name] === 'function';

  let platform = 'absent';
  if (has('getAppPlatform')) {
    try {
      const value = (win.getAppPlatform as () => unknown)();
      platform = value === null ? 'null (browser)' : String(value);
    } catch (err) {
      platform = `threw: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  return {
    getAppPlatform: platform,
    executeWhenAppReady: has('executeWhenAppReady'),
    getNotificationToken: has('getNotificationToken'),
    notificationPermissionsGranted: has('notificationPermissionsGranted'),
    requestNotificationPermissions: has('requestNotificationPermissions'),
    oneSignalLogin: has('oneSignalLogin'),
    oneSignalLogout: has('oneSignalLogout'),
  };
}

export type TokenProbe =
  | { kind: 'unavailable'; reason: string }
  | { kind: 'token'; preview: string; length: number }
  | { kind: 'error'; message: string };

/**
 * Calls `getNotificationToken()` and reports only a masked preview.
 *
 * This is a read: it does not register anything and does not touch the
 * notification pipeline. It answers whether a token is obtainable at all.
 */
export async function probeWebToAppToken(): Promise<TokenProbe> {
  const win = window as unknown as Record<string, unknown>;
  if (typeof win.getNotificationToken !== 'function') {
    return { kind: 'unavailable', reason: 'getNotificationToken is not defined in this build.' };
  }
  try {
    const result = (await (win.getNotificationToken as () => Promise<unknown>)()) as {
      token?: unknown;
    };
    const token = typeof result?.token === 'string' ? result.token : '';
    if (!token) return { kind: 'error', message: 'The call returned no token.' };
    return { kind: 'token', preview: mask(token), length: token.length };
  } catch (err) {
    return { kind: 'error', message: err instanceof Error ? err.message : String(err) };
  }
}

/** True only when every method the FCM contract needs is callable. */
export function bridgeSatisfiesContract(report: BridgeReport): boolean {
  return BRIDGE_CONTRACT.every((name) => {
    const method = report.contract.methods.find((m) => m.name === name);
    return method?.present === true && method.type === 'function';
  });
}
