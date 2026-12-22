import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Info,
  Loader2,
  RefreshCw,
  Save,
  ShieldCheck,
  ShieldOff,
  SlidersHorizontal,
} from 'lucide-react';
import { toast } from 'sonner';
import { adminListSettings, adminUpdateSetting } from '@/services/api';
import type { PlatformSetting } from '@/types/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { sanitizeIceServers } from '@/lib/iceServers';
import { fetchTurnStatus, type TurnStatus } from '@/lib/turnCredentials';

type ValueKind = 'boolean' | 'number' | 'string' | 'json';
type Draft = { raw: string; bool: boolean };

const SECTIONS: { title: string; description: string; keys: string[] }[] = [
  {
    title: 'Registration & access',
    description: 'Who may create an account and how sign-in attempts are throttled.',
    keys: [
      'registration_open',
      'email_verification_required',
      'login_max_attempts',
      'login_lockout_minutes',
    ],
  },
  {
    title: 'Messaging',
    description: 'Limits and defaults applied to conversations, disappearing messages and stories.',
    keys: ['max_group_members', 'disappearing_default_seconds', 'story_ttl_hours'],
  },
  {
    title: 'Email delivery',
    description: 'How verification codes are delivered and how long they remain valid.',
    keys: ['email_delivery_mode', 'verification_code_ttl_minutes', 'verification_max_attempts'],
  },
  {
    title: 'Calls',
    description: 'TURN fallback used when a direct peer connection cannot be established.',
    keys: ['turn_servers'],
  },
];

function valueKind(value: unknown): ValueKind {
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'string') return 'string';
  return 'json';
}

function draftFromValue(value: unknown): Draft {
  return {
    raw: typeof value === 'string' ? value : JSON.stringify(value, null, 2),
    bool: value === true,
  };
}

function kindLabel(kind: ValueKind): string {
  if (kind === 'boolean') return 'Boolean';
  if (kind === 'number') return 'Number';
  if (kind === 'string') return 'Text';
  return 'JSON';
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Server-side relay readiness. The permanent TURN secret lives in the Edge
 * Function environment, so this reports whether one exists and which
 * transports the host will serve — never the secret itself.
 */
function TurnStatusPanel() {
  const [status, setStatus] = useState<TurnStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetchTurnStatus()
      .then((next) => {
        if (alive) setStatus(next);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="border-t border-border px-4 py-3 md:px-5">
        <p className="text-xs text-muted-foreground">Checking relay configuration…</p>
      </div>
    );
  }

  if (!status) {
    return (
      <div className="border-t border-border px-4 py-3 md:px-5">
        <p className="text-xs text-muted-foreground">
          Relay status is unavailable. Only a super admin can read it.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2 border-t border-border px-4 py-3 md:px-5">
      <p className="text-xs font-medium">
        Server relay:{' '}
        <span className={status.configured ? 'text-primary' : 'text-destructive'}>
          {status.configured ? 'configured' : 'not configured'}
        </span>
      </p>
      {status.configured ? (
        <div className="space-y-1 text-xs text-muted-foreground">
          <p className="break-words">
            Host <span className="font-mono">{status.host}</span> · credentials expire after{' '}
            {Math.round(status.ttlSeconds / 60)} min
          </p>
          {status.transports ? (
            <ul className="space-y-0.5">
              {(['udp', 'tcp', 'tls'] as const).map((transport) => (
                <li key={transport} className="break-words">
                  <span className="font-mono uppercase">{transport}</span>{' '}
                  <span className="font-mono">{status.transports?.[transport]}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : (
        <ul className="space-y-0.5 text-xs text-muted-foreground">
          {status.problems.map((problem) => (
            <li key={problem} className="text-pretty">
              {problem}
            </li>
          ))}
          <li className="text-pretty">
            Calls fall back to STUN only, so peers behind carrier-grade NAT cannot connect.
          </li>
        </ul>
      )}
    </div>
  );
}

const ICE_KEYS = ['turn_servers', 'ice_fallback_servers'];

/**
 * Live feedback for the relay lists. A malformed entry is silently dropped at
 * call time, so an admin who mistypes a credential would otherwise see a saved
 * value that never takes effect.
 */
function IceConfigHint({ items }: { items: PlatformSetting[] }) {
  const rows = items.filter((item) => ICE_KEYS.includes(item.key));
  return (
    <div className="flex gap-2 border-t border-border bg-muted/50 px-4 py-3 md:px-5">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 space-y-1 text-xs text-muted-foreground">
        <p className="text-pretty">
          Both keys accept a JSON array of RTCIceServer objects, for example{' '}
          <span className="break-words font-mono">
            {'[{"urls":"turn:turn.example.com:3478","username":"user","credential":"secret"}]'}
          </span>
          . <span className="font-mono">turn_servers</span> is tried first;{' '}
          <span className="font-mono">ice_fallback_servers</span> is used when it is empty or
          fails, and is preferred first on cellular networks.
        </p>
        {rows.map((row) => {
          const total = Array.isArray(row.value) ? row.value.length : 0;
          const usable = sanitizeIceServers(row.value).length;
          const skipped = total - usable;
          return (
            <p key={row.key}>
              <span className="font-mono">{row.key}</span>: {usable} usable
              {skipped > 0
                ? `, ${skipped} skipped — missing urls, or a TURN entry without credentials`
                : ''}
            </p>
          );
        })}
      </div>
    </div>
  );
}

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<PlatformSetting[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminListSettings();
      setSettings(data);
      const next: Record<string, Draft> = {};
      for (const setting of data) next[setting.key] = draftFromValue(setting.value);
      setDrafts(next);
    } catch (err) {
      setSettings([]);
      setDrafts({});
      const message = err instanceof Error ? err.message : 'Could not load platform settings';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const updateDraft = (key: string, patch: Partial<Draft>) => {
    setDrafts((prev) => {
      const current = prev[key];
      if (!current) return prev;
      return { ...prev, [key]: { ...current, ...patch } };
    });
  };

  const isDirty = (setting: PlatformSetting): boolean => {
    const draft = drafts[setting.key];
    if (!draft) return false;
    const kind = valueKind(setting.value);
    if (kind === 'boolean') return draft.bool !== (setting.value === true);
    const original =
      typeof setting.value === 'string' ? setting.value : JSON.stringify(setting.value, null, 2);
    return draft.raw !== original;
  };

  const save = async (setting: PlatformSetting) => {
    const draft = drafts[setting.key];
    if (!draft) return;
    const kind = valueKind(setting.value);
    let next: unknown;

    if (kind === 'boolean') {
      next = draft.bool;
    } else if (kind === 'number') {
      const parsed = Number(draft.raw);
      if (draft.raw.trim() === '' || Number.isNaN(parsed)) {
        toast.error(`${setting.key} must be a number`);
        return;
      }
      next = parsed;
    } else if (kind === 'string') {
      next = draft.raw;
    } else {
      try {
        next = JSON.parse(draft.raw);
      } catch {
        toast.error(`${setting.key} contains invalid JSON — fix it before saving`);
        return;
      }
    }

    setSavingKey(setting.key);
    try {
      await adminUpdateSetting(setting.key, next);
      setSettings((prev) =>
        prev.map((item) =>
          item.key === setting.key
            ? {
                ...item,
                value: next as PlatformSetting['value'],
                updated_at: new Date().toISOString(),
              }
            : item,
        ),
      );
      setDrafts((prev) => ({ ...prev, [setting.key]: draftFromValue(next) }));
      toast.success(`${setting.key} saved`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Could not save ${setting.key}`);
    } finally {
      setSavingKey(null);
    }
  };

  const grouped = useMemo(() => {
    const byKey = new Map(settings.map((setting) => [setting.key, setting]));
    const used = new Set<string>();
    const sections = SECTIONS.map((section) => {
      const items = section.keys
        .map((key) => byKey.get(key))
        .filter((item): item is PlatformSetting => Boolean(item));
      for (const item of items) used.add(item.key);
      return { ...section, items };
    });
    const rest = settings.filter((setting) => !used.has(setting.key));
    return { sections, rest };
  }, [settings]);

  const renderEditor = (setting: PlatformSetting) => {
    const draft = drafts[setting.key];
    if (!draft) return null;
    const kind = valueKind(setting.value);

    if (kind === 'boolean') {
      return (
        <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-background px-3 py-2">
          <span className="text-sm">{draft.bool ? 'Enabled' : 'Disabled'}</span>
          <Switch
            checked={draft.bool}
            onCheckedChange={(checked) => updateDraft(setting.key, { bool: checked })}
            aria-label={`${setting.key} enabled`}
          />
        </div>
      );
    }

    if (kind === 'number') {
      return (
        <Input
          type="number"
          value={draft.raw}
          onChange={(event) => updateDraft(setting.key, { raw: event.target.value })}
          aria-label={setting.key}
        />
      );
    }

    if (kind === 'string') {
      return (
        <Input
          value={draft.raw}
          onChange={(event) => updateDraft(setting.key, { raw: event.target.value })}
          aria-label={setting.key}
        />
      );
    }

    return (
      <Textarea
        rows={5}
        className="font-mono text-xs"
        value={draft.raw}
        onChange={(event) => updateDraft(setting.key, { raw: event.target.value })}
        aria-label={setting.key}
        spellCheck={false}
      />
    );
  };

  const renderRow = (setting: PlatformSetting) => {
    const kind = valueKind(setting.value);
    const dirty = isDirty(setting);
    const saving = savingKey === setting.key;
    return (
      <div
        key={setting.key}
        className="border-b border-border px-4 py-4 last:border-0 md:px-5"
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-6">
          <div className="min-w-0 md:max-w-md">
            <p className="break-all font-mono text-sm font-medium">{setting.key}</p>
            <p className="mt-1 text-sm text-muted-foreground">{setting.description}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {kindLabel(kind)} · updated {formatDateTime(setting.updated_at)}
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 md:w-80 md:shrink-0">
            {renderEditor(setting)}
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                {dirty ? (
                  <>
                    <Info className="h-3 w-3" />
                    Unsaved changes
                  </>
                ) : (
                  <>
                    <Check className="h-3 w-3" />
                    In sync
                  </>
                )}
              </span>
              <Button
                size="sm"
                onClick={() => void save(setting)}
                disabled={!dirty || savingKey !== null}
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto w-full max-w-5xl">
      <header className="mb-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="ed-meta">Super Admin · Configuration</p>
            <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight md:text-4xl">
              Platform settings
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Operational defaults for registration, messaging, email delivery and calls. Every
              change is written to the audit history.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Refresh
          </Button>
        </div>
        <div className="sig-masthead-rule mt-4" />
      </header>

      {error ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3">
          <p className="min-w-0 text-sm text-destructive">{error}</p>
          <Button variant="outline" size="sm" onClick={() => void load()}>
            Try again
          </Button>
        </div>
      ) : null}

      {loading && settings.length === 0 ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="ed-card min-w-0 p-5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="mt-3 h-6 w-48" />
              <div className="mt-5 space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : settings.length === 0 ? (
        <div className="ed-card min-w-0 px-4 py-12 text-center">
          <SlidersHorizontal className="mx-auto h-6 w-6 text-muted-foreground" />
          <p className="mt-3 font-serif text-lg font-bold">No settings found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            The platform_settings table is empty. Seed it to control runtime behaviour.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {grouped.sections.map((section, index) =>
            section.items.length === 0 ? null : (
              <section key={section.title} className="ed-card min-w-0 overflow-hidden">
                <div className="border-b border-border px-4 py-4 md:px-5">
                  <p className="ed-meta">
                    {String(index + 1).padStart(2, '0')} · Configuration
                  </p>
                  <h2 className="mt-1 font-serif text-xl font-bold tracking-tight">
                    {section.title}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">{section.description}</p>
                </div>
                <div>{section.items.map(renderRow)}</div>
                {section.keys.some((key) => ICE_KEYS.includes(key)) ? (
                  <>
                    <IceConfigHint items={section.items} />
                    <TurnStatusPanel />
                  </>
                ) : null}
              </section>
            ),
          )}

          {grouped.rest.length > 0 ? (
            <section className="ed-card min-w-0 overflow-hidden">
              <div className="border-b border-border px-4 py-4 md:px-5">
                <p className="ed-meta">Additional</p>
                <h2 className="mt-1 font-serif text-xl font-bold tracking-tight">Other settings</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Keys stored in platform_settings that are not part of a named group.
                </p>
              </div>
              <div>{grouped.rest.map(renderRow)}</div>
            </section>
          ) : null}

          <section className="ed-card min-w-0 p-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-accent" />
              <p className="ed-meta">Read only</p>
            </div>
            <h2 className="mt-2 font-serif text-xl font-bold tracking-tight">
              Roles &amp; permissions
            </h2>
            <div className="mt-4 grid gap-5 md:grid-cols-2">
              <div>
                <p className="text-sm font-medium">Administrators can</p>
                <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
                  <li>View aggregate platform metrics and database health.</li>
                  <li>Search accounts, suspend or reactivate them, and change roles.</li>
                  <li>Review reports and record a resolution note.</li>
                  <li>Read security logs and the immutable audit history.</li>
                  <li>Reveal a masked email address — the reveal is audited.</li>
                  <li>Edit platform settings and purge expired messages.</li>
                </ul>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-sm font-medium">
                  <ShieldOff className="h-3.5 w-3.5 text-accent" />
                  Administrators cannot
                </p>
                <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
                  <li>Read message content, attachments or call media.</li>
                  <li>Access encryption keys, device keys or passwords.</li>
                  <li>Edit or delete audit entries.</li>
                  <li>Change their own role or suspend their own account.</li>
                  <li>Bypass row-level security on any table.</li>
                </ul>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
