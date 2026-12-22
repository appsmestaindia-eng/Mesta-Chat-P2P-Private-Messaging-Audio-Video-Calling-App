import { createClient } from 'npm:@supabase/supabase-js@2';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export function adminClient() {
  return createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

export function generateCode(): string {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return String(bytes[0] % 1_000_000).padStart(6, '0');
}

export async function hashCode(code: string, userId: string): Promise<string> {
  const data = new TextEncoder().encode(`${userId}:${code}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9_]{3,24}$/.test(username);
}

export function passwordProblem(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (!/[a-z]/.test(password)) return 'Password must include a lowercase letter.';
  if (!/[A-Z]/.test(password)) return 'Password must include an uppercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must include a number.';
  return null;
}

type DeliveryResult = { delivery: 'email' | 'development'; devCode?: string; warning?: string };

/**
 * Delivers a verification code. Uses Resend when RESEND_API_KEY is configured;
 * otherwise the platform runs in development delivery mode and returns the code
 * to the caller so the flow stays testable without an email provider.
 */
export async function deliverCode(
  email: string,
  code: string,
  subject: string,
  intro: string,
): Promise<DeliveryResult> {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('RESEND_FROM') ?? 'Mesta Chat <onboarding@resend.dev>';

  if (!apiKey) {
    return {
      delivery: 'development',
      devCode: code,
      warning: 'Email provider not configured. Add RESEND_API_KEY to enable real delivery.',
    };
  }

  const html = `
    <div style="font-family:ui-sans-serif,system-ui,sans-serif;max-width:520px;margin:0 auto;padding:32px;color:#111">
      <h1 style="font-size:20px;letter-spacing:-0.02em;margin:0 0 8px">Mesta Chat</h1>
      <p style="color:#555;margin:0 0 24px">${intro}</p>
      <div style="font-size:34px;letter-spacing:10px;font-weight:600;padding:18px 0;border-top:1px solid #e5e5e5;border-bottom:1px solid #e5e5e5">${code}</div>
      <p style="color:#777;font-size:13px;margin:24px 0 0">This code expires in 10 minutes. If you did not request it, ignore this email.</p>
    </div>`;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to: [email], subject, html }),
  });

  if (!res.ok) {
    const detail = await res.text();
    console.error('resend delivery failed', res.status, detail.slice(0, 300));
    return {
      delivery: 'development',
      devCode: code,
      warning: 'Email provider rejected the message. Falling back to development delivery.',
    };
  }

  return { delivery: 'email' };
}

export async function readSetting(admin: ReturnType<typeof adminClient>, key: string): Promise<unknown> {
  const { data } = await admin.from('platform_settings').select('value').eq('key', key).maybeSingle();
  return data?.value ?? null;
}
