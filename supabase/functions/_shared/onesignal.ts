/**
 * OneSignal transport for the Android push band.
 *
 * The app registers with OneSignal and sets its `external_id` to the Supabase
 * user id, so a send targets a user rather than a device token. That removes the
 * token table from the delivery path entirely: no token rotation, no dead-token
 * revocation, no per-device fan-out.
 *
 * Credentials resolve from two places, in order: the function's environment
 * secrets (`ONESIGNAL_APP_ID`, `ONESIGNAL_REST_API_KEY`) and then the
 * `platform_settings` rows. The env secret wins when it is present and
 * non-empty, so a key rotated into MeDo Secrets takes effect without a
 * database write. Neither value is ever logged, echoed or returned.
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

const CHANNEL_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * OneSignal has shipped two key generations that authenticate differently.
 * Current app keys (`os_v2_app_…`) use the `Key` scheme; legacy REST keys use
 * `Basic`. Sending the wrong scheme returns a 401 that is indistinguishable
 * from a revoked key, so the scheme is derived from the key's own shape instead
 * of being assumed. The key value is never logged.
 */
function authSchemeFor(restApiKey: string): 'Key' | 'Basic' {
  return restApiKey.startsWith('os_v2_app_') ? 'Key' : 'Basic';
}

/**
 * Reads an environment secret. Returns '' when the runtime has no `Deno`
 * (unit tests) or the variable is unset/blank, so a missing secret degrades to
 * the database value instead of throwing.
 */
function envSecret(name: string): string {
  try {
    if (typeof Deno === 'undefined' || !Deno.env) return '';
    return (Deno.env.get(name) ?? '').trim();
  } catch {
    return '';
  }
}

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

  // Env secret first, database second. A blank env var must not shadow a
  // populated row, so each field falls back independently.
  const appId = envSecret('ONESIGNAL_APP_ID') || setting('onesignal_app_id');
  const restApiKey =
    envSecret('ONESIGNAL_REST_API_KEY') || setting('onesignal_rest_api_key');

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
    priority: input.priority ?? 10,
    ttl: input.ttlSeconds,
  };

  // OneSignal's android_channel_id is the UUID of a channel created in the
  // dashboard, not the app-local channel name the Android client uses. Sending
  // a name makes OneSignal reject the entire request with 400, so the field is
  // only included when a real channel UUID is configured. Otherwise it is
  // omitted and OneSignal falls back to its default channel.
  if (CHANNEL_UUID_RE.test(input.androidChannelId)) {
    payload.android_channel_id = input.androidChannelId;
  }

  // A collapse id replaces the previous notification with the same id. That is
  // right for a ringing call (a second ring must not stack) and for the stop
  // signal (it must replace the ring). It is wrong for messages, where every
  // message deserves its own entry.
  if (input.collapseId) payload.collapse_id = input.collapseId;

  try {
    const response = await fetch(ONESIGNAL_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `${authSchemeFor(config.restApiKey)} ${config.restApiKey}`,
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
