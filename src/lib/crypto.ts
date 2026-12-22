/**
 * MestaChat end-to-end encryption.
 *
 * Every browser holds its own ECDH P-256 device key pair. The private half is
 * re-imported as non-extractable and kept in IndexedDB, so page scripts can use
 * it but can never read it back out.
 *
 * Each conversation owns a random AES-GCM 256 conversation key. That key is
 * wrapped once per member device with a key-encryption key derived from
 * ECDH(sender device, recipient device) + HKDF. The server only ever stores
 * wrapped keys and ciphertext, so it cannot read message content.
 */

const CURVE = { name: 'ECDH', namedCurve: 'P-256' } as const;
const HKDF_SALT = new TextEncoder().encode('mesta-e2ee-v1');

export function toBase64(input: ArrayBuffer | Uint8Array): string {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function generateDeviceKeyPair(): Promise<{
  pair: CryptoKeyPair;
  publicJwk: JsonWebKey;
  privateJwk: JsonWebKey;
}> {
  const temp = await crypto.subtle.generateKey(CURVE, true, ['deriveBits', 'deriveKey']);
  const publicJwk = await crypto.subtle.exportKey('jwk', temp.publicKey);
  const privateJwk = await crypto.subtle.exportKey('jwk', temp.privateKey);

  const privateKey = await crypto.subtle.importKey('jwk', privateJwk, CURVE, false, [
    'deriveBits',
    'deriveKey',
  ]);
  const publicKey = await crypto.subtle.importKey('jwk', publicJwk, CURVE, true, []);

  return { pair: { privateKey, publicKey }, publicJwk, privateJwk };
}

export async function importPublicKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey('jwk', jwk, CURVE, true, []);
}

/** Derives the AES-GCM key-encryption key shared by two devices. */
export async function deriveKek(
  privateKey: CryptoKey,
  peerPublicKey: CryptoKey,
  context: string,
): Promise<CryptoKey> {
  const bits = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: peerPublicKey },
    privateKey,
    256,
  );
  const material = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: HKDF_SALT,
      info: new TextEncoder().encode(context),
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function generateConversationKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}

export async function wrapConversationKey(
  kek: CryptoKey,
  conversationKey: CryptoKey,
): Promise<{ wrapped: string; iv: string }> {
  const raw = await crypto.subtle.exportKey('raw', conversationKey);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const wrapped = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, kek, raw);
  return { wrapped: toBase64(wrapped), iv: toBase64(iv) };
}

export async function unwrapConversationKey(
  kek: CryptoKey,
  wrapped: string,
  iv: string,
): Promise<CryptoKey> {
  const raw = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(iv) },
    kek,
    fromBase64(wrapped),
  );
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM', length: 256 }, true, [
    'encrypt',
    'decrypt',
  ]);
}

export async function encryptText(
  key: CryptoKey,
  plaintext: string,
): Promise<{ ciphertext: string; iv: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new Uint8Array(encoded),
  );
  return { ciphertext: toBase64(data), iv: toBase64(iv) };
}

export async function decryptText(key: CryptoKey, ciphertext: string, iv: string): Promise<string> {
  const data = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(iv) },
    key,
    fromBase64(ciphertext),
  );
  return new TextDecoder().decode(data);
}

export async function encryptBytes(
  key: CryptoKey,
  bytes: ArrayBuffer,
): Promise<{ data: Uint8Array<ArrayBuffer>; iv: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  return { data: new Uint8Array(encrypted), iv: toBase64(iv) };
}

export async function decryptBytes(
  key: CryptoKey,
  bytes: ArrayBuffer,
  iv: string,
): Promise<Uint8Array<ArrayBuffer>> {
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(iv) },
    key,
    bytes,
  );
  return new Uint8Array(plain);
}

/** Stable short fingerprint of a device public key, shown for safety verification. */
export async function keyFingerprint(jwk: JsonWebKey): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify({ x: jwk.x, y: jwk.y }));
  const digest = await crypto.subtle.digest('SHA-256', raw);
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return hex.slice(0, 32).match(/.{1,4}/g)?.join(' ').toUpperCase() ?? hex.slice(0, 32);
}
