import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/**
 * Resend delivery events. Every request is verified against the Svix signature
 * before anything is written: an unsigned or stale request is rejected, so a
 * stranger cannot mark an email delivered or bounced.
 */

const TOLERANCE_SECONDS = 5 * 60;

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function verifySignature(
  secret: string,
  id: string,
  timestamp: string,
  body: string,
  signatureHeader: string,
): Promise<boolean> {
  const keyBytes = base64ToBytes(secret.replace(/^whsec_/, ""));
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signed = new TextEncoder().encode(`${id}.${timestamp}.${body}`);
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, signed));
  const expected = bytesToBase64(digest);

  // The header carries one or more space-separated `v1,<base64>` entries.
  return signatureHeader.split(" ").some((part) => {
    const [version, value] = part.split(",");
    return version === "v1" && value === expected;
  });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const secret = Deno.env.get("RESEND_WEBHOOK_SECRET");
  if (!secret) {
    console.error(JSON.stringify({ webhook: "missing_secret" }));
    return new Response("Not configured", { status: 503 });
  }

  const id = req.headers.get("svix-id") ?? "";
  const timestamp = req.headers.get("svix-timestamp") ?? "";
  const signature = req.headers.get("svix-signature") ?? "";
  if (!id || !timestamp || !signature) return new Response("Unauthorized", { status: 401 });

  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
  if (!Number.isFinite(age) || age > TOLERANCE_SECONDS) return new Response("Unauthorized", { status: 401 });

  const body = await req.text();
  if (!(await verifySignature(secret, id, timestamp, body, signature))) {
    return new Response("Unauthorized", { status: 401 });
  }

  let event: { type?: unknown; data?: { email_id?: unknown } };
  try {
    event = JSON.parse(body);
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  const type = typeof event.type === "string" ? event.type : "";
  const emailId = typeof event.data?.email_id === "string" ? event.data.email_id : "";
  if (!emailId) return new Response("ok", { status: 200 });

  // Only provider-confirmed states are written. An event we do not map leaves
  // the row untouched rather than guessing a status.
  const status =
    type === "email.delivered" ? "delivered"
    : type === "email.bounced" ? "bounced"
    : type === "email.complained" ? "complained"
    : type === "email.delivery_delayed" ? "delayed"
    : type === "email.failed" ? "failed"
    : null;

  if (!status) return new Response("ok", { status: 200 });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  await admin
    .from("email_logs")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("provider_message_id", emailId);

  return new Response("ok", { status: 200 });
});
