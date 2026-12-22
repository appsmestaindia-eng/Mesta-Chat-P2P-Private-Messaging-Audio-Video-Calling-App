import { supabase } from '@/db/supabase';
import type { Database } from '@/types/database.types';

export type FeedbackCategory = Database['public']['Enums']['feedback_category'];
export type FeedbackStatus = Database['public']['Enums']['feedback_status'];

export interface FeedbackDraft {
  rating: number;
  category: FeedbackCategory;
  comment: string;
}

export interface AdminFeedbackRow {
  id: string;
  user_id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
  rating: number;
  category: FeedbackCategory;
  comment: string | null;
  status: FeedbackStatus;
  created_at: string;
}

export const FEEDBACK_CATEGORIES: { value: FeedbackCategory; label: string }[] = [
  { value: 'performance', label: 'Performance' },
  { value: 'messaging', label: 'Messaging' },
  { value: 'calls', label: 'Calls' },
  { value: 'movements', label: 'Movements' },
  { value: 'privacy', label: 'Privacy & Security' },
  { value: 'other', label: 'Other' },
];

export const FEEDBACK_RATINGS: { value: number; emoji: string; label: string }[] = [
  { value: 1, emoji: '😞', label: 'Very unhappy' },
  { value: 2, emoji: '🙁', label: 'Not great' },
  { value: 3, emoji: '😐', label: 'Okay' },
  { value: 4, emoji: '🙂', label: 'Good' },
  { value: 5, emoji: '😍', label: 'Love it' },
];

export const FEEDBACK_STATUSES: { value: FeedbackStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'reviewed', label: 'Reviewed' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'resolved', label: 'Resolved' },
];

export function categoryLabel(value: FeedbackCategory): string {
  return FEEDBACK_CATEGORIES.find((c) => c.value === value)?.label ?? 'Other';
}

export function statusLabel(value: FeedbackStatus): string {
  return FEEDBACK_STATUSES.find((s) => s.value === value)?.label ?? 'New';
}

/** True when today's prompt is still owed to the signed-in user. */
export async function isFeedbackPromptDue(): Promise<boolean> {
  const { data, error } = await supabase.rpc('feedback_prompt_due');
  if (error) throw error;
  return data === true;
}

export async function submitFeedback(draft: FeedbackDraft): Promise<void> {
  const { error } = await supabase.from('feedback').insert({
    rating: draft.rating,
    category: draft.category,
    comment: draft.comment.trim() ? draft.comment.trim() : null,
  });
  if (error) {
    // 23505 = the unique (user_id, feedback_date) constraint: already sent today.
    if (error.code === '23505') return;
    throw error;
  }
}

export async function dismissFeedbackPrompt(): Promise<void> {
  const { error } = await supabase.from('feedback_dismissals').insert({});
  if (error && error.code !== '23505') throw error;
}

export async function listFeedbackForAdmin(): Promise<AdminFeedbackRow[]> {
  const { data, error } = await supabase.rpc('feedback_admin_list');
  if (error) throw error;
  return (data ?? []) as AdminFeedbackRow[];
}

export async function updateFeedbackStatus(id: string, status: FeedbackStatus): Promise<void> {
  const { error } = await supabase.from('feedback').update({ status }).eq('id', id);
  if (error) throw error;
}

export interface FeedbackAnalytics {
  total: number;
  average: number;
  byRating: Record<number, number>;
  byCategory: Record<string, number>;
  byStatus: Record<string, number>;
}

export function computeAnalytics(rows: AdminFeedbackRow[]): FeedbackAnalytics {
  const byRating: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const byCategory: Record<string, number> = {};
  const byStatus: Record<string, number> = {};
  let sum = 0;

  for (const row of rows) {
    byRating[row.rating] = (byRating[row.rating] ?? 0) + 1;
    byCategory[row.category] = (byCategory[row.category] ?? 0) + 1;
    byStatus[row.status] = (byStatus[row.status] ?? 0) + 1;
    sum += row.rating;
  }

  return {
    total: rows.length,
    average: rows.length ? sum / rows.length : 0,
    byRating,
    byCategory,
    byStatus,
  };
}
