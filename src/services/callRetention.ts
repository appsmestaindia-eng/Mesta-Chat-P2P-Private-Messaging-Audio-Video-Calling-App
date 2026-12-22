import { supabase } from '@/db/supabase';

const KEY = 'mesta:call-retention-days';

export const CALL_RETENTION_OPTIONS = [
  { value: 0, label: 'Never' },
  { value: 1, label: '24 hours' },
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
] as const;

export function getCallRetentionDays(): number {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw === null ? 0 : Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function setCallRetentionDays(days: number): void {
  try {
    window.localStorage.setItem(KEY, String(days));
  } catch {
    /* storage unavailable — the setting simply does not persist */
  }
}

/**
 * Deletes call records older than the configured window. Returns how many
 * rows were removed so the caller can report it honestly.
 */
export async function applyCallRetention(): Promise<number> {
  const days = getCallRetentionDays();
  if (days <= 0) return 0;
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from('calls')
    .delete()
    .lt('started_at', cutoff)
    .select('id');
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data.length : 0;
}
