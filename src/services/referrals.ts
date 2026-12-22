import { supabase } from '@/db/supabase';

export interface ReferralStats {
  code: string;
  totalInvited: number;
  registered: number;
  active: number;
}

export interface ReferralRow {
  id: string;
  referred_id: string;
  status: 'registered' | 'active';
  created_at: string;
}

const CODE_PATTERN = /^[A-Z0-9]{8}$/;

export function isReferralCode(value: string): boolean {
  return CODE_PATTERN.test(value.trim().toUpperCase());
}

/** The permanent invite URL for a code, rooted at the running deployment. */
export function referralUrl(code: string): string {
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  return `${origin}/invite/${code}`;
}

export async function ensureReferralCode(): Promise<string> {
  const { data, error } = await supabase.rpc('ensure_referral_code');
  if (error) throw error;
  if (typeof data !== 'string' || !data) throw new Error('No referral code returned');
  return data;
}

export async function claimReferral(code: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('claim_referral', { p_code: code });
  if (error) throw error;
  return data === true;
}

export async function getReferralStats(): Promise<ReferralStats> {
  const code = await ensureReferralCode();
  const { data, error } = await supabase.rpc('my_referral_stats');
  if (error) throw error;
  const row = (data ?? [])[0];
  return {
    code,
    totalInvited: Number(row?.total_invited ?? 0),
    registered: Number(row?.registered ?? 0),
    active: Number(row?.active ?? 0),
  };
}

export async function listReferrals(): Promise<ReferralRow[]> {
  const { data, error } = await supabase
    .from('referrals')
    .select('id, referred_id, status, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as ReferralRow[];
}

const PENDING_KEY = 'mesta.pendingReferral';

/** Remembers an invite code across the registration flow. */
export function rememberReferralCode(code: string): void {
  if (!isReferralCode(code)) return;
  try {
    window.localStorage.setItem(PENDING_KEY, code.trim().toUpperCase());
  } catch {
    // Storage can be unavailable in private modes; attribution then relies on the URL.
  }
}

export function readPendingReferralCode(): string | null {
  try {
    const value = window.localStorage.getItem(PENDING_KEY);
    return value && isReferralCode(value) ? value : null;
  } catch {
    return null;
  }
}

export function clearPendingReferralCode(): void {
  try {
    window.localStorage.removeItem(PENDING_KEY);
  } catch {
    // Nothing to clean up.
  }
}

/**
 * Claims any pending invite for the signed-in account. Safe to call more than
 * once: the server records at most one attribution per referred account.
 */
export async function claimPendingReferral(): Promise<boolean> {
  const code = readPendingReferralCode();
  if (!code) return false;
  try {
    const claimed = await claimReferral(code);
    clearPendingReferralCode();
    return claimed;
  } catch {
    return false;
  }
}
