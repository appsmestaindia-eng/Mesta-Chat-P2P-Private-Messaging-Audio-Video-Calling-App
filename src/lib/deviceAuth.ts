import { supabase } from '@/db/supabase';
import { LOCKOUT_MS } from '@/lib/appLock';

const KEY = (userId: string) => `mesta:webauthn:${userId}`;

function toB64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64Url(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded.padEnd(Math.ceil(padded.length / 4) * 4, '='));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * The Android shell exposes BiometricPrompt through a JS bridge. WebAuthn's
 * platform authenticator is unreliable inside a WebView, so the bridge is tried
 * first and WebAuthn is the fallback for browsers.
 *
 * The bridge contract is deliberately tolerant: a method may return a boolean,
 * a status string, or a JSON object, and any of those is accepted.
 */
type NativeBridge = {
  biometricReady?: () => boolean;
  startBiometric?: () => void;
  authenticateBiometric?: () => unknown;
  biometricPrompt?: () => unknown;
  promptBiometric?: () => unknown;
};

function nativeBridge(): NativeBridge | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { AndroidApp?: NativeBridge; MestaNative?: NativeBridge };
  return win.AndroidApp ?? win.MestaNative ?? null;
}

function bridgeMethod(bridge: NativeBridge): (() => unknown) | null {
  return bridge.authenticateBiometric ?? bridge.biometricPrompt ?? bridge.promptBiometric ?? null;
}

let nativePromptOpen = false;

/** The system prompt can briefly hide the page; that must not count as leaving. */
export function isBiometricPromptOpen(): boolean {
  return nativePromptOpen;
}

/** Our Android app answers with an event, so the page never freezes meanwhile. */
function promptAndroid(bridge: NativeBridge): Promise<boolean> {
  return new Promise((resolve) => {
    nativePromptOpen = true;
    const finish = (ok: boolean) => {
      window.clearTimeout(timer);
      window.removeEventListener('mesta:biometric-ok', succeeded);
      window.removeEventListener('mesta:biometric-failed', failed);
      // Outlives the visibility events queued behind the prompt.
      window.setTimeout(() => {
        nativePromptOpen = false;
      }, 500);
      resolve(ok);
    };
    const succeeded = () => finish(true);
    const failed = () => finish(false);
    const timer = window.setTimeout(failed, 60_000);
    window.addEventListener('mesta:biometric-ok', succeeded);
    window.addEventListener('mesta:biometric-failed', failed);
    bridge.startBiometric?.();
  });
}

export function nativeBiometricAvailable(): boolean {
  const bridge = nativeBridge();
  if (bridge?.startBiometric) return bridge.biometricReady?.() === true;
  return Boolean(bridge && bridgeMethod(bridge));
}

/** Returns null when no native bridge answered, so the caller can fall back. */
async function runNativeBiometric(): Promise<boolean | null> {
  const bridge = nativeBridge();
  if (!bridge) return null;
  if (bridge.startBiometric) {
    return bridge.biometricReady?.() === true ? promptAndroid(bridge) : false;
  }
  const method = bridgeMethod(bridge);
  if (!method) return null;
  try {
    const result = await method.call(bridge);
    if (typeof result === 'boolean') return result;
    if (typeof result === 'string') {
      const value = result.trim().toLowerCase();
      if (['true', 'success', 'ok', 'authenticated'].includes(value)) return true;
      if (['false', 'fail', 'failed', 'cancel', 'cancelled', 'canceled'].includes(value)) return false;
      try {
        const parsed = JSON.parse(result) as { success?: boolean };
        if (typeof parsed?.success === 'boolean') return parsed.success;
      } catch {
        // Not JSON — treat as no answer.
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function deviceAuthSupported(): Promise<boolean> {
  if (nativeBiometricAvailable()) return true;
  if (typeof window === 'undefined' || !window.PublicKeyCredential) return false;
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function hasDeviceAuth(userId: string): boolean {
  try {
    return Boolean(window.localStorage.getItem(KEY(userId)));
  } catch {
    return false;
  }
}

export function removeDeviceAuth(userId: string): void {
  window.localStorage.removeItem(KEY(userId));
}

export async function enrollDeviceAuth(
  userId: string,
  username: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!(await deviceAuthSupported())) {
    return { ok: false, error: 'This device has no fingerprint or face unlock available.' };
  }
  // The native shell owns the credential; there is nothing to enrol in the web
  // layer, so record the enrolment and let BiometricPrompt verify later.
  if (nativeBiometricAvailable()) {
    window.localStorage.setItem(KEY(userId), 'native');
    return { ok: true };
  }
  try {
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: 'MestaChat' },
        user: {
          id: new TextEncoder().encode(userId),
          name: username || userId,
          displayName: username || 'MestaChat',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60_000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;
    if (!credential) return { ok: false, error: 'Enrolment was cancelled.' };
    window.localStorage.setItem(KEY(userId), toB64Url(credential.rawId));
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not enrol this device.' };
  }
}

export async function verifyDeviceAuth(userId: string): Promise<boolean> {
  // Native BiometricPrompt first — fingerprint or face, whichever the device
  // enrolled. A null answer means no bridge, so WebAuthn takes over.
  const native = await runNativeBiometric();
  if (native !== null) return native;

  const stored = window.localStorage.getItem(KEY(userId));
  if (!stored || stored === 'native') return false;
  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ type: 'public-key', id: fromB64Url(stored) }],
        userVerification: 'required',
        timeout: 60_000,
      },
    });
    return Boolean(assertion);
  } catch {
    return false;
  }
}

export async function fetchServerLockout(userId: string): Promise<number | null> {
  const { data } = await supabase
    .from('security_logs')
    .select('metadata, created_at')
    .eq('user_id', userId)
    .eq('event_type', 'lockout')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  const until = (data?.metadata as { until?: string } | null)?.until;
  if (!until) return null;
  const ms = new Date(until).getTime() - Date.now();
  return ms > 0 ? ms : null;
}

export async function recordServerLockout(userId: string): Promise<void> {
  await supabase.from('security_logs').insert({
    user_id: userId,
    event_type: 'lockout',
    severity: 'warning',
    metadata: { until: new Date(Date.now() + LOCKOUT_MS).toISOString(), reason: 'pin_attempts' },
  });
}
