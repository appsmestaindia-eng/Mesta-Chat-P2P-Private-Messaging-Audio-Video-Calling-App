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

export async function deviceAuthSupported(): Promise<boolean> {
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
  const stored = window.localStorage.getItem(KEY(userId));
  if (!stored) return false;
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
