/**
 * OneSignal transport for the Android push band.
 *
 * The app registers with OneSignal and sets its `external_id` to the Supabase
 * user id, so a send targets a user rather than a device token. That removes the
 * token table from the delivery path entirely: no token rotation, no dead-token
 * revocation, no per-device fan-out.
 *
 * The REST API key lives in `platform_settings`, never in code or in the client.
 */

export interface OneSignalConfig {
  appId: string;
  restApiKey: string;
}

export interface OneSignalMessageInput {
  /** Supabase user id of the recipient. */
  externalId: string;
  headings: string;
  contents: string;
  /** Every value must be a string — the app reads these keys verbatim. */
  data: Record<string, string>;
  androidChannelId: string;
  ttlSeconds: number;
  /** Only call ringing and call stop collapse. Messages must never collapse. */
  collapseId?: string;
  priority?: number;
}

export interface OneSignalResult {
  ok: boolean;
  status: number;
  body: string;
  /** OneSignal notification id, when accepted. */
  id?: string;
  /** How many subscriptions OneSignal actually targeted. */
  recipients?: number;
}

const ONESIGNAL_ENDPOINT = 'https://api.onesignal.com/notifications';

export async function loadOneSignalConfig(
  admin: { from: (table: string) => any },
): Promise<OneSignalConfig | null> {
  const { data } = await admin
    .from('platform_settings')
    .select('key, value')
    .in('key', ['onesignal_app_id', 'onesignal_rest_api_key']);

  const setting = (k: string) => {
    const row = (data ?? []).find((r: { key: string }) => r.key === k);
    return typeof row?.value === 'string' ? row.value.trim() : '';
  };

  const appId = setting('onesignal_app_id');
  const restApiKey = setting('onesignal_rest_api_key');
  if (!appId || !restApiKey) return null;
  return { appId, restApiKey };
}

export async function sendOneSignal(
  config: OneSignalConfig,
  input: OneSignalMessageInput,
): Promise<OneSignalResult> {
  const payload: Record<string, unknown> = {
    app_id: config.appId,
    target_channel: 'push',
    include_aliases: { external_id: [input.externalId] },
    headings: { en: input.headings },
    contents: { en: input.contents },
    data: input.data,
    android_channel_id: input.androidChannelId,
    priority: input.priority ?? 10,
    ttl: input.ttlSeconds,
  };

  // A collapse id replaces the previous notification with the same id. That is
  // right for a ringing call (a second ring must not stack) and for the stop
  // signal (it must replace the ring). It is wrong for messages, where every
  // message deserves its own entry.
  if (input.collapseId) payload.collapse_id = input.collapseId;

  try {
    const response = await fetch(ONESIGNAL_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Key ${config.restApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const text = await response.text();
    let parsed: { id?: string; recipients?: number; errors?: unknown } = {};
    try {
      parsed = JSON.parse(text);
    } catch {
      // A non-JSON body is still useful as an error string.
    }

    return {
      ok: response.ok,
      status: response.status,
      body: response.ok ? '' : text.slice(0, 300),
      id: parsed.id,
      recipients: parsed.recipients,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      body: err instanceof Error ? err.message : String(err),
    };
  }
}
