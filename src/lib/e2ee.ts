import { supabase } from '@/db/supabase';
import { db } from '@/services/db';
import type { Json } from '@/types/database.types';
import * as C from './crypto';
import {
  archiveOldIdentity,
  clearDeviceIdentity,
  loadArchivedIdentity,
  loadDeviceIdentity,
  saveDeviceIdentity,
  type DeviceIdentity,
} from './keyStore';

let identity: DeviceIdentity | null = null;
/** Read from this phone at start; `ensureDevice` then confirms it. */
let deviceOpened: DeviceIdentity | null = null;
const keyCache = new Map<string, CryptoKey>();
/** Dedupes concurrent key loads so N parallel decrypts share one round trip. */
const keyInflight = new Map<string, Promise<CryptoKey | null>>();
/** Conversations whose key envelopes are known to be current for this session. */
const distributedAt = new Map<string, number>();
/** How long a completed distribution is trusted before a background re-check. */
const DISTRIBUTION_TTL_MS = 5 * 60 * 1000;

function deviceLabel(): string {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return 'iOS device';
  if (/Android/.test(ua)) return 'Android device';
  if (/Macintosh/.test(ua)) return 'Mac browser';
  if (/Windows/.test(ua)) return 'Windows browser';
  return 'Web browser';
}

/** Loads (or creates) this browser's device key pair and registers its public half. */
export async function ensureDevice(userId: string): Promise<DeviceIdentity> {
  if (identity && identity.userId === userId) return identity;

  let stored = await loadDeviceIdentity();
  if (stored && stored.userId !== userId) {
    await archiveOldIdentity(stored);
    await clearDeviceIdentity();
    stored = null;
  }
  if (!stored) {
    stored = await loadArchivedIdentity(userId);
    if (stored) await saveDeviceIdentity(stored);
  }

  const registered = Boolean(stored);
  if (!stored) {
    const { pair, publicJwk, privateJwk } = await C.generateDeviceKeyPair();
    stored = { userId, deviceId: crypto.randomUUID(), pair, publicJwk, privateJwk };
    await saveDeviceIdentity(stored);
  }

  const device = stored;
  const register = async () => {
    const { error } = await supabase.from('devices').upsert(
      {
        id: device.deviceId,
        user_id: userId,
        label: deviceLabel(),
        public_key: device.publicJwk as unknown as NonNullable<Json>,
        last_active_at: new Date().toISOString(),
      },
      { onConflict: 'id' },
    );
    if (error) console.error('device registration failed', error.message);
    return !error;
  };
  // Nobody can pass a chat key to a device the server does not know, so a slow
  // start or a dropped connection must not be the end of it.
  const registerAgain = async () => {
    for (const delay of [1000, 3000, 8000, 20_000, 60_000]) {
      await new Promise((resolve) => setTimeout(resolve, delay));
      if (await register()) return;
    }
  };
  // A new device must be known before keys can be wrapped for it. A known one
  // only refreshes its entry, which nothing has to wait for.
  const first = register().then((done) => {
    if (!done) void registerAgain();
  });
  if (!registered) await first;

  identity = stored;
  return stored;
}

/** Opens this phone's saved keys without the network. False when it has none. */
export async function openDevice(userId: string): Promise<boolean> {
  if (identity?.userId === userId) return true;
  const stored = await loadDeviceIdentity().catch(() => null);
  if (!stored || stored.userId !== userId) return false;
  deviceOpened = stored;
  return true;
}

export function currentIdentity(): DeviceIdentity | null {
  return identity;
}

export async function deviceFingerprint(): Promise<string | null> {
  if (!identity) return null;
  return C.keyFingerprint(identity.publicJwk);
}

async function requireIdentity(): Promise<DeviceIdentity> {
  const current = identity ?? deviceOpened;
  if (!current) throw new Error('Encryption device is not ready yet.');
  return current;
}

/** Wraps the conversation key for every member device that does not have an envelope yet. */
export async function distributeConversationKey(
  conversationId: string,
  key: CryptoKey,
  force = false,
): Promise<void> {
  const me = await requireIdentity();

  const { data: members } = await supabase
    .from('conversation_members')
    .select('user_id')
    .eq('conversation_id', conversationId);

  const userIds = (members ?? []).map((m) => m.user_id);
  if (!userIds.length) return;

  const { data: devices } = await supabase
    .from('device_public_keys')
    .select('id, user_id, public_key')
    .in('user_id', userIds);

  const { data: existing } = await supabase
    .from('conversation_keys')
    .select('device_id')
    .eq('conversation_id', conversationId);

  const covered = new Set(force ? [] : (existing ?? []).map((row) => row.device_id));
  const rows: KeyRow[] = [];

  for (const device of devices ?? []) {
    if (!device.id || !device.user_id || covered.has(device.id)) continue;
    try {
      const peerPublic = await C.importPublicKey(device.public_key as unknown as JsonWebKey);
      const kek = await C.deriveKek(me.pair.privateKey, peerPublic, conversationId);
      const { wrapped, iv } = await C.wrapConversationKey(kek, key);
      rows.push({
        conversation_id: conversationId,
        user_id: device.user_id,
        device_id: device.id,
        sender_device_id: me.deviceId,
        wrapped_key: wrapped,
        iv: iv,
      });
    } catch (err) {
      console.error(`Failed to wrap key for device ${device.id}:`, err);
    }
  }

  if (rows.length) {
    await insertKeys(rows);
  }
}

interface KeyRow {
  conversation_id: string;
  user_id: string;
  device_id: string;
  sender_device_id: string;
  wrapped_key: string;
  iv: string;
}

/** Two devices can fill the same gap at once; the first one counts. */
async function insertKeys(rows: KeyRow[]): Promise<void> {
  const { error } = await supabase
    .from('conversation_keys')
    .upsert(rows, { onConflict: 'conversation_id,device_id', ignoreDuplicates: true });
  if (error) console.error('key distribution failed', error.message);
}

let sharing = false;

/**
 * Passes on chat keys this device holds to member devices that lack them, such
 * as the website after someone signed in there with the account of their phone.
 */
export async function shareMissingKeys(): Promise<void> {
  const me = identity;
  if (!me || sharing) return;
  sharing = true;
  try {
    const { data } = await db.rpc('missing_conversation_keys', { p_device_id: me.deviceId });
    const gaps = (data ?? []) as {
      conversation_id: string;
      user_id: string;
      device_id: string;
      public_key: JsonWebKey;
      wrapped_key: string;
      iv: string;
      sender_public_key: JsonWebKey;
    }[];
    const keys = new Map<string, Promise<CryptoKey>>();
    const rows: KeyRow[] = [];
    for (const gap of gaps) {
      const id = gap.conversation_id;
      try {
        // The server's current key, never an older one still in memory.
        let key = keys.get(id);
        if (!key) {
          key = unwrap(me, id, { ...gap, public_key: gap.sender_public_key });
          keys.set(id, key);
        }
        const kek = await C.deriveKek(me.pair.privateKey, await C.importPublicKey(gap.public_key), id);
        const { wrapped, iv } = await C.wrapConversationKey(kek, await key);
        rows.push({
          conversation_id: id,
          user_id: gap.user_id,
          device_id: gap.device_id,
          sender_device_id: me.deviceId,
          wrapped_key: wrapped,
          iv,
        });
      } catch {
        // This device cannot open or wrap that one; another device may.
      }
    }
    if (rows.length) await insertKeys(rows);
  } catch {
    // Tried again soon.
  } finally {
    sharing = false;
  }
}

/** Runs now, whenever the app comes to the front, and while it is in use. */
export function keepSharingKeys(): () => void {
  const run = () => {
    if (document.visibilityState === 'visible' && navigator.onLine) void shareMissingKeys();
  };
  run();
  const timer = window.setInterval(run, 15_000);
  document.addEventListener('visibilitychange', run);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', run);
  };
}

const GAP_FILL_INTERVAL_MS = 60_000;

/**
 * Wraps the conversation key for any member device that does not have a row yet.
 * Throttled per conversation so a busy chat does not re-scan on every message.
 */
async function fillKeyGaps(conversationId: string, key: CryptoKey): Promise<void> {
  const last = distributedAt.get(conversationId) ?? 0;
  if (Date.now() - last < GAP_FILL_INTERVAL_MS) return;
  distributedAt.set(conversationId, Date.now());
  try {
    await distributeConversationKey(conversationId, key);
  } catch (error) {
    console.error('key gap fill failed', error);
  }
}

/**
 * Watches for a key row addressed to this device. A device that joined a group
 * after the key was created has no row until another member's device wraps it,
 * so the chat subscribes here and retries decryption when the row lands.
 * Returns an unsubscribe function.
 */
export function subscribeConversationKey(
  conversationId: string,
  onKeyAvailable: () => void,
): () => void {
  const channel = supabase
    .channel(`conv-key:${conversationId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'conversation_keys',
        filter: `conversation_id=eq.${conversationId}`,
      },
      () => {
        // The row may belong to another device; clearing the cache makes the
        // next lookup re-read the table and pick up our own row if it exists.
        keyCache.delete(conversationId);
        forgetWrapped(conversationId);
        onKeyAvailable();
      },
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

/**
 * Returns the conversation key for this device. Creates and distributes a fresh
 * key when the conversation has none yet. Returns null while waiting for another
 * member's device to wrap the key for this device.
 */
export async function getConversationKey(conversationId: string): Promise<CryptoKey | null> {
  const cached = keyCache.get(conversationId);
  if (cached) {
    // A cached key still has to be shared with member devices that registered
    // after it was created. Without this, a sender whose key is already in
    // memory never fills the gap, and those devices wait forever.
    void fillKeyGaps(conversationId, cached);
    return cached;
  }

  const pending = keyInflight.get(conversationId);
  if (pending) return pending;

  const load = loadConversationKey(conversationId).finally(() => {
    keyInflight.delete(conversationId);
  });
  keyInflight.set(conversationId, load);
  return load;
}

/**
 * The conversation key exactly as the server stores it: wrapped for this
 * device. Only the private key in this phone's key store can open it.
 */
interface WrappedKey {
  wrapped_key: string;
  iv: string;
  public_key: JsonWebKey;
}

/** Running comparisons between the saved key and the server's. */
const keyChecks = new Map<string, Promise<void>>();
const WRAPPED_PREFIX = 'mesta:wrapped-key:';

function readWrapped(deviceId: string, conversationId: string): WrappedKey | null {
  try {
    const raw = localStorage.getItem(`${WRAPPED_PREFIX}${conversationId}:${deviceId}`);
    return raw ? (JSON.parse(raw) as WrappedKey) : null;
  } catch {
    return null;
  }
}

function writeWrapped(deviceId: string, conversationId: string, value: WrappedKey): void {
  try {
    localStorage.setItem(`${WRAPPED_PREFIX}${conversationId}:${deviceId}`, JSON.stringify(value));
  } catch {
    // Storage blocked: the key is fetched each time instead.
  }
}

function forgetWrapped(conversationId: string): void {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(`${WRAPPED_PREFIX}${conversationId}:`)) localStorage.removeItem(key);
    }
  } catch {
    // Nothing saved.
  }
}

async function unwrap(
  me: DeviceIdentity,
  conversationId: string,
  value: WrappedKey,
): Promise<CryptoKey> {
  const peerPublic = await C.importPublicKey(value.public_key);
  const kek = await C.deriveKek(me.pair.privateKey, peerPublic, conversationId);
  return C.unwrapConversationKey(kek, value.wrapped_key, value.iv);
}

/** Replaces the saved key when it was rotated on another device. */
async function confirmKey(
  me: DeviceIdentity,
  conversationId: string,
  saved: WrappedKey,
): Promise<void> {
  const { data, error } = await supabase
    .from('conversation_keys')
    .select('wrapped_key')
    .eq('conversation_id', conversationId)
    .eq('device_id', me.deviceId)
    .maybeSingle();
  if (error) return;
  if (data?.wrapped_key === saved.wrapped_key) {
    const key = keyCache.get(conversationId);
    if (key) void fillKeyGaps(conversationId, key);
    return;
  }
  keyCache.delete(conversationId);
  forgetWrapped(conversationId);
  await loadConversationKey(conversationId);
}

async function loadConversationKey(conversationId: string): Promise<CryptoKey | null> {
  const me = await requireIdentity();

  // Open the copy saved on this phone first, so chats are readable at once,
  // and compare it with the server in the background.
  const saved = readWrapped(me.deviceId, conversationId);
  if (saved) {
    try {
      const key = await unwrap(me, conversationId, saved);
      keyCache.set(conversationId, key);
      const check = confirmKey(me, conversationId, saved).finally(() =>
        keyChecks.delete(conversationId),
      );
      keyChecks.set(conversationId, check);
      return key;
    } catch {
      forgetWrapped(conversationId);
    }
  }

  const { data: mine } = await supabase
    .from('conversation_keys')
    .select('wrapped_key, iv, sender_device_id')
    .eq('conversation_id', conversationId)
    .eq('device_id', me.deviceId)
    .maybeSingle();

  if (mine?.sender_device_id) {
    const { data: senderDevice } = await supabase
      .from('device_public_keys')
      .select('public_key')
      .eq('id', mine.sender_device_id)
      .maybeSingle();

    if (senderDevice) {
      try {
        const wrapped: WrappedKey = {
          wrapped_key: mine.wrapped_key,
          iv: mine.iv,
          public_key: senderDevice.public_key as unknown as JsonWebKey,
        };
        const key = await unwrap(me, conversationId, wrapped);
        keyCache.set(conversationId, key);
        writeWrapped(me.deviceId, conversationId, wrapped);
        // This device holds the key, so it is the one that can wrap it for a
        // device that joined later. Without this, a member added after the key
        // was created never received a row and waited forever.
        void fillKeyGaps(conversationId, key);
        return key;
      } catch (error) {
        console.error('conversation key unwrap failed', error);
      }
    }
  }

  const { count } = await supabase
    .from('conversation_keys')
    .select('device_id', { count: 'exact', head: true })
    .eq('conversation_id', conversationId);

  if (!count) {
    const key = await C.generateConversationKey();
    keyCache.set(conversationId, key);
    await distributeConversationKey(conversationId, key);
    return key;
  }

  return null;
}

/** Rotates the conversation key and re-wraps it for every member device. */
export async function rotateConversationKey(conversationId: string): Promise<CryptoKey> {
  const key = await C.generateConversationKey();
  keyCache.set(conversationId, key);
  forgetWrapped(conversationId);
  distributedAt.delete(conversationId);
  // Wrap the new key for every device first, then drop the rows that predate
  // this rotation. The old order deleted everything before wrapping, so a
  // failure mid-distribution left every device with no key at all.
  const startedAt = new Date().toISOString();
  await distributeConversationKey(conversationId, key, true);
  await supabase
    .from('conversation_keys')
    .delete()
    .eq('conversation_id', conversationId)
    .lt('created_at', startedAt);
  // Devices that still had an old row could not get the new key above.
  await distributeConversationKey(conversationId, key);
  return key;
}

export function forgetConversationKey(conversationId: string): void {
  keyCache.delete(conversationId);
  forgetWrapped(conversationId);
  keyInflight.delete(conversationId);
  distributedAt.delete(conversationId);
}

/**
 * Wraps the conversation key for any member device that does not have an envelope
 * yet. This costs three sequential queries plus one ECDH derivation per new device,
 * so it must never sit in front of a send. The first send in a conversation awaits
 * it (the receiver needs the envelope to decrypt that first message); every later
 * send trusts the result and only re-checks in the background once the TTL lapses.
 */
async function ensureKeyDistributed(conversationId: string, key: CryptoKey): Promise<void> {
  const last = distributedAt.get(conversationId);
  const fresh = last !== undefined && Date.now() - last < DISTRIBUTION_TTL_MS;

  if (fresh) {
    // Background re-check: picks up devices that registered since the last send
    // without adding latency to this message.
    void fillKeyGaps(conversationId, key);
    return;
  }

  await distributeConversationKey(conversationId, key);
  distributedAt.set(conversationId, Date.now());
}

export async function encryptMessage(
  conversationId: string,
  text: string,
): Promise<{ ciphertext: string; iv: string }> {
  await getConversationKey(conversationId);
  // Never encrypt with a key that was replaced elsewhere.
  await keyChecks.get(conversationId)?.catch(() => undefined);
  const key = await getConversationKey(conversationId);
  if (!key) throw new Error('Waiting for the encryption key for this conversation.');
  await ensureKeyDistributed(conversationId, key);
  return C.encryptText(key, text);
}

export async function decryptMessage(
  conversationId: string,
  ciphertext: string,
  iv: string,
): Promise<string> {
  const key = await getConversationKey(conversationId);
  if (!key) throw new Error('KEY_UNAVAILABLE');
  try {
    return await C.decryptText(key, ciphertext, iv);
  } catch (error) {
    const check = keyChecks.get(conversationId);
    if (!check) throw error;
    await check.catch(() => undefined);
    const current = await getConversationKey(conversationId);
    if (!current || current === key) throw error;
    return C.decryptText(current, ciphertext, iv);
  }
}

export async function encryptFile(
  conversationId: string,
  bytes: ArrayBuffer,
): Promise<{ data: Uint8Array<ArrayBuffer>; iv: string }> {
  await getConversationKey(conversationId);
  await keyChecks.get(conversationId)?.catch(() => undefined);
  const key = await getConversationKey(conversationId);
  if (!key) throw new Error('Waiting for the encryption key for this conversation.');
  return C.encryptBytes(key, bytes);
}

export async function decryptFile(
  conversationId: string,
  bytes: ArrayBuffer,
  iv: string,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await getConversationKey(conversationId);
  if (!key) throw new Error('KEY_UNAVAILABLE');
  return C.decryptBytes(key, bytes, iv);
}


// ------------------------------------------------------- account key backup
const BACKUP_ITERATIONS = 250_000;
const CURVE = { name: 'ECDH', namedCurve: 'P-256' } as const;

function toB64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

function fromB64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function deriveBackupKey(passphrase: string, salt: BufferSource): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: BACKUP_ITERATIONS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/** True when this account already has a wrapped key that another browser can restore. */
export async function hasKeyBackup(userId: string): Promise<boolean> {
  const { data } = await db
    .from('devices')
    .select('id')
    .eq('user_id', userId)
    .not('wrapped_private_key', 'is', null)
    .limit(1);
  return Boolean(data && data.length > 0);
}

/** Wraps this device's private key with a passphrase-derived key and stores only ciphertext. */
export async function backupIdentity(userId: string, passphrase: string): Promise<void> {
  // Assign a key automatically if this browser has none yet.
  const me = await ensureDevice(userId);
  if (!me.privateJwk) {
    throw new Error('This browser cannot create a backup. Sign out and back in to register a new key.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const kek = await deriveBackupKey(passphrase, salt);
  const plaintext = new TextEncoder().encode(JSON.stringify(me.privateJwk));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, kek, plaintext);
  const { error } = await db
    .from('devices')
    .update({
      wrapped_private_key: toB64(new Uint8Array(cipher)),
      kek_salt: toB64(salt),
      kek_iv: toB64(iv),
    })
    .eq('id', me.deviceId);
  if (error) throw new Error(error.message);
}

/**
 * Restores the account identity on a new browser from the wrapped backup.
 * Returns false when the passphrase does not unlock the stored key.
 */
export async function restoreIdentity(userId: string, passphrase: string): Promise<boolean> {
  const { data } = await db
    .from('devices')
    .select('id, public_key, wrapped_private_key, kek_salt, kek_iv')
    .eq('user_id', userId)
    .not('wrapped_private_key', 'is', null)
    .order('last_active_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data?.wrapped_private_key || !data.kek_salt || !data.kek_iv) return false;

  const kek = await deriveBackupKey(passphrase, fromB64(data.kek_salt));
  let plaintext: ArrayBuffer;
  try {
    plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromB64(data.kek_iv) as BufferSource },
      kek,
      fromB64(data.wrapped_private_key) as BufferSource,
    );
  } catch {
    return false;
  }

  const privateJwk = JSON.parse(new TextDecoder().decode(plaintext)) as JsonWebKey;
  const publicJwk = data.public_key as unknown as JsonWebKey;
  const privateKey = await crypto.subtle.importKey('jwk', privateJwk, CURVE, false, [
    'deriveBits',
    'deriveKey',
  ]);
  const publicKey = await crypto.subtle.importKey('jwk', publicJwk, CURVE, true, []);

  const restored: DeviceIdentity = {
    userId,
    deviceId: data.id,
    pair: { privateKey, publicKey },
    publicJwk,
    privateJwk,
  };
  await saveDeviceIdentity(restored);
  identity = restored;
  keyCache.clear();
  return true;
}
