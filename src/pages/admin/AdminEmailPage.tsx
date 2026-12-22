import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Loader2,
  Mail,
  Pencil,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/db/supabase';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';

interface DomainRow {
  name: string;
  status: string;
}

interface StatusPayload {
  connected: boolean;
  senderConfigured: boolean;
  sender?: string;
  domains: DomainRow[];
  error?: string;
}

interface TemplateRow {
  key: string;
  displayName: string;
  defaultSubject: string;
  subject: string;
  bodyHtml: string;
  bodyText: string;
  enabled: boolean;
  customized: boolean;
  updatedAt: string | null;
}

interface LogRow {
  id: string;
  recipient: string;
  subject: string;
  email_type: string;
  provider_message_id: string | null;
  status: string;
  error_code: string | null;
  created_at: string;
}

async function callEmail(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('send-email', { body });
  if (error) {
    let message = error.message;
    const response = (error as { context?: Response }).context;
    if (response && typeof response.clone === 'function') {
      try {
        const payload = (await response.clone().json()) as { error?: { code?: string } };
        if (payload?.error?.code) message = payload.error.code;
      } catch {
        // Keep the generic message when the body is not JSON.
      }
    }
    throw new Error(message);
  }
  return data as Record<string, unknown>;
}

const STATUS_TONE: Record<string, string> = {
  sent: 'bg-muted text-foreground',
  delivered: 'bg-primary/10 text-primary',
  queued: 'bg-muted text-muted-foreground',
  delayed: 'bg-muted text-muted-foreground',
  bounced: 'bg-destructive/10 text-destructive',
  complained: 'bg-destructive/10 text-destructive',
  failed: 'bg-destructive/10 text-destructive',
  not_configured: 'bg-muted text-muted-foreground',
  unknown: 'bg-muted text-muted-foreground',
};

export default function AdminEmailPage() {
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [testRecipient, setTestRecipient] = useState('');
  const [sending, setSending] = useState(false);

  const [editing, setEditing] = useState<TemplateRow | null>(null);
  const [draftSubject, setDraftSubject] = useState('');
  const [draftHtml, setDraftHtml] = useState('');
  const [draftText, setDraftText] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [statusResult, templateResult, logResult] = await Promise.allSettled([
      callEmail({ action: 'status' }),
      callEmail({ action: 'get_templates' }),
      callEmail({ action: 'list_logs' }),
    ]);

    if (statusResult.status === 'fulfilled') {
      setStatus(statusResult.value as unknown as StatusPayload);
    } else {
      setStatus({ connected: false, senderConfigured: false, domains: [], error: statusResult.reason?.message });
    }
    if (templateResult.status === 'fulfilled') {
      setTemplates((templateResult.value.templates as TemplateRow[]) ?? []);
    }
    if (logResult.status === 'fulfilled') {
      setLogs((logResult.value.logs as LogRow[]) ?? []);
    }
  }, []);

  useEffect(() => {
    void load().finally(() => setLoading(false));
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const sendTest = async () => {
    const recipient = testRecipient.trim();
    if (!recipient) {
      toast.error('Enter a recipient address.');
      return;
    }
    setSending(true);
    try {
      const result = await callEmail({ action: 'send_test', arguments: { recipient } });
      if (result.ok) {
        toast.success('Test email accepted by Resend.');
      } else {
        toast.error(`Not sent: ${String(result.error ?? 'unknown')}`);
      }
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The test email could not be sent.');
    } finally {
      setSending(false);
    }
  };

  const openEditor = (row: TemplateRow) => {
    setEditing(row);
    setDraftSubject(row.subject);
    setDraftHtml(row.bodyHtml);
    setDraftText(row.bodyText);
  };

  const saveTemplate = async () => {
    if (!editing) return;
    if (!draftSubject.trim()) {
      toast.error('A subject is required.');
      return;
    }
    setSaving(true);
    try {
      await callEmail({
        action: 'save_template',
        arguments: {
          key: editing.key,
          subject: draftSubject,
          bodyHtml: draftHtml,
          bodyText: draftText,
        },
      });
      toast.success('Template saved.');
      setEditing(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The template could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const verifiedDomain = status?.domains.find((d) => d.status === 'verified');

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-balance md:text-2xl">Email Service</h1>
          <p className="text-sm text-muted-foreground text-pretty">
            Resend is the sending provider for transactional email.
          </p>
        </div>
        <Button variant="outline" onClick={() => void refresh()} disabled={refreshing} className="shrink-0">
          {refreshing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
          Refresh
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Integration status</CardTitle>
          <CardDescription>
            The API key is held in server-side function secrets and is never sent to the browser.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <Skeleton className="h-20 w-full" />
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">Connection</p>
                  <div className="flex items-center gap-2">
                    {status?.connected ? (
                      <Check className="h-4 w-4 text-primary" />
                    ) : (
                      <X className="h-4 w-4 text-destructive" />
                    )}
                    <span className="text-sm">{status?.connected ? 'Connected' : 'Not connected'}</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">Sender</p>
                  <div className="flex items-center gap-2">
                    {status?.senderConfigured ? (
                      <Check className="h-4 w-4 text-primary" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-destructive" />
                    )}
                    <span className="text-sm break-words">
                      {status?.senderConfigured ? status.sender : 'No verified sending domain'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Domains</p>
                {status?.domains.length ? (
                  <div className="flex flex-wrap gap-2">
                    {status.domains.map((domain) => (
                      <Badge key={domain.name} variant="secondary" className="gap-1">
                        {domain.name}
                        <span className="text-muted-foreground">· {domain.status}</span>
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-pretty">
                    No domain is registered in Resend. Add and verify a domain on the Resend
                    Domains page before any email can be delivered.
                  </p>
                )}
              </div>

              {!verifiedDomain && (
                <div className="flex items-start gap-2 rounded-lg border border-border bg-muted px-3 py-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <p className="text-xs text-muted-foreground text-pretty">
                    Sending is disabled until a domain shows as verified. Test sends will report
                    SENDER_NOT_CONFIGURED rather than pretending to succeed.
                  </p>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Send a test email</CardTitle>
          <CardDescription>Delivers one real email through Resend to the address you enter.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="test-recipient">Recipient</Label>
            <Input
              id="test-recipient"
              type="email"
              value={testRecipient}
              onChange={(event) => setTestRecipient(event.target.value)}
              placeholder="you@yourdomain.com"
              className="px-2"
            />
          </div>
          <Button onClick={() => void sendTest()} disabled={sending}>
            {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
            Send test email
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Templates</CardTitle>
          <CardDescription>
            Subject and body overrides. An empty body falls back to the built-in template.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-32 w-full" />
          ) : (
            <div className="w-full max-w-full overflow-x-auto bg-card">
              <Table className="[&>div]:max-w-full">
                <TableHeader>
                  <TableRow>
                    <TableHead className="whitespace-nowrap">Template</TableHead>
                    <TableHead className="whitespace-nowrap">Subject</TableHead>
                    <TableHead className="whitespace-nowrap">State</TableHead>
                    <TableHead className="whitespace-nowrap text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {templates.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell className="whitespace-nowrap font-medium">{row.displayName}</TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{row.subject}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant="secondary">
                          {row.customized ? 'Customized' : 'Default'}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right">
                        <Button variant="ghost" size="sm" onClick={() => openEditor(row)}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Edit
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Email activity</CardTitle>
          <CardDescription>
            Delivery states come from Resend webhooks. Nothing is inferred.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Skeleton className="h-32 w-full" />
          ) : logs.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <Mail className="h-6 w-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No email has been sent yet.</p>
            </div>
          ) : (
            <div className="w-full max-w-full overflow-x-auto bg-card">
              <Table className="[&>div]:max-w-full">
                <TableHeader>
                  <TableRow>
                    <TableHead className="whitespace-nowrap">Recipient</TableHead>
                    <TableHead className="whitespace-nowrap">Subject</TableHead>
                    <TableHead className="whitespace-nowrap">Type</TableHead>
                    <TableHead className="whitespace-nowrap">Message ID</TableHead>
                    <TableHead className="whitespace-nowrap">Sent</TableHead>
                    <TableHead className="whitespace-nowrap">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="whitespace-nowrap">{row.recipient}</TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{row.subject}</TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{row.email_type}</TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                        {row.provider_message_id ?? '—'}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {new Date(row.created_at).toLocaleString()}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <span className={`rounded px-2 py-0.5 text-xs ${STATUS_TONE[row.status] ?? 'bg-muted text-muted-foreground'}`}>
                          {row.status}
                        </span>
                        {row.error_code && (
                          <span className="ml-2 text-xs text-muted-foreground">{row.error_code}</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-balance">{editing?.displayName}</DialogTitle>
            <DialogDescription className="text-pretty">
              Leave the body empty to use the built-in template.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="template-subject">Subject</Label>
              <Input
                id="template-subject"
                value={draftSubject}
                onChange={(event) => setDraftSubject(event.target.value)}
                className="px-2"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="template-html">HTML body</Label>
              <Textarea
                id="template-html"
                value={draftHtml}
                onChange={(event) => setDraftHtml(event.target.value)}
                rows={8}
                placeholder={editing?.defaultSubject}
                className="px-2 font-mono text-xs"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="template-text">Plain text body</Label>
              <Textarea
                id="template-text"
                value={draftText}
                onChange={(event) => setDraftText(event.target.value)}
                rows={4}
                className="px-2 font-mono text-xs"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void saveTemplate()} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save template
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
