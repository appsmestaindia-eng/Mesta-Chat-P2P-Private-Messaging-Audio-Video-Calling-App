import { db } from '@/services/db';

export const POLICY_CATEGORIES = [
  'Legal & Corporate',
  'User Safety',
  'Security',
  'Privacy & Data',
  'Platform Usage',
] as const;

export type PolicyStatus = 'draft' | 'published' | 'archived';

export interface Policy {
  id: string;
  policy_key: string;
  title: string;
  category: string;
  description: string;
  content: string;
  status: PolicyStatus;
  version: number;
  effective_date: string | null;
  applies_to: 'new' | 'existing' | 'both';
  mandatory: boolean;
  requires_acceptance: boolean;
  requires_reacceptance: boolean;
  language: string;
  is_public: boolean;
  jurisdiction: string;
  company_identity: string;
  legal_review_required: boolean;
  legal_reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PolicyVersion {
  id: string;
  policy_id: string;
  version: number;
  title: string;
  content: string;
  change_note: string;
  published_at: string | null;
  created_at: string;
}

export interface PolicyAudit {
  id: string;
  policy_key: string | null;
  action: string;
  detail: Record<string, unknown>;
  created_at: string;
}

export async function fetchPolicies(): Promise<Policy[]> {
  const { data, error } = await db
    .from('policies')
    .select('*')
    .order('category')
    .order('title');
  if (error) throw new Error(error.message);
  return (data ?? []) as Policy[];
}

/**
 * Published, publicly visible policies. Readable without a session — the
 * `policies_public_read` RLS policy allows anon access to exactly this set, so
 * a policy published by a super admin appears here immediately.
 */
export async function fetchPublicPolicies(): Promise<Policy[]> {
  const { data, error } = await db
    .from('policies')
    .select('*')
    .eq('status', 'published')
    .eq('is_public', true)
    .order('category')
    .order('title');
  if (error) throw new Error(error.message);
  return (data ?? []) as Policy[];
}

export async function fetchPublicPolicy(policyKey: string): Promise<Policy | null> {
  const { data, error } = await db
    .from('policies')
    .select('*')
    .eq('policy_key', policyKey)
    .eq('status', 'published')
    .eq('is_public', true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Policy | null) ?? null;
}

export async function fetchPolicyVersions(policyId: string): Promise<PolicyVersion[]> {
  const { data } = await db
    .from('policy_versions')
    .select('*')
    .eq('policy_id', policyId)
    .order('version', { ascending: false });
  return (data ?? []) as PolicyVersion[];
}

export async function fetchPolicyAudit(limit = 100): Promise<PolicyAudit[]> {
  const { data } = await db
    .from('policy_audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  return (data ?? []) as PolicyAudit[];
}

export async function fetchAcceptanceCounts(): Promise<Record<string, number>> {
  const { data } = await db.from('policy_acceptances').select('policy_id');
  const counts: Record<string, number> = {};
  for (const row of (data ?? []) as { policy_id: string }[]) {
    counts[row.policy_id] = (counts[row.policy_id] ?? 0) + 1;
  }
  return counts;
}

export async function createPolicy(input: Partial<Policy>): Promise<Policy> {
  const { data, error } = await db.from('policies').insert(input).select().single();
  if (error) throw new Error(error.message);
  return data as Policy;
}

export async function updatePolicy(id: string, patch: Partial<Policy>): Promise<void> {
  const { error } = await db
    .from('policies')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deletePolicy(id: string): Promise<void> {
  const { error } = await db.from('policies').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function duplicatePolicy(policy: Policy): Promise<Policy> {
  const suffix = Date.now().toString(36);
  return createPolicy({
    policy_key: `${policy.policy_key}-copy-${suffix}`,
    title: `${policy.title} (copy)`,
    category: policy.category,
    description: policy.description,
    content: policy.content,
    status: 'draft',
    requires_acceptance: policy.requires_acceptance,
    mandatory: policy.mandatory,
    is_public: policy.is_public,
    jurisdiction: policy.jurisdiction,
    company_identity: policy.company_identity,
  });
}

export async function publishPolicy(id: string, note: string): Promise<void> {
  const { error } = await db.rpc('publish_policy', {
    p_policy_id: id,
    p_change_note: note,
  });
  if (error) throw new Error(error.message);
}

export async function unpublishPolicy(id: string): Promise<void> {
  await updatePolicy(id, { status: 'draft' });
}

export async function archivePolicy(id: string): Promise<void> {
  const { error } = await db
    .from('policies')
    .update({ status: 'archived', archived_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function restorePolicy(id: string): Promise<void> {
  const { error } = await db
    .from('policies')
    .update({ status: 'draft', archived_at: null })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export interface PendingPolicy {
  policy_id: string;
  policy_key: string;
  title: string;
  version: number;
  content: string;
}

export async function fetchPendingAcceptances(): Promise<PendingPolicy[]> {
  const { data } = await db.rpc('pending_policy_acceptances');
  return (data ?? []) as PendingPolicy[];
}

export async function acceptPolicy(policyId: string, version: number): Promise<void> {
  const { error } = await db.rpc('accept_policy', {
    p_policy_id: policyId,
    p_version: version,
  });
  if (error) throw new Error(error.message);
}
