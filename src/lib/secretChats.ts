import { db } from '@/services/db';

const PBKDF2_ITERATIONS = 210_000;

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/** PBKDF2-SHA256 verifier. The raw PIN never leaves the device. */
export async function deriveVerifier(pin: string, saltHex: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: fromHex(saltHex) as unknown as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    key,
    256,
  );
  return toHex(bits);
}

export function newSalt(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface SecretSettings {
  tap_count: number;
  pin_verifier: string | null;
  pin_salt: string | null;
  biometric_enabled: boolean;
  lock_timeout: number;
}

export async function fetchSecretSettings(userId: string): Promise<SecretSettings> {
  const { data } = await db
    .from('secret_chat_settings')
    .select('tap_count, pin_verifier, pin_salt, biometric_enabled, lock_timeout')
    .eq('user_id', userId)
    .maybeSingle();
  return (
    (data as SecretSettings | null) ?? {
      tap_count: 3,
      pin_verifier: null,
      pin_salt: null,
      biometric_enabled: false,
      lock_timeout: 60000,
    }
  );
}

export async function saveSecretSettings(
  userId: string,
  patch: Partial<SecretSettings>,
): Promise<void> {
  const { error } = await db
    .from('secret_chat_settings')
    .upsert({ user_id: userId, ...patch }, { onConflict: 'user_id' });
  if (error) throw new Error(error.message);
}

export async function setSecretPin(userId: string, pin: string): Promise<void> {
  const salt = newSalt();
  const verifier = await deriveVerifier(pin, salt);
  await saveSecretSettings(userId, { pin_salt: salt, pin_verifier: verifier });
}

export async function verifySecretPin(userId: string, pin: string): Promise<boolean> {
  const settings = await fetchSecretSettings(userId);
  if (!settings.pin_verifier || !settings.pin_salt) return false;
  const candidate = await deriveVerifier(pin, settings.pin_salt);
  return candidate === settings.pin_verifier;
}

const secretKey = (userId: string) => `mesta:vault:${userId}`;

/** Last known vaulted chats, or null when this phone has never asked. */
export function readSecretConversationIds(userId: string): string[] | null {
  try {
    return JSON.parse(localStorage.getItem(secretKey(userId)) ?? 'null') as string[] | null;
  } catch {
    return null;
  }
}

export async function fetchSecretConversationIds(userId: string): Promise<string[]> {
  const { data, error } = await db
    .from('secret_chats')
    .select('conversation_id')
    .eq('user_id', userId);
  // A failed request must not make vaulted chats show up in the normal list.
  if (error) return readSecretConversationIds(userId) ?? [];
  const ids = ((data ?? []) as { conversation_id: string }[]).map((r) => r.conversation_id);
  try {
    localStorage.setItem(secretKey(userId), JSON.stringify(ids));
  } catch {
    // Storage blocked: the list then waits for the server each time.
  }
  return ids;
}

export async function addToSecretChats(userId: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await db
    .from('secret_chats')
    .upsert(
      ids.map((conversation_id) => ({ user_id: userId, conversation_id })),
      { onConflict: 'user_id,conversation_id' },
    );
  if (error) throw new Error(error.message);
}

export async function removeFromSecretChats(userId: string, id: string): Promise<void> {
  const { error } = await db
    .from('secret_chats')
    .delete()
    .eq('user_id', userId)
    .eq('conversation_id', id);
  if (error) throw new Error(error.message);
}

/** Progressive delay after repeated wrong PINs. */
const FAIL_KEY = (userId: string) => `mesta:secretfail:${userId}`;

export function readFailures(userId: string): number {
  return Number(window.localStorage.getItem(FAIL_KEY(userId)) ?? '0');
}

export function recordFailure(userId: string): number {
  const next = readFailures(userId) + 1;
  window.localStorage.setItem(FAIL_KEY(userId), String(next));
  return next;
}

export function clearFailures(userId: string): void {
  window.localStorage.removeItem(FAIL_KEY(userId));
}

export function delayFor(failures: number): number {
  if (failures < 3) return 0;
  return Math.min(30_000, 1000 * 2 ** (failures - 3));
}

export interface AuthStatus {
  failed_attempts: number;
  locked_until: string | null;
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  const { data } = await db.rpc('secret_auth_status');
  const row = Array.isArray(data) ? data[0] : data;
  return {
    failed_attempts: Number(row?.failed_attempts ?? 0),
    locked_until: (row?.locked_until as string | null) ?? null,
  };
}

export async function recordAuthFailure(): Promise<AuthStatus> {
  const { data } = await db.rpc('record_secret_auth_failure');
  const row = Array.isArray(data) ? data[0] : data;
  return {
    failed_attempts: Number(row?.failed_attempts ?? 0),
    locked_until: (row?.locked_until as string | null) ?? null,
  };
}

export async function clearAuthFailures(): Promise<void> {
  await db.rpc('clear_secret_auth_failures');
}

export function lockRemaining(lockedUntil: string | null): number {
  if (!lockedUntil) return 0;
  return Math.max(0, new Date(lockedUntil).getTime() - Date.now());
}

export function formatLockRemaining(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}
