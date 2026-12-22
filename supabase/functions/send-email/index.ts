import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { callResend } from "../_shared/resend.ts";
import { SENDER, TEMPLATES, renderEmail } from "../_shared/email-templates/registry.tsx";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };
const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: jsonHeaders });

const actions = {
  status: { url: "https://app-gi2b7lvxf7cx-api-connect-resend-list-domains.gateway.appmedo.com/", callers: "authenticated" },
  send_test: { url: "https://app-gi2b7lvxf7cx-api-connect-resend-send-email.gateway.appmedo.com/", callers: "authenticated" },
  send_template: { url: "https://app-gi2b7lvxf7cx-api-connect-resend-send-email.gateway.appmedo.com/", callers: "authenticated" },
  list_logs: { url: "", callers: "authenticated" },
  get_templates: { url: "", callers: "authenticated" },
  save_template: { url: "", callers: "authenticated" },
} as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_PER_HOUR = 20;

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: { code: "METHOD_NOT_ALLOWED" } }, 405);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } },
  );
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const jwt = req.headers.get("Authorization")?.replace("Bearer ", "") ?? "";
  const { data: { user } } = await supabase.auth.getUser(jwt);
  const signedIn = Boolean(user) && user.is_anonymous !== true;

  let payload: { action?: unknown; arguments?: unknown };
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: { code: "INVALID_BODY" } }, 400);
  }
  const action = typeof payload.action === "string" ? payload.action : "";
  const args = (payload.arguments && typeof payload.arguments === "object" ? payload.arguments : {}) as Record<string, unknown>;

  const entry = Object.hasOwn(actions, action) ? actions[action as keyof typeof actions] : null;
  if (!entry) return jsonResponse({ error: { code: "ACTION_NOT_ALLOWED" } }, 400);
  if (entry.callers === "authenticated" && !signedIn) {
    return jsonResponse({ error: { code: "LOGIN_REQUIRED" } }, 401);
  }

  // Signing in is not enough: every action here reads or writes the owner's
  // Resend account, so only a super admin may call it.
  const { data: profile } = await admin.from("profiles").select("role, is_super_admin").eq("id", user!.id).maybeSingle();
  const isSuperAdmin = profile?.is_super_admin === true || profile?.role === "admin";
  if (!isSuperAdmin) return jsonResponse({ error: { code: "FORBIDDEN" } }, 403);

  if (action === "status") {
    const result = await callResend(entry.url, {});
    if (!result.ok) {
      return jsonResponse({
        connected: result.code !== "CONNECTION_REQUIRED",
        senderConfigured: SENDER !== "",
        domains: [],
        error: result.code,
      });
    }
    const domains = Array.isArray(result.data.domains) ? result.data.domains : [];
    return jsonResponse({
      connected: true,
      senderConfigured: SENDER !== "",
      sender: SENDER,
      domains: domains.map((d: Record<string, unknown>) => ({
        name: typeof d.name === "string" ? d.name : "",
        status: typeof d.status === "string" ? d.status : "unknown",
      })),
    });
  }

  if (action === "get_templates") {
    const { data } = await admin.from("email_templates").select("key, subject, body_html, body_text, enabled, updated_at");
    const overrides = new Map((data ?? []).map((row) => [row.key, row]));
    return jsonResponse({
      templates: Object.entries(TEMPLATES).map(([key, t]) => {
        const row = overrides.get(key);
        return {
          key,
          displayName: t.displayName,
          defaultSubject: t.subject(t.previewData),
          subject: row?.subject ?? t.subject(t.previewData),
          bodyHtml: row?.body_html ?? "",
          bodyText: row?.body_text ?? "",
          enabled: row?.enabled ?? true,
          customized: Boolean(row),
          updatedAt: row?.updated_at ?? null,
        };
      }),
    });
  }

  if (action === "save_template") {
    const key = clean(args.key, 64);
    if (!Object.hasOwn(TEMPLATES, key)) return jsonResponse({ error: { code: "UNKNOWN_TEMPLATE" } }, 400);
    const subject = clean(args.subject, 200);
    const bodyHtml = clean(args.bodyHtml, 20000);
    const bodyText = clean(args.bodyText, 20000);
    if (!subject) return jsonResponse({ error: { code: "SUBJECT_REQUIRED" } }, 400);
    const { error } = await admin.from("email_templates").upsert({
      key,
      subject,
      body_html: bodyHtml,
      body_text: bodyText,
      enabled: args.enabled !== false,
      updated_at: new Date().toISOString(),
      updated_by: user!.id,
    });
    if (error) return jsonResponse({ error: { code: "SAVE_FAILED" } }, 500);
    return jsonResponse({ ok: true });
  }

  if (action === "list_logs") {
    const { data, error } = await admin
      .from("email_logs")
      .select("id, recipient, subject, email_type, provider_message_id, status, error_code, created_at, updated_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) return jsonResponse({ error: { code: "READ_FAILED" } }, 500);
    return jsonResponse({ logs: data ?? [] });
  }

  // Both remaining actions send real mail.
  const recipient = clean(args.recipient, 254);
  if (!EMAIL_RE.test(recipient)) return jsonResponse({ error: { code: "INVALID_RECIPIENT" } }, 400);

  const templateKey = action === "send_test" ? "welcome" : clean(args.template, 64);
  if (!Object.hasOwn(TEMPLATES, templateKey)) {
    return jsonResponse({ error: { code: "UNKNOWN_TEMPLATE" } }, 400);
  }

  // Rate limit: a runaway loop must not burn the owner's sending quota.
  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await admin
    .from("email_logs")
    .select("id", { count: "exact", head: true })
    .gte("created_at", hourAgo);
  if ((count ?? 0) >= MAX_PER_HOUR) {
    return jsonResponse({ error: { code: "RATE_LIMITED" } }, 429);
  }

  // Dedupe: the same template to the same address within ten minutes is a
  // double click, not a second email.
  const dedupeKey = `${templateKey}:${recipient}:${Math.floor(Date.now() / 600_000)}`;
  const { error: dedupeError } = await admin.from("email_dedupe").insert({ dedupe_key: dedupeKey });
  if (dedupeError) {
    return jsonResponse({ error: { code: "DUPLICATE" } }, 409);
  }

  const props = (args.props && typeof args.props === "object" ? args.props : {}) as Record<string, string>;
  const safeProps: Record<string, string> = {};
  for (const [k, v] of Object.entries(props)) safeProps[k] = clean(v, 2000);
  const merged = { ...TEMPLATES[templateKey].previewData, ...safeProps };

  const { data: override } = await admin
    .from("email_templates")
    .select("subject, body_html, body_text, enabled")
    .eq("key", templateKey)
    .maybeSingle();
  if (override && override.enabled === false) {
    return jsonResponse({ error: { code: "TEMPLATE_DISABLED" } }, 409);
  }

  const rendered = await renderEmail(templateKey, merged);
  const subject = override?.subject || rendered.subject;
  const html = override?.body_html || rendered.html;
  const text = override?.body_text || rendered.text;

  const { data: logRow } = await admin
    .from("email_logs")
    .insert({ recipient, subject, email_type: templateKey, status: "queued" })
    .select("id")
    .single();

  const outgoing = { from: SENDER, to: [recipient], subject, html, text };
  const result = SENDER
    ? await callResend(entry.url, outgoing)
    : ({ ok: false, status: 503, code: "SENDER_NOT_CONFIGURED", reason: null } as const);

  const status = result.ok ? "sent" : result.code === "SENDER_NOT_CONFIGURED" || result.code === "CONNECTION_REQUIRED"
    ? "not_configured"
    : result.code === "PROVIDER_INVALID_RESPONSE" ? "unknown" : "failed";
  const messageId = result.ok && typeof result.data.id === "string" ? result.data.id : null;

  if (logRow?.id) {
    await admin.from("email_logs").update({
      status,
      provider_message_id: messageId,
      error_code: result.ok ? null : result.code,
      updated_at: new Date().toISOString(),
    }).eq("id", logRow.id);
  }

  if (!result.ok) {
    return jsonResponse({ ok: false, status, error: result.code }, result.status === 429 ? 429 : 502);
  }
  return jsonResponse({ ok: true, status, messageId });
});
