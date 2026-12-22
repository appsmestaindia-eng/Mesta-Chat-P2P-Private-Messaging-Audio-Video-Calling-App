import { supabase } from '@/db/supabase';

export const USERNAME_COOLDOWN_DAYS = 60;
const PATTERN = /^[a-z0-9_]{3,20}$/;

export interface UsernameCooldown {
  lastChangedAt: string | null;
  nextAllowedAt: string | null;
  canChange: boolean;
  daysRemaining: number;
}

export function validateUsername(value: string): string | null {
  if (!PATTERN.test(value)) {
    return 'Use 3–20 characters: lowercase letters, numbers and underscores only.';
  }
  return null;
}

export async function fetchUsernameCooldown(userId: string): Promise<UsernameCooldown> {
  const { data } = await supabase
    .from('security_logs')
    .select('created_at')
    .eq('user_id', userId)
    .eq('event_type', 'username_change')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const lastChangedAt = data?.created_at ?? null;
  if (!lastChangedAt) {
    return { lastChangedAt: null, nextAllowedAt: null, canChange: true, daysRemaining: 0 };
  }
  const next = new Date(lastChangedAt);
  next.setDate(next.getDate() + USERNAME_COOLDOWN_DAYS);
  const remainingMs = next.getTime() - Date.now();
  const daysRemaining = Math.max(0, Math.ceil(remainingMs / 86_400_000));
  return {
    lastChangedAt,
    nextAllowedAt: next.toISOString(),
    canChange: remainingMs <= 0,
    daysRemaining,
  };
}

export async function changeUsername(
  userId: string,
  nextUsername: string,
): Promise<{ ok: boolean; error?: string }> {
  const invalid = validateUsername(nextUsername);
  if (invalid) return { ok: false, error: invalid };

  const cooldown = await fetchUsernameCooldown(userId);
  if (!cooldown.canChange) {
    return {
      ok: false,
      error: `You can change your username again in ${cooldown.daysRemaining} day${cooldown.daysRemaining === 1 ? '' : 's'}.`,
    };
  }

  const { data: taken } = await supabase
    .from('profiles')
    .select('id')
    .eq('username', nextUsername)
    .maybeSingle();
  if (taken && taken.id !== userId) {
    return { ok: false, error: 'That username is already taken.' };
  }

  const { error } = await supabase.from('profiles').update({ username: nextUsername }).eq('id', userId);
  if (error) return { ok: false, error: error.message };

  await supabase.from('security_logs').insert({
    user_id: userId,
    event_type: 'username_change',
    severity: 'info',
    metadata: { username: nextUsername },
  });

  return { ok: true };
}

export type UsernameAvailability = 'idle' | 'checking' | 'available' | 'taken' | 'invalid';

/**
 * Asks the database whether a username is free. The RPC returns a bare boolean
 * and never exposes who owns the name, so this cannot be used to enumerate
 * accounts.
 */
export async function checkUsernameAvailable(username: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('check_username_available', {
    p_username: username,
  });
  if (error) throw new Error(error.message);
  return Boolean(data);
}

const SUFFIXES = ['', '_', '1', '7', '23', '_hq', '99', 'x', '_me', '42'];

function sanitizeSeed(seed: string): string {
  return seed
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 14);
}

/**
 * Builds candidate usernames from a seed (an email prefix or a display name) and
 * returns the first three the database reports as free. Candidates are checked
 * one at a time so a slow RPC does not fan out into a burst of parallel calls.
 */
export async function suggestUsernames(seed: string, count = 3): Promise<string[]> {
  const base = sanitizeSeed(seed);
  if (base.length < 3) return [];

  const candidates: string[] = [];
  for (const suffix of SUFFIXES) {
    const candidate = `${base}${suffix}`.slice(0, 20);
    if (candidate.length >= 3 && !candidates.includes(candidate)) candidates.push(candidate);
  }
  for (let n = 2; n <= 9; n += 1) {
    const candidate = `${base}${n}`.slice(0, 20);
    if (!candidates.includes(candidate)) candidates.push(candidate);
  }

  const available: string[] = [];
  for (const candidate of candidates) {
    if (available.length >= count) break;
    if (validateUsername(candidate)) continue;
    try {
      if (await checkUsernameAvailable(candidate)) available.push(candidate);
    } catch {
      // A failed check must not block the form — skip this candidate.
    }
  }
  return available;
}
