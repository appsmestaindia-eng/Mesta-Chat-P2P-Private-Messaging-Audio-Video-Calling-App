// Calls Resend directly with the project's own RESEND_API_KEY. Returns { ok: true, data } or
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

type ResendAction = "send-email" | "list-domains";

const ENDPOINTS: Record<ResendAction, { url: string; method: "GET" | "POST" }> = {
  "send-email": { url: "https://api.resend.com/emails", method: "POST" },
  "list-domains": { url: "https://api.resend.com/domains", method: "GET" },
};

export async function callResend(
  action: ResendAction,
  args: Record<string, unknown>,
): Promise<ResendResult> {
  const apiKey = (Deno.env.get("RESEND_API_KEY") ?? "").trim();
  if (!apiKey) return { ok: false, status: 503, code: "CONNECTION_REQUIRED", reason: null };

  const { url, method } = ENDPOINTS[action];
  const body = method === "POST" ? JSON.stringify(args) : undefined;
  if (body && new TextEncoder().encode(body).byteLength > MAX_REQUEST_BYTES) {
    return { ok: false, status: 413, code: "REQUEST_TOO_LARGE", reason: null };
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      redirect: "error",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body,
    });
  } catch {
    console.error(JSON.stringify({ resendFailure: { status: null } }));
    return { ok: false, status: 502, code: "PROVIDER_ERROR", reason: null };
  }

  const text = await readLimited(response);
  let result: any = null;
  try {
    result = text ? JSON.parse(text) : null;
  } catch {
    result = null;
  }
  if (!response.ok) {
    // Resend names the problem without echoing the key.
    console.error(JSON.stringify({ resendFailure: {
      status: response.status,
      name: typeof result?.name === "string" ? result.name : null,
      detail: typeof result?.message === "string" ? result.message.slice(0, 200) : null,
    } }));
    return {
      ok: false,
      status: response.status === 429 ? 429 : 502,
      code: "PROVIDER_ERROR",
      reason: response.status === 422 ? "INVALID_ARGUMENTS" : "PROVIDER_ERROR",
    };
  }
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    return { ok: false, status: 502, code: "PROVIDER_INVALID_RESPONSE", reason: null };
  }
  // The domain list arrives as { data: [...] }; callers read `domains`.
  if (action === "list-domains") {
    return { ok: true, data: { domains: Array.isArray(result.data) ? result.data : [] } };
  }
  return { ok: true, data: result };
}
