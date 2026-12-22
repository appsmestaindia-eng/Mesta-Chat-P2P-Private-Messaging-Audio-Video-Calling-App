import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  FileJson,
  Flame,
  Loader2,
  RefreshCw,
  Save,
  Send,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/db/supabase';
import { readServiceAccount } from '@/lib/firebaseServiceAccount';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

interface FcmConfig {
  enabled: boolean;
  projectId: string;
  clientEmail: string;
  hasPrivateKey: boolean;
  updatedAt: string | null;
  activeTokens: number;
}

interface TestResult {
  device: string;
  ok: boolean;
  error?: string;
}

const EMPTY: FcmConfig = {
  enabled: false,
  projectId: '',
  clientEmail: '',
  hasPrivateKey: false,
  updatedAt: null,
  activeTokens: 0,
};

const MAX_FILE_BYTES = 1024 * 1024;

async function callFcmAdmin(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('fcm-admin', { body });
  if (error) {
    // supabase-js collapses every non-2xx into one generic message. The reason
    // the server actually gave is in the response body, so read it before
    // giving up — otherwise a precise validation error reads as a mystery.
    let message = error.message;
    const response = (error as { context?: Response }).context;
    if (response && typeof response.clone === 'function') {
      try {
        const payload = (await response.clone().json()) as { error?: unknown };
        if (typeof payload?.error === 'string' && payload.error) message = payload.error;
      } catch {
        // Body was not JSON — keep the transport message.
      }
    }
    throw new Error(message);
  }
  if (data?.error) throw new Error(String(data.error));
  return data as Record<string, unknown>;
}

/**
 * Firebase credentials for the Android APK.
 *
 * The private key is write-only: it is stored in a table with no client
 * policies and is never returned here. It can be pasted or loaded from a
 * service-account JSON file, and in both cases it is held in memory only —
 * never rendered, never logged.
 */
export default function AdminFirebasePage() {
  const [config, setConfig] = useState<FcmConfig>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [projectId, setProjectId] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [fileKey, setFileKey] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testTitle, setTestTitle] = useState('Mesta Chat test');
  const [testBody, setTestBody] = useState('FCM delivery is working on this device.');
  const [testScope, setTestScope] = useState<'mine' | 'all'>('mine');
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await callFcmAdmin({ action: 'get' });
      const next: FcmConfig = {
        enabled: data.enabled === true,
        projectId: String(data.projectId ?? ''),
        clientEmail: String(data.clientEmail ?? ''),
        hasPrivateKey: data.hasPrivateKey === true,
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
        activeTokens: Number(data.activeTokens ?? 0),
      };
      setConfig(next);
      setEnabled(next.enabled);
      setProjectId(next.projectId);
      setClientEmail(next.clientEmail);
      setPrivateKey('');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not load the FCM configuration.';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const clearFile = () => {
    setFileKey('');
    setFileName(null);
    setFileError(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleFile = async (file: File) => {
    setFileError(null);
    setError(null);

    if (file.size > MAX_FILE_BYTES) {
      setFileError('That file is larger than 1 MB. A service account JSON is a few kilobytes.');
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      setFileError('That file is not valid JSON.');
      return;
    }

    const result = readServiceAccount(parsed);
    if (!result.ok) {
      setFileError(result.error);
      return;
    }

    setProjectId(result.fields.projectId);
    setClientEmail(result.fields.clientEmail);
    setFileKey(result.fields.privateKey);
    setFileName(file.name);
    setPrivateKey('');
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await callFcmAdmin({
        action: 'save',
        enabled,
        projectId,
        clientEmail,
        privateKey: fileKey || privateKey,
      });
      setPrivateKey('');
      clearFile();
      await load();
      toast.success('Firebase configuration saved.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The configuration could not be saved.';
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    setTesting(true);
    setError(null);
    setTestResults([]);
    try {
      const data = await callFcmAdmin({
        action: 'test',
        title: testTitle,
        body: testBody,
        scope: testScope,
      });
      const results = Array.isArray(data.results) ? (data.results as TestResult[]) : [];
      setTestResults(results);
      if (data.ok === true) {
        toast.success(`Test push sent to ${data.sent} of ${data.total} device(s).`);
      } else {
        const message = String(data.error ?? 'The test notification was not delivered.');
        setError(message);
        toast.error(message);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The test notification failed.';
      setError(message);
      toast.error(message);
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 p-4 md:p-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
      <div>
        <p className="ed-meta">Delivery</p>
        <h1 className="mt-1 flex items-center gap-2 font-serif text-2xl font-bold tracking-tight md:text-3xl">
          <Flame className="h-6 w-6 shrink-0 text-primary" />
          Firebase (FCM)
        </h1>
        <p className="mt-2 max-w-prose text-pretty text-sm text-muted-foreground">
          Push delivery for the Android APK. Web Push keeps working independently — a user can have
          a browser subscription and an Android device at the same time.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-primary/40 bg-card p-4">
          <p className="text-xs font-medium text-foreground">
            Service account JSON <span className="text-primary">— this page</span>
          </p>
          <p className="mt-1 text-pretty text-xs text-muted-foreground">
            Server credentials. Holds <code>project_id</code>, <code>client_email</code> and{' '}
            <code>private_key</code>. Stays on the server and signs the FCM requests.
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs font-medium text-foreground">google-services.json</p>
          <p className="mt-1 text-pretty text-xs text-muted-foreground">
            Android client configuration. Belongs in the APK build, not here. It cannot send a
            notification and will be rejected if uploaded.
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">Enable FCM delivery</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              When off, no FCM request is made and Android devices receive nothing.
            </p>
          </div>
          <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Enable FCM delivery" />
        </div>
      </div>

      <div className="space-y-4 rounded-lg border border-border bg-card p-4">
        <div className="flex items-start gap-3">
          <FileJson className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">Upload service account JSON</p>
            <p className="mt-0.5 text-pretty text-xs text-muted-foreground">
              Firebase console → Project settings → Service accounts → Generate new private key.
            </p>
          </div>
        </div>

        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const dropped = event.dataTransfer.files?.[0];
            if (dropped) void handleFile(dropped);
          }}
          className={`flex flex-col items-center gap-2 rounded-md border border-dashed p-4 text-center transition-colors ${
            dragging ? 'border-primary bg-primary/5' : 'border-border bg-muted/30'
          }`}
        >
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={(event) => {
              const picked = event.target.files?.[0];
              if (picked) void handleFile(picked);
            }}
          />
          <Button variant="outline" onClick={() => fileRef.current?.click()} className="gap-2">
            <Upload className="h-4 w-4" />
            Choose file
          </Button>
          <p className="text-xs text-muted-foreground">or drop the file here</p>
        </div>

        {fileName && (
          <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2">
            <Check className="h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0 flex-1 truncate text-xs text-foreground">{fileName}</span>
            <span className="shrink-0 text-xs text-muted-foreground">key loaded</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFile}
              className="shrink-0 gap-1"
              aria-label="Remove uploaded file"
            >
              <X className="h-3.5 w-3.5" />
              Remove
            </Button>
          </div>
        )}

        {fileError && (
          <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
            <p className="min-w-0 break-words text-xs text-destructive">{fileError}</p>
          </div>
        )}
      </div>

      <div className="space-y-4 rounded-lg border border-border bg-card p-4">
        <p className="text-sm font-medium text-foreground">Or enter the fields manually</p>

        <div className="space-y-1.5">
          <Label htmlFor="fcm-project">Project ID</Label>
          <Input
            id="fcm-project"
            value={projectId}
            onChange={(event) => setProjectId(event.target.value)}
            placeholder="mesta-chat-1a2b3"
            autoComplete="off"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="fcm-email">Client email</Label>
          <Input
            id="fcm-email"
            value={clientEmail}
            onChange={(event) => setClientEmail(event.target.value)}
            placeholder="firebase-adminsdk-xxxxx@mesta-chat.iam.gserviceaccount.com"
            autoComplete="off"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="fcm-key">Private key</Label>
          {fileKey ? (
            <div className="rounded-md border border-border bg-muted/40 p-3">
              <p className="text-xs font-medium text-foreground">Private key loaded from file</p>
              <p className="mt-0.5 text-pretty text-xs text-muted-foreground">
                Held in memory and sent straight to the server. It is never displayed here.
              </p>
            </div>
          ) : (
            <Textarea
              id="fcm-key"
              value={privateKey}
              onChange={(event) => setPrivateKey(event.target.value)}
              placeholder={
                config.hasPrivateKey
                  ? 'A key is already stored. Leave this empty to keep it.'
                  : '-----BEGIN PRIVATE KEY-----\n…\n-----END PRIVATE KEY-----'
              }
              rows={5}
              className="font-mono text-xs"
              autoComplete="off"
              spellCheck={false}
            />
          )}
          <p className="text-xs text-muted-foreground">
            {config.hasPrivateKey
              ? 'A private key is stored. It is never sent back to this page.'
              : 'Paste the private_key value from the service account JSON, or upload the file above.'}
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
            <p className="min-w-0 break-words text-xs text-destructive">{error}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => void save()} disabled={saving} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? 'Saving…' : 'Save'}
          </Button>
          <Button variant="ghost" onClick={() => void load()} className="gap-2">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      <div className="space-y-4 rounded-lg border border-border bg-card p-4">
        <div>
          <p className="text-sm font-medium text-foreground">Send a sample push</p>
          <p className="mt-0.5 text-pretty text-xs text-muted-foreground">
            Delivers a real FCM message through the saved service account. The device needs the APK
            installed and an account signed in.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="test-title">Title</Label>
          <Input
            id="test-title"
            value={testTitle}
            onChange={(event) => setTestTitle(event.target.value)}
            maxLength={120}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="test-body">Message</Label>
          <Textarea
            id="test-body"
            value={testBody}
            onChange={(event) => setTestBody(event.target.value)}
            rows={2}
            maxLength={400}
          />
        </div>

        <div className="space-y-1.5">
          <Label>Send to</Label>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={testScope === 'mine' ? 'default' : 'outline'}
              onClick={() => setTestScope('mine')}
            >
              This account
            </Button>
            <Button
              size="sm"
              variant={testScope === 'all' ? 'default' : 'outline'}
              onClick={() => setTestScope('all')}
            >
              All devices
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => void test()}
            disabled={testing || !config.enabled || !config.hasPrivateKey}
            className="gap-2"
          >
            {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {testing ? 'Sending…' : 'Send sample push'}
          </Button>
        </div>
        {(!config.enabled || !config.hasPrivateKey) && (
          <p className="text-xs text-muted-foreground">
            Sending unlocks once FCM is enabled and a private key is saved.
          </p>
        )}

        {testResults.length > 0 && (
          <div className="space-y-1.5">
            {testResults.map((result, index) => (
              <div
                key={`${result.device}-${index}`}
                className="flex items-start gap-2 rounded-md border border-border bg-muted/40 px-3 py-2"
              >
                {result.ok ? (
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs text-foreground">{result.device}</p>
                  {result.error && (
                    <p className="mt-0.5 break-words text-xs text-destructive">{result.error}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Registered Android devices</p>
          <p className="mt-1 text-2xl font-semibold text-foreground">{config.activeTokens}</p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Last updated</p>
          <p className="mt-1 text-sm font-medium text-foreground">
            {config.updatedAt ? new Date(config.updatedAt).toLocaleString() : 'Never'}
          </p>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-4">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <div className="min-w-0 space-y-1 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">The APK must supply the token</p>
          <p className="text-pretty">
            This page configures delivery only. The Android wrapper still has to add the Firebase
            SDK, create the notification channels <code>mesta_messages</code> and{' '}
            <code>mesta_calls</code>, and expose <code>MestaNative.getFcmToken()</code>,{' '}
            <code>deleteFcmToken()</code> and <code>onTokenRefresh()</code>. Until it does, the
            device count stays at zero and no notification can be delivered.
          </p>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-border bg-card p-4">
        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="text-pretty text-xs text-muted-foreground">
          Privacy rules are applied before either transport is touched: App Lock redaction, Secret
          Chat suppression and lock-screen visibility all come from the same decision that already
          governs Web Push.
        </p>
      </div>
    </div>
  );
}
