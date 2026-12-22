/**
 * Reads a Firebase service-account JSON file.
 *
 * Two different files come out of the Firebase console and they are easy to
 * confuse:
 *
 *   google-services.json — Android client configuration. Belongs in the APK
 *                          build. Contains `project_info` and a `client[]`
 *                          array. It cannot send a notification.
 *   service account JSON — server credentials. Contains `project_id`,
 *                          `client_email` and `private_key`. This is the one
 *                          the Edge Function signs FCM requests with.
 *
 * The parser returns the key so the caller can hold it in memory and post it
 * straight to the server. Nothing here logs or renders it.
 */

const PEM_BEGIN = '-----BEGIN PRIVATE KEY-----';
const PEM_END = '-----END PRIVATE KEY-----';

export interface ServiceAccountFields {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

export type ServiceAccountResult =
  | { ok: true; fields: ServiceAccountFields }
  | { ok: false; error: string };

export function readServiceAccount(input: unknown): ServiceAccountResult {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, error: 'That file does not contain a JSON object.' };
  }
  const record = input as Record<string, unknown>;

  if ('project_info' in record || Array.isArray(record.client)) {
    return {
      ok: false,
      error:
        'That is google-services.json — the Android client configuration for the APK. It cannot send notifications. Upload the service account JSON instead: Firebase console → Project settings → Service accounts → Generate new private key.',
    };
  }

  if (typeof record.type === 'string' && record.type !== 'service_account') {
    return {
      ok: false,
      error: `That file is a "${record.type}" credential, not a service account.`,
    };
  }

  const projectId = typeof record.project_id === 'string' ? record.project_id.trim() : '';
  if (!projectId) return { ok: false, error: 'The file has no project_id.' };
  if (/\s/.test(projectId)) {
    return { ok: false, error: 'The project_id contains spaces, which is not valid.' };
  }

  const clientEmail = typeof record.client_email === 'string' ? record.client_email.trim() : '';
  if (!clientEmail) return { ok: false, error: 'The file has no client_email.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail)) {
    return { ok: false, error: 'The client_email is not a valid email address.' };
  }

  const privateKey = typeof record.private_key === 'string' ? record.private_key : '';
  if (!privateKey) return { ok: false, error: 'The file has no private_key.' };
  if (!privateKey.includes(PEM_BEGIN) || !privateKey.includes(PEM_END)) {
    return {
      ok: false,
      error: 'The private_key is not a PEM key. It must start with -----BEGIN PRIVATE KEY-----.',
    };
  }

  return { ok: true, fields: { projectId, clientEmail, privateKey } };
}
