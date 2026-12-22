import { CheckCircle2, Download, ExternalLink, FileJson, Loader2, RefreshCw, ShieldCheck, Upload, XCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/db/supabase';
import { LIVE_URL, validateAssetLinks } from '@/lib/assetLinks';

const ROW_ID = 'assetlinks';

type StoredRow = { content: string; updated_at: string };

/** Narrow view of the table so the page does not depend on generated types. */
const table = supabase as unknown as {
  from: (name: 'app_links') => {
    select: (cols: string) => {
      eq: (col: string, value: string) => {
        maybeSingle: () => Promise<{ data: StoredRow | null; error: { message: string } | null }>;
      };
    };
    upsert: (row: Record<string, unknown>) => Promise<{ error: { message: string } | null }>;
  };
};

type VerifyResult = {
  at: string;
  status: number;
  contentType: string | null;
  redirected: boolean;
  matchesStored: boolean;
  bodyOk: boolean;
  error?: string;
};

export default function AdminDeepLinksPage() {
  const [loading, setLoading] = useState(true);
  const [stored, setStored] = useState<StoredRow | null>(null);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verify, setVerify] = useState<VerifyResult | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await table.from('app_links').select('content, updated_at').eq('id', ROW_ID).maybeSingle();
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setStored(data);
    setDraft(data?.content ?? '');
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const validation = useMemo(() => (draft.trim() ? validateAssetLinks(draft) : null), [draft]);
  const dirty = (stored?.content ?? '') !== (draft.trim() ? validation?.ok ? validation.pretty : draft : '');

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 64 * 1024) {
      toast.error('The file is larger than 64 KB.');
      return;
    }
    const text = await file.text();
    const result = validateAssetLinks(text);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setDraft(result.pretty);
    toast.success(`${file.name} validated. Press Save to store it.`);
  };

  const save = async () => {
    if (!validation?.ok) {
      toast.error(validation?.error ?? 'The JSON is not valid.');
      return;
    }
    setSaving(true);
    const { error } = await table.from('app_links').upsert({
      id: ROW_ID,
      content: validation.pretty,
      updated_at: new Date().toISOString(),
    });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setStored({ content: validation.pretty, updated_at: new Date().toISOString() });
    toast.success('Saved. The published file is updated on the next deploy.');
  };

  const download = () => {
    const body = stored?.content ?? draft;
    if (!body) return;
    const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'assetlinks.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const runVerify = async () => {
    setVerifying(true);
    const at = new Date().toISOString();
    try {
      // redirect: 'manual' surfaces a 301/302 as an opaque redirect instead of
      // following it, which is the only way to prove the URL answers directly.
      const res = await fetch(`${LIVE_URL}?t=${Date.now()}`, { cache: 'no-store', redirect: 'manual' });
      const redirected = res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400);
      const contentType = res.headers.get('content-type');
      let bodyOk = false;
      let matchesStored = false;
      if (!redirected && res.status === 200) {
        const text = await res.text();
        const parsed = validateAssetLinks(text);
        bodyOk = parsed.ok;
        if (parsed.ok && stored?.content) {
          matchesStored = JSON.stringify(JSON.parse(text)) === JSON.stringify(JSON.parse(stored.content));
        }
      }
      setVerify({ at, status: res.status, contentType, redirected, matchesStored, bodyOk });
    } catch (err) {
      setVerify({
        at,
        status: 0,
        contentType: null,
        redirected: false,
        matchesStored: false,
        bodyOk: false,
        error: err instanceof Error ? err.message : 'The request failed.',
      });
    } finally {
      setVerifying(false);
    }
  };

  const status = (ok: boolean, label: string) => (
    <span className="inline-flex items-center gap-1.5 text-sm">
      {ok ? (
        <CheckCircle2 className="h-4 w-4 text-primary" />
      ) : (
        <XCircle className="h-4 w-4 text-muted-foreground" />
      )}
      {label}
    </span>
  );

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div>
        <p className="ed-meta">Super Admin</p>
        <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight md:text-3xl">Deep Links &amp; App Links</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Manage the Android Digital Asset Links file. Android fetches it to prove that this domain and the
          Mesta Chat app belong to the same owner.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4" /> Published address
          </CardTitle>
          <CardDescription className="break-all">{LIVE_URL}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" size="sm" className="gap-2" onClick={() => void runVerify()} disabled={verifying}>
              {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              Verify App Links
            </Button>
            <a
              href={LIVE_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-primary underline-offset-4 hover:underline"
            >
              Open in a new tab <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {verify && (
            <div className="space-y-1.5 rounded-md border border-border bg-muted/40 p-3">
              <p className="ed-meta">Checked {new Date(verify.at).toLocaleString()}</p>
              {verify.error ? (
                <p className="text-sm text-muted-foreground">{verify.error}</p>
              ) : (
                <div className="grid gap-1.5 md:grid-cols-2">
                  {status(verify.status === 200, `HTTP ${verify.status}`)}
                  {status(!verify.redirected, verify.redirected ? 'Redirected' : 'No redirect')}
                  {status(
                    (verify.contentType ?? '').includes('application/json'),
                    verify.contentType ?? 'No content type',
                  )}
                  {status(verify.bodyOk, verify.bodyOk ? 'Valid JSON' : 'Invalid JSON')}
                  {status(verify.matchesStored, verify.matchesStored ? 'Matches saved file' : 'Differs from saved file')}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileJson className="h-4 w-4" /> Current file
          </CardTitle>
          <CardDescription>
            {loading
              ? 'Loading…'
              : stored
                ? `Last updated ${new Date(stored.updated_at).toLocaleString()}`
                : 'No file has been saved yet.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <Skeleton className="h-32 w-full" />
          ) : stored ? (
            <>
              <pre className="max-h-72 overflow-auto rounded-md border border-border bg-muted/40 p-3 text-xs leading-relaxed">
                {stored.content}
              </pre>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" className="gap-2" onClick={download}>
                  <Download className="h-4 w-4" /> Download
                </Button>
                <Button variant="outline" size="sm" className="gap-2" onClick={() => setDraft(stored.content)}>
                  <Upload className="h-4 w-4" /> Load into editor
                </Button>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Upload an assetlinks.json below. Nothing is claimed for this domain until a file is saved.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Upload className="h-4 w-4" /> Upload or replace
          </CardTitle>
          <CardDescription>
            The JSON is validated before it is stored. Replacing the file keeps the previous content until you
            press Save, so a bad upload cannot break the current configuration.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-md border border-border bg-background px-4 text-sm font-medium">
            <Upload className="h-4 w-4" />
            Choose assetlinks.json
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(event) => {
                void onFile(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
          </label>

          <Textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={'[\n  {\n    "relation": "delegate_permission/common.handle_all_urls",\n    "target": { "namespace": "android_app", "package_name": "…", "sha256_cert_fingerprints": ["…"] }\n  }\n]'}
            className="min-h-48 font-mono text-xs"
            spellCheck={false}
          />

          {validation && !validation.ok && (
            <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground">
              {validation.error}
            </p>
          )}
          {validation?.ok && (
            <p className="text-sm text-muted-foreground">Valid Digital Asset Links JSON.</p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button className="gap-2" onClick={() => void save()} disabled={!validation?.ok || saving || !dirty}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              Save
            </Button>
            <Button variant="outline" onClick={() => setDraft(stored?.content ?? '')} disabled={!dirty}>
              Discard changes
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">How publishing works</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          <p>
            Saving stores the file here and records who changed it. The address Android requests is served from
            the site&apos;s static <code className="rounded bg-muted px-1">.well-known</code> directory, which is
            written at build time — a browser cannot write to it at runtime.
          </p>
          <p>
            So after saving, download the file, place it at{' '}
            <code className="rounded bg-muted px-1">public/.well-known/assetlinks.json</code>, and publish. The
            Verify button above then confirms the live address answers 200 with{' '}
            <code className="rounded bg-muted px-1">application/json</code>, no redirect, and the same content.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
