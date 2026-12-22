import { createClient } from 'npm:@supabase/supabase-js@2';
import { brand } from './email-templates/brand.ts';
import { renderAuthCodeEmail } from './email-templates/auth.ts';
import { callResend } from './resend.ts';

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
 * Delivers a one-time code through the platform Resend connection using the
 * branded Mesta Chat template. When no verified sender is configured the code
 * is returned to the caller so the flow stays testable without a provider.
 */
export async function deliverCode(
  email: string,
  code: string,
  subject: string,
  intro: string,
  heading = subject,
): Promise<DeliveryResult> {
  if (!brand.sender) {
    return {
      delivery: 'development',
      devCode: code,
      warning: 'No verified sending domain is configured, so the email was not sent.',
    };
  }

  const { html, text } = renderAuthCodeEmail({ heading, intro, code, expiresMinutes: 10 });

  const result = await callResend('https://api.resend.com/emails', {
    from: `${brand.name} <${brand.sender}>`,
    to: [email],
    subject,
    html,
    text,
  });

  if (!result.ok) {
    console.error(JSON.stringify({ authEmailFailure: { code: result.code, status: result.status } }));
    return {
      delivery: 'development',
      devCode: code,
      warning: 'The email provider rejected the message, so the code was returned instead.',
    };
  }

  return { delivery: 'email' };
}

export async function readSetting(admin: ReturnType<typeof adminClient>, key: string): Promise<unknown> {
  const { data } = await admin.from('platform_settings').select('value').eq('key', key).maybeSingle();
  return data?.value ?? null;
}
