// Steps 4-6 of the Resend Edge Function boundary. Returns { ok: true, data } or
// { ok: false, status, code, reason }; upstream detail goes to the server log only.
const MAX_REQUEST_BYTES = 64 * 1024;
const MAX_RESPONSE_BYTES = 1024 * 1024;

export type ResendResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; status: number; code: string; reason: "INVALID_ARGUMENTS" | "PROVIDER_ERROR" | null };

async function readLimited(response: Response): Promise<string | null> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

export async function callResend(url: string, args: Record<string, unknown>): Promise<ResendResult> {
  const gatewayJwt = Deno.env.get("INTEGRATIONS_API_KEY");
  const connection = Deno.env.get("MEDO_CONNECT_RESEND");
  if (!gatewayJwt || !connection) {
    return { ok: false, status: 503, code: "CONNECTION_REQUIRED", reason: null };
  }
  const body = JSON.stringify({ connected_account_id: connection, arguments: args });
  if (new TextEncoder().encode(body).byteLength > MAX_REQUEST_BYTES) {
    return { ok: false, status: 413, code: "REQUEST_TOO_LARGE", reason: null };
  }
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json", "X-Gateway-Authorization": `Bearer ${gatewayJwt}` },
      body,
    });
  } catch {
    console.error(JSON.stringify({ connectFailure: { status: null } }));
    return { ok: false, status: 502, code: "PROVIDER_ERROR", reason: null };
  }
  if (!response.ok) {
    await response.body?.cancel();
    console.error(JSON.stringify({ connectFailure: { status: response.status } }));
    return { ok: false, status: response.status === 429 ? 429 : 502, code: "PROVIDER_ERROR", reason: null };
  }
  const text = await readLimited(response);
  let result: any = null;
  try {
    result = text === null ? null : JSON.parse(text);
  } catch {
    result = null;
  }
  if (!result || typeof result !== "object" || Array.isArray(result)
      || typeof result.successful !== "boolean") {
    return { ok: false, status: 502, code: "PROVIDER_INVALID_RESPONSE", reason: null };
  }
  if (!result.successful) {
    const failure = (result.error && typeof result.error === "object" ? result.error : {}) as
      { code?: unknown; reason?: unknown; detail?: unknown };
    const reason = failure.reason === "INVALID_ARGUMENTS" ? "INVALID_ARGUMENTS" : "PROVIDER_ERROR";
    console.error(JSON.stringify({ connectFailure: {
      code: typeof failure.code === "string" ? failure.code : null,
      reason,
      detail: typeof failure.detail === "string" ? failure.detail : null,
      contentTrust: "untrusted_provider_content",
    } }));
    return { ok: false, status: 502, code: "PROVIDER_ERROR", reason };
  }
  const data = result.data && typeof result.data === "object" && !Array.isArray(result.data) ? result.data : {};
  return { ok: true, data };
}
