import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Copy,
  FileText,
  History,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  POLICY_CATEGORIES,
  archivePolicy,
  createPolicy,
  deletePolicy,
  duplicatePolicy,
  fetchAcceptanceCounts,
  fetchPolicies,
  fetchPolicyAudit,
  fetchPolicyVersions,
  publishPolicy,
  restorePolicy,
  unpublishPolicy,
  updatePolicy,
  type Policy,
  type PolicyAudit,
  type PolicyVersion,
} from '@/services/policies';

const EMPTY: Partial<Policy> = {
  policy_key: '',
  title: '',
  category: POLICY_CATEGORIES[0],
  description: '',
  content: '',
  status: 'draft',
  applies_to: 'both',
  mandatory: false,
  requires_acceptance: false,
  requires_reacceptance: true,
  language: 'en',
  is_public: true,
  jurisdiction: '',
  company_identity: '',
};

export default function AdminPoliciesPage() {
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [audit, setAudit] = useState<PolicyAudit[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');
  const [tab, setTab] = useState<'policies' | 'audit'>('policies');

  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<Partial<Policy>>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [versionsOpen, setVersionsOpen] = useState(false);
  const [versions, setVersions] = useState<PolicyVersion[]>([]);
  const [versionPolicy, setVersionPolicy] = useState<Policy | null>(null);
  const [compare, setCompare] = useState<PolicyVersion | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rows, log, acceptance] = await Promise.all([
        fetchPolicies(),
        fetchPolicyAudit(),
        fetchAcceptanceCounts(),
      ]);
      setPolicies(rows);
      setAudit(log);
      setCounts(acceptance);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Policies could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(
    () => ({
      total: policies.length,
      published: policies.filter((p) => p.status === 'published').length,
      draft: policies.filter((p) => p.status === 'draft').length,
      archived: policies.filter((p) => p.status === 'archived').length,
      acceptance: policies.filter((p) => p.requires_acceptance).length,
      accepted: Object.values(counts).reduce((a, b) => a + b, 0),
    }),
    [policies, counts],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return policies.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (status !== 'all' && p.status !== status) return false;
      if (!needle) return true;
      return [p.title, p.policy_key, p.description].some((v) =>
        v?.toLowerCase().includes(needle),
      );
    });
  }, [policies, query, category, status]);

  const openCreate = () => {
    setDraft({ ...EMPTY });
    setEditingId(null);
    setEditorOpen(true);
  };

  const openEdit = (policy: Policy) => {
    setDraft({ ...policy });
    setEditingId(policy.id);
    setEditorOpen(true);
  };

  const save = async () => {
    if (!draft.title?.trim() || !draft.policy_key?.trim()) {
      toast.error('Title and policy ID are required.');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await updatePolicy(editingId, draft);
        toast.success('Policy saved.');
      } else {
        await createPolicy(draft);
        toast.success('Policy created.');
      }
      setEditorOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The policy could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const openVersions = async (policy: Policy) => {
    setVersionPolicy(policy);
    setCompare(null);
    setVersions(await fetchPolicyVersions(policy.id));
    setVersionsOpen(true);
  };

  return (
    <div className="mx-auto w-full max-w-6xl p-4 md:p-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-balance font-serif text-2xl font-bold">Policies &amp; Legal</h1>
          <p className="text-pretty text-sm text-muted-foreground">
            Draft, version and publish policies. Published versions are immutable.
          </p>
        </div>
        <Button className="shrink-0" onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          New policy
        </Button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {[
          ['Total', stats.total],
          ['Published', stats.published],
          ['Draft', stats.draft],
          ['Archived', stats.archived],
          ['Needs acceptance', stats.acceptance],
          ['Acceptances', stats.accepted],
        ].map(([label, value]) => (
          <Card key={String(label)}>
            <CardContent className="p-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="font-serif text-xl font-bold tabular-nums">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-4 flex gap-1 border-b border-border">
        {(['policies', 'audit'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium capitalize ${
              tab === key
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground'
            }`}
          >
            {key === 'audit' ? 'Audit log' : 'Policies'}
          </button>
        ))}
      </div>

      {tab === 'policies' ? (
        <>
          <div className="mt-3 flex flex-col gap-2 md:flex-row">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search policies"
                className="pl-8"
              />
            </div>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="md:w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {POLICY_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="md:w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="mt-3 overflow-hidden rounded-lg border border-border bg-card">
            {loading && <p className="p-4 text-sm text-muted-foreground">Loading…</p>}
            {!loading && filtered.length === 0 && (
              <p className="p-4 text-sm text-muted-foreground">No policies match.</p>
            )}
            {filtered.map((policy) => (
              <div
                key={policy.id}
                className="flex flex-col gap-2 border-b border-border px-4 py-3 last:border-b-0 md:flex-row md:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-medium">{policy.title}</span>
                    <Badge variant={policy.status === 'published' ? 'default' : 'secondary'}>
                      {policy.status}
                    </Badge>
                    <span className="text-xs text-muted-foreground">v{policy.version}</span>
                    {policy.requires_acceptance && (
                      <Badge variant="outline">acceptance</Badge>
                    )}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {policy.category} · {policy.policy_key}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-1">
                  <Button size="sm" variant="ghost" onClick={() => openEdit(policy)}>
                    <Pencil className="h-4 w-4" />
                    <span className="sr-only md:not-sr-only md:ml-1">Edit</span>
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => void openVersions(policy)}>
                    <History className="h-4 w-4" />
                    <span className="sr-only md:not-sr-only md:ml-1">Versions</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      try {
                        await publishPolicy(policy.id, 'Published from admin');
                        toast.success('Published.');
                        await load();
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : 'Publish failed.');
                      }
                    }}
                  >
                    <Send className="h-4 w-4" />
                    <span className="sr-only md:not-sr-only md:ml-1">Publish</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      await duplicatePolicy(policy);
                      toast.success('Duplicated.');
                      await load();
                    }}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                  {policy.status === 'archived' ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await restorePolicy(policy.id);
                        toast.success('Restored.');
                        await load();
                      }}
                    >
                      <ArchiveRestore className="h-4 w-4" />
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await archivePolicy(policy.id);
                        toast.success('Archived.');
                        await load();
                      }}
                    >
                      <Archive className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    onClick={async () => {
                      if (!window.confirm(`Delete "${policy.title}"? This cannot be undone.`)) {
                        return;
                      }
                      await deletePolicy(policy.id);
                      toast.success('Deleted.');
                      await load();
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="mt-3 overflow-hidden rounded-lg border border-border bg-card">
          {audit.length === 0 && (
            <p className="p-4 text-sm text-muted-foreground">No audit entries yet.</p>
          )}
          {audit.map((entry) => (
            <div key={entry.id} className="border-b border-border px-4 py-2 last:border-b-0">
              <p className="text-sm">
                <span className="font-medium">{entry.action}</span>{' '}
                <span className="text-muted-foreground">{entry.policy_key ?? '—'}</span>
              </p>
              <p className="text-xs text-muted-foreground">
                {new Date(entry.created_at).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      )}

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit policy' : 'New policy'}</DialogTitle>
            <DialogDescription>
              Content is stored as text. Published versions are snapshotted and never overwritten.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="p-title">Title</Label>
                <Input
                  id="p-title"
                  value={draft.title ?? ''}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  className="px-3"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-key">Policy ID</Label>
                <Input
                  id="p-key"
                  value={draft.policy_key ?? ''}
                  onChange={(e) => setDraft({ ...draft, policy_key: e.target.value })}
                  className="px-3"
                />
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select
                  value={draft.category ?? POLICY_CATEGORIES[0]}
                  onValueChange={(v) => setDraft({ ...draft, category: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {POLICY_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Applies to</Label>
                <Select
                  value={draft.applies_to ?? 'both'}
                  onValueChange={(v) =>
                    setDraft({ ...draft, applies_to: v as Policy['applies_to'] })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="both">New and existing</SelectItem>
                    <SelectItem value="new">New users</SelectItem>
                    <SelectItem value="existing">Existing users</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-desc">Description</Label>
              <Textarea
                id="p-desc"
                value={draft.description ?? ''}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                rows={2}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-content">Content</Label>
              <Textarea
                id="p-content"
                value={draft.content ?? ''}
                onChange={(e) => setDraft({ ...draft, content: e.target.value })}
                rows={10}
                placeholder="Write the policy. Markdown-style headings and lists are supported."
              />
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="p-jur">Jurisdiction</Label>
                <Input
                  id="p-jur"
                  value={draft.jurisdiction ?? ''}
                  onChange={(e) => setDraft({ ...draft, jurisdiction: e.target.value })}
                  className="px-3"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-company">Company identity</Label>
                <Input
                  id="p-company"
                  value={draft.company_identity ?? ''}
                  onChange={(e) => setDraft({ ...draft, company_identity: e.target.value })}
                  className="px-3"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-4">
              {(
                [
                  ['requires_acceptance', 'Requires acceptance'],
                  ['mandatory', 'Mandatory'],
                  ['requires_reacceptance', 'Re-accept on update'],
                  ['is_public', 'Publicly accessible'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex min-h-12 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={Boolean(draft[key])}
                    onChange={(e) => setDraft({ ...draft, [key]: e.target.checked })}
                    className="h-4 w-4"
                  />
                  {label}
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditorOpen(false)}>
                Cancel
              </Button>
              <Button disabled={saving} onClick={() => void save()}>
                {saving ? 'Saving…' : 'Save'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={versionsOpen} onOpenChange={setVersionsOpen}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Version history</DialogTitle>
            <DialogDescription>{versionPolicy?.title}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {versions.length === 0 && (
              <p className="text-sm text-muted-foreground">Not published yet.</p>
            )}
            {versions.map((v) => (
              <div key={v.id} className="rounded-md border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium">v{v.version}</span>
                  <span className="text-xs text-muted-foreground">
                    {v.published_at ? new Date(v.published_at).toLocaleString() : '—'}
                  </span>
                </div>
                {v.change_note && (
                  <p className="text-xs text-muted-foreground">{v.change_note}</p>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  className="mt-1"
                  onClick={() => setCompare(compare?.id === v.id ? null : v)}
                >
                  <FileText className="mr-1 h-4 w-4" />
                  {compare?.id === v.id ? 'Hide' : 'View'}
                </Button>
                {compare?.id === v.id && (
                  <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded bg-muted p-2 text-xs">
                    {v.content || '(empty)'}
                  </pre>
                )}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
