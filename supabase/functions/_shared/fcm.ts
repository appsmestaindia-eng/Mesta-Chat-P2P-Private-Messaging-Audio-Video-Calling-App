/**
 * Pure helpers for Firebase Cloud Messaging HTTP v1.
 *
 * Kept free of Deno APIs so the payload shape can be unit-tested from the app's
 * vitest suite. The network and crypto parts live in the functions themselves.
 */

export interface ServiceAccount {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

export interface FcmMessageInput {
  token: string;
  title: string;
  body: string;
  data: Record<string, string>;
  channelId: string;
  priority: 'high' | 'normal';
  ttlSeconds: number;
  tag?: string;
  visibility: 'private' | 'public';
  sound?: string;
}

export interface FcmMessage {
  message: {
    token: string;
    data: Record<string, string>;
    android: {
      priority: 'high' | 'normal';
      ttl: string;
    };
  };
}

const PEM_BEGIN = '-----BEGIN PRIVATE KEY-----';
const PEM_END = '-----END PRIVATE KEY-----';

/**
 * Rebuilds a PKCS#8 PEM from whatever the admin actually pasted.
 *
 * Three shapes reach this function in practice: a real PEM with newlines, the
 * same PEM copied out of the JSON file where the newlines are literal `\n`
 * sequences, and the entire service-account JSON pasted into the key field.
 * All three are accepted; anything else returns an empty string so the caller
 * can reject it instead of storing a key that will fail at signing time.
 */
export function normalizePrivateKey(raw: string | null | undefined): string {
  if (!raw) return '';
  let value = raw.trim();
  if (!value) return '';

  if (value.startsWith('{')) {
    try {
      const parsed = JSON.parse(value) as Record<string, unknown>;
      if (typeof parsed.private_key !== 'string') return '';
      value = parsed.private_key;
    } catch {
      return '';
    }
  }

  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1);
  }

  value = value.replace(/\\r/g, '').replace(/\\n/g, '\n').replace(/\r/g, '');

  const begin = value.indexOf(PEM_BEGIN);
  const end = value.indexOf(PEM_END);
  if (begin === -1 || end === -1 || end < begin) return '';

  const body = value.slice(begin + PEM_BEGIN.length, end).replace(/\s+/g, '');
  if (!body) return '';
  return `${PEM_BEGIN}\n${body}\n${PEM_END}\n`;
}

/** Parses the JSON a Firebase console service-account download contains. */
export function parseServiceAccount(raw: string | null | undefined): ServiceAccount | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const record = parsed as Record<string, unknown>;
  const projectId = typeof record.project_id === 'string' ? record.project_id.trim() : '';
  const clientEmail = typeof record.client_email === 'string' ? record.client_email.trim() : '';
  const privateKey = normalizePrivateKey(
    typeof record.private_key === 'string' ? record.private_key : '',
  );
  if (!projectId || !clientEmail || !privateKey) return null;
  return { projectId, clientEmail, privateKey };
}

/**
 * Builds the v1 message body.
 *
 * `visibility` is uppercased because the API rejects the lowercase form, and a
 * redacted notification must be PRIVATE so the lock screen never shows content
 * the payload deliberately withheld.
 */
export function buildFcmMessage(input: FcmMessageInput): FcmMessage {
  // DATA-ONLY. The Android app draws its own notification so it can attach
  // Reply / Accept / Decline actions. Any `notification` block — top level or
  // under `android` — makes FCM render the message itself, which produces a
  // plain banner with no buttons and suppresses the app's own handler.
  return {
    message: {
      token: input.token,
      data: input.data,
      android: {
        priority: input.priority,
        ttl: `${Math.max(0, Math.round(input.ttlSeconds))}s`,
      },
    },
  };
}

/** The channel a category belongs to. Calls need their own ring channel. */
export function channelForCategory(category: string): string {
  return category === 'audio_calls' || category === 'video_calls'
    ? 'mesta_calls'
    : 'mesta_messages';
}

/**
 * FCM reports a dead token as 404 UNREGISTERED, or 400 INVALID_ARGUMENT when the
 * token is malformed. Both mean the row should be retired, not retried.
 */
export function isDeadToken(status: number, body: string): boolean {
  if (status === 404) return true;
  if (status !== 400) return false;
  return /UNREGISTERED|INVALID_ARGUMENT|registration token/i.test(body);
}
