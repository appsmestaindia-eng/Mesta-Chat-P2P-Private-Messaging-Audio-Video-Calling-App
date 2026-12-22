import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Switch } from '@/components/ui/switch';
import { previewsEnabled, setPreviewsEnabled } from '@/lib/link-preview';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Ban,
  Clock,
  Download,
  Globe,
  Laptop,
  Loader2,
  Lock,
  Plus,
  Scale,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserCheck,
  X,
  type LucideIcon,
  Link2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/db/supabase';
import {
  DISCOVERABILITY_OPTIONS,
  VISIBILITY_FIELDS,
  VISIBILITY_OPTIONS,
  addPrivacyException,
  applyPrivacyPreset,
  blockUser,
  deleteMyAccount,
  fetchBlockedUsers,
  fetchPrivacyAudit,
  fetchPrivacyExceptions,
  fetchPrivacySettings,
  fetchSessions,
  logPrivacyAction,
  registerSession,
  removePrivacyException,
  requestDataExport,
  revokeSession,
  savePrivacySettings,
  searchPeople,
  unblockUser,
} from '@/services/privacy';
import type {
  AuditRow,
  BlockedRow,
  PrivacyException,
  PrivacyPreset,
  PrivacySettings,
  SessionRow,
  VisibleProfile,
} from '@/types/privacy.types';

const DEFAULT_SETTINGS: PrivacySettings = {
  user_id: '',
  discoverability: 'everyone',
  who_can_message: 'everyone',
  message_policy: 'everyone',
  profile_photo: 'everyone',
  cover_photo: 'everyone',
  bio: 'everyone',
  about: 'everyone',
  online_status: 'everyone',
  last_seen: 'everyone',
  read_receipts: 'everyone',
  activity_status: 'everyone',
  auto_privacy_rules: true,
  who_can_add_to_groups: 'everyone',
  ip_protection: false,
  updated_at: '',
};

const PRESETS: { value: PrivacyPreset; label: string; hint: string; icon: LucideIcon }[] = [
  { value: 'maximum', label: 'Maximum privacy', hint: 'Only you and chosen contacts', icon: Lock },
  { value: 'balanced', label: 'Balanced', hint: 'Contacts see the basics', icon: Scale },
  { value: 'open', label: 'Open', hint: 'Everyone can see you', icon: Globe },
];

const PRESET_LABELS: Record<PrivacyPreset, string> = {
  maximum: 'Maximum privacy',
  balanced: 'Balanced',
  open: 'Open',
};

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  return new Date(iso).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
}

function deviceLabel(userAgent: string): string {
  const browser = /Edg\//.test(userAgent)
    ? 'Edge'
    : /OPR\//.test(userAgent)
      ? 'Opera'
      : /Firefox\//.test(userAgent)
        ? 'Firefox'
        : /Chrome\//.test(userAgent)
          ? 'Chrome'
          : /Safari\//.test(userAgent)
            ? 'Safari'
            : 'Browser';
  const platform = /Windows/.test(userAgent)
    ? 'Windows'
    : /Android/.test(userAgent)
      ? 'Android'
      : /iPhone|iPad|iPod/.test(userAgent)
        ? 'iOS'
        : /Mac OS X|Macintosh/.test(userAgent)
          ? 'macOS'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : 'Unknown OS';
  return `${browser} on ${platform}`;
}

function humanizeAction(action: string): string {
  return action
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function describeDetail(detail: Record<string, unknown>): string {
  const entries = Object.entries(detail ?? {});
  if (!entries.length) return '—';
  const text = entries
    .map(([key, value]) => {
      const label = key.replace(/_/g, ' ');
      if (value === null || value === undefined) return `${label}: —`;
      if (typeof value === 'object') return `${label}: ${JSON.stringify(value)}`;
      return `${label}: ${String(value)}`;
    })
    .join(' · ');
  return text.length > 90 ? `${text.slice(0, 90)}…` : text;
}

function fieldLabel(key: string): string {
  return VISIBILITY_FIELDS.find((field) => String(field.key) === key)?.label ?? key.replace(/_/g, ' ');
}

function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border px-4 py-8 text-center">
      <Icon className="h-5 w-5 text-muted-foreground" />
      <p className="mt-2 text-sm font-medium">{title}</p>
      <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted-foreground">{description}</p>
    </div>
  );
}

function Panel({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-center gap-2">
        {Icon && <Icon className="h-4 w-4 shrink-0 text-accent" />}
        <h2 className="font-serif text-base font-bold">{title}</h2>
      </div>
      {description && (
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
      )}
      <div className="mt-3">{children}</div>
    </section>
  );
}

export default function PrivacyCenterPage() {
  const { user, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [linkPreviews, setLinkPreviews] = useState(() => previewsEnabled());
  const [settings, setSettings] = useState<PrivacySettings | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [presetBusy, setPresetBusy] = useState<PrivacyPreset | null>(null);

  const [exceptions, setExceptions] = useState<PrivacyException[]>([]);
  const [exceptionsLoading, setExceptionsLoading] = useState(true);
  const [exceptionField, setExceptionField] = useState<string>('bio');
  const [exceptionQuery, setExceptionQuery] = useState('');
  const [exceptionResults, setExceptionResults] = useState<VisibleProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [addingExceptionId, setAddingExceptionId] = useState<string | null>(null);
  const [removingExceptionId, setRemovingExceptionId] = useState<string | null>(null);

  const [blocked, setBlocked] = useState<BlockedRow[]>([]);
  const [blockedLoading, setBlockedLoading] = useState(true);
  const [blockQuery, setBlockQuery] = useState('');
  const [blocking, setBlocking] = useState(false);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);

  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [auditLoading, setAuditLoading] = useState(true);

  const [names, setNames] = useState<Record<string, VisibleProfile>>({});
  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const currentUserAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent;

  const resolveNames = useCallback(async (ids: string[]) => {
    const unique = Array.from(new Set(ids.filter(Boolean)));
    if (!unique.length) return;
    const { data, error } = await supabase
      .from('public_profiles')
      .select('id, username, display_name, avatar_url, bio, status, last_seen_at, created_at')
      .in('id', unique);
    if (error || !data || !mountedRef.current) return;
    setNames((prev) => {
      const next = { ...prev };
      for (const row of data) {
        if (!row.id) continue;
        next[row.id] = {
          id: row.id,
          username: row.username ?? 'unknown',
          display_name: row.display_name ?? '',
          avatar_url: row.avatar_url,
          bio: row.bio,
          status: row.status ?? 'active',
          last_seen_at: row.last_seen_at,
          created_at: row.created_at ?? '',
        };
      }
      return next;
    });
  }, []);

  const loadSettings = useCallback(async () => {
    if (!user) return;
    setSettingsLoading(true);
    try {
      const row = await fetchPrivacySettings(user.id);
      if (!mountedRef.current) return;
      setSettings(row ?? { ...DEFAULT_SETTINGS, user_id: user.id });
    } catch (error) {
      if (mountedRef.current) {
        toast.error(error instanceof Error ? error.message : 'Privacy settings could not be loaded.');
      }
    } finally {
      if (mountedRef.current) setSettingsLoading(false);
    }
  }, [user]);

  const loadExceptions = useCallback(async () => {
    if (!user) return;
    setExceptionsLoading(true);
    try {
      const rows = await fetchPrivacyExceptions(user.id);
      if (!mountedRef.current) return;
      setExceptions(rows);
      void resolveNames(rows.map((row) => row.target_id));
    } catch (error) {
      if (mountedRef.current) {
        toast.error(error instanceof Error ? error.message : 'Exceptions could not be loaded.');
      }
    } finally {
      if (mountedRef.current) setExceptionsLoading(false);
    }
  }, [user, resolveNames]);

  const loadBlocked = useCallback(async () => {
    if (!user) return;
    setBlockedLoading(true);
    try {
      const rows = await fetchBlockedUsers(user.id);
      if (!mountedRef.current) return;
      setBlocked(rows);
      void resolveNames(rows.map((row) => row.blocked_id));
    } catch (error) {
      if (mountedRef.current) {
        toast.error(error instanceof Error ? error.message : 'Blocked accounts could not be loaded.');
      }
    } finally {
      if (mountedRef.current) setBlockedLoading(false);
    }
  }, [user, resolveNames]);

  const loadAudit = useCallback(async () => {
    if (!user) return;
    setAuditLoading(true);
    try {
      const rows = await fetchPrivacyAudit(user.id);
      if (mountedRef.current) setAudit(rows);
    } catch (error) {
      if (mountedRef.current) {
        toast.error(error instanceof Error ? error.message : 'The audit trail could not be loaded.');
      }
    } finally {
      if (mountedRef.current) setAuditLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void loadSettings();
    void loadExceptions();
    void loadBlocked();
    void loadAudit();
  }, [user, loadSettings, loadExceptions, loadBlocked, loadAudit]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const run = async () => {
      setSessionsLoading(true);
      try {
        const userAgent = typeof navigator === 'undefined' ? 'unknown' : navigator.userAgent;
        await registerSession(user.id, deviceLabel(userAgent), userAgent);
        const rows = await fetchSessions(user.id);
        if (active) setSessions(rows);
      } catch (error) {
        if (active) {
          toast.error(error instanceof Error ? error.message : 'Sessions could not be loaded.');
        }
      } finally {
        if (active) setSessionsLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [user]);

  const updateSetting = async (key: keyof PrivacySettings, value: string) => {
    if (!user || !settings) return;
    const previous = settings;
    setSettings(Object.assign({}, settings, { [key]: value }) as PrivacySettings);
    setSavingKey(String(key));
    try {
      const patch: Partial<PrivacySettings> = {};
      Object.assign(patch, { [key]: value });
      await savePrivacySettings(user.id, patch);
      if ('profile_photo' in patch) await refreshProfile();
      toast.success('Privacy setting saved.');
      void loadAudit();
    } catch (error) {
      if (mountedRef.current) {
        setSettings(previous);
        toast.error(error instanceof Error ? error.message : 'The change could not be saved.');
      }
    } finally {
      if (mountedRef.current) setSavingKey(null);
    }
  };

  const applyPreset = async (preset: PrivacyPreset) => {
    if (!user) return;
    setPresetBusy(preset);
    try {
      await applyPrivacyPreset(preset);
      const row = await fetchPrivacySettings(user.id);
      if (mountedRef.current && row) setSettings(row);
      toast.success(`${PRESET_LABELS[preset]} applied to every field.`);
      void loadAudit();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The preset could not be applied.');
    } finally {
      if (mountedRef.current) setPresetBusy(null);
    }
  };

  const runSearch = async () => {
    const query = exceptionQuery.trim().replace(/^@/, '');
    if (query.length < 2) {
      toast.error('Type at least two characters to search.');
      return;
    }
    setSearching(true);
    try {
      const rows = await searchPeople(query);
      if (!mountedRef.current) return;
      const filtered = rows.filter((row) => row.id !== user?.id).slice(0, 6);
      setExceptionResults(filtered);
      if (!filtered.length) toast.info('No one matched that username.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The search failed.');
    } finally {
      if (mountedRef.current) setSearching(false);
    }
  };

  const addException = async (target: VisibleProfile) => {
    if (!user) return;
    setAddingExceptionId(target.id);
    try {
      await addPrivacyException(user.id, target.id, exceptionField, true);
      const rows = await fetchPrivacyExceptions(user.id);
      if (mountedRef.current) {
        setExceptions(rows);
        setNames((prev) => ({ ...prev, [target.id]: target }));
      }
      toast.success(`@${target.username} can now see your ${fieldLabel(exceptionField).toLowerCase()}.`);
      void loadAudit();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The exception could not be added.');
    } finally {
      if (mountedRef.current) setAddingExceptionId(null);
    }
  };

  const removeException = async (id: string) => {
    setRemovingExceptionId(id);
    try {
      await removePrivacyException(id);
      if (mountedRef.current) setExceptions((prev) => prev.filter((row) => row.id !== id));
      toast.success('Exception removed.');
      void loadAudit();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The exception could not be removed.');
    } finally {
      if (mountedRef.current) setRemovingExceptionId(null);
    }
  };

  const blockByUsername = async () => {
    if (!user) return;
    const query = blockQuery.trim().replace(/^@/, '');
    if (!query) {
      toast.error('Enter a username to block.');
      return;
    }
    setBlocking(true);
    try {
      const rows = await searchPeople(query);
      const match =
        rows.find((row) => row.username.toLowerCase() === query.toLowerCase()) ?? rows[0];
      if (!match) {
        toast.error(`No account found for @${query}.`);
        return;
      }
      if (match.id === user.id) {
        toast.error('You cannot block yourself.');
        return;
      }
      await blockUser(user.id, match.id);
      setNames((prev) => ({ ...prev, [match.id]: match }));
      setBlockQuery('');
      const list = await fetchBlockedUsers(user.id);
      if (mountedRef.current) setBlocked(list);
      toast.success(`@${match.username} is blocked.`);
      void loadAudit();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The account could not be blocked.');
    } finally {
      if (mountedRef.current) setBlocking(false);
    }
  };

  const unblock = async (targetId: string) => {
    if (!user) return;
    setUnblockingId(targetId);
    try {
      await unblockUser(user.id, targetId);
      if (mountedRef.current) setBlocked((prev) => prev.filter((row) => row.blocked_id !== targetId));
      toast.success('Account unblocked.');
      void loadAudit();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The account could not be unblocked.');
    } finally {
      if (mountedRef.current) setUnblockingId(null);
    }
  };

  const revoke = async (id: string) => {
    setRevokingId(id);
    try {
      await revokeSession(id);
      if (mountedRef.current) {
        setSessions((prev) =>
          prev.map((row) =>
            row.id === id ? { ...row, revoked_at: new Date().toISOString() } : row,
          ),
        );
      }
      toast.success('Session revoked.');
      void loadAudit();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The session could not be revoked.');
    } finally {
      if (mountedRef.current) setRevokingId(null);
    }
  };

  const downloadData = async () => {
    if (!user) return;
    setExporting(true);
    try {
      const payload = await requestDataExport(user.id);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `mesta-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      await logPrivacyAction(user.id, 'data_export_downloaded', {});
      toast.success('Your data export has been downloaded.');
      void loadAudit();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The export could not be prepared.');
    } finally {
      if (mountedRef.current) setExporting(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteMyAccount();
      await supabase.auth.signOut();
      toast.success('Your account has been deleted.');
      navigate('/login', { replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Account deletion failed.');
    } finally {
      if (mountedRef.current) setDeleting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="border-b border-border px-4 pb-5 pt-6 md:px-6">
        <p className="ed-meta">Control room</p>
        <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight md:text-4xl">
          Privacy center
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Decide who reaches you, who sees each part of your profile, and what Mesta keeps on record.
        </p>
        <div className="sig-masthead-rule mt-4" />
      </div>

      <div className="px-4 pb-12 md:px-6">
        <Tabs defaultValue="visibility" className="mt-5">
          <TabsList className="h-auto w-full flex-wrap justify-start gap-1 rounded-lg border border-border bg-muted p-1">
            <TabsTrigger value="visibility" className="shrink-0 px-3 text-xs sm:text-sm">
              Visibility
            </TabsTrigger>
            <TabsTrigger value="blocked" className="shrink-0 px-3 text-xs sm:text-sm">
              Blocked
            </TabsTrigger>
            <TabsTrigger value="sessions" className="shrink-0 px-3 text-xs sm:text-sm">
              Sessions
            </TabsTrigger>
            <TabsTrigger value="audit" className="shrink-0 px-3 text-xs sm:text-sm">
              Audit
            </TabsTrigger>
            <TabsTrigger value="data" className="shrink-0 px-3 text-xs sm:text-sm">
              Data
            </TabsTrigger>
          </TabsList>

          {/* ------------------------------------------------------------ visibility */}
          <TabsContent value="visibility" className="mt-4 space-y-4">
            {settingsLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-32 w-full rounded-lg" />
                <Skeleton className="h-44 w-full rounded-lg" />
                <Skeleton className="h-72 w-full rounded-lg" />
              </div>
            ) : !settings ? (
              <Panel
                title="Privacy settings unavailable"
                description="Your settings could not be read. Check your connection and try again."
              >
                <Button type="button" variant="outline" className="h-10" onClick={() => void loadSettings()}>
                  Try again
                </Button>
              </Panel>
            ) : (
              <>
                <Panel
                  title="Presets"
                  icon={ShieldCheck}
                  description="One tap sets every visibility field at once. Fine-tune anything below."
                >
                  <div className="grid gap-2 sm:grid-cols-3">
                    {PRESETS.map(({ value, label, hint, icon: Icon }) => (
                      <Button
                        key={value}
                        type="button"
                        variant="outline"
                        className="h-auto min-h-12 justify-start gap-2 px-3 py-2 text-left"
                        onClick={() => void applyPreset(value)}
                        disabled={presetBusy !== null}
                      >
                        {presetBusy === value ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                        ) : (
                          <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                        )}
                        <span className="min-w-0">
                          <span className="block text-sm font-medium">{label}</span>
                          <span className="block text-[11px] font-normal leading-snug text-muted-foreground">
                            {hint}
                          </span>
                        </span>
                      </Button>
                    ))}
                  </div>
                </Panel>

                <Panel title="Reach" description="How people find you and start a conversation.">
                  <div className="space-y-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium">Who can find me?</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                          Controls search results and suggestions.
                        </p>
                      </div>
                      <Select
                        value={settings.discoverability}
                        onValueChange={(value) => void updateSetting('discoverability', value)}
                        disabled={savingKey === 'discoverability'}
                      >
                        <SelectTrigger className="w-full sm:w-48" aria-label="Who can find me">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {DISCOVERABILITY_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium">Who can message me</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                          With friend requests, people must be accepted before they can start a
                          direct chat. Existing conversations keep working.
                        </p>
                      </div>
                      <Select
                        value={settings.message_policy ?? 'everyone'}
                        onValueChange={(value) => void updateSetting('message_policy', value)}
                        disabled={savingKey === 'message_policy'}
                      >
                        <SelectTrigger className="w-full sm:w-48" aria-label="Who can message me">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="everyone">Everyone</SelectItem>
                          <SelectItem value="friend_request">Through Friend Request</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </Panel>

                <Panel
                  title="Who can see my profile & activity"
                  description="Each field is enforced by the database, not just hidden in the interface."
                >
                  <ul className="divide-y divide-border">
                    {VISIBILITY_FIELDS.map((field) => (
                      <li
                        key={String(field.key)}
                        className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium">{field.label}</p>
                          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                            {field.hint}
                          </p>
                        </div>
                        <Select
                          value={String(settings[field.key] ?? 'everyone')}
                          onValueChange={(value) => void updateSetting(field.key, value)}
                          disabled={savingKey === String(field.key)}
                        >
                          <SelectTrigger
                            className="w-full sm:w-48"
                            aria-label={`Who can see your ${field.label.toLowerCase()}`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {VISIBILITY_OPTIONS.map((option) => (
                              <SelectItem key={option.value} value={option.value}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </li>
                    ))}
                  </ul>
                </Panel>

                <Panel
                  title="Selected contacts"
                  icon={UserCheck}
                  description="Give one person access to a field you have limited to “Selected contacts”."
                >
                  <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto]">
                    <Select value={exceptionField} onValueChange={setExceptionField}>
                      <SelectTrigger className="w-full" aria-label="Field for the exception">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {VISIBILITY_FIELDS.map((field) => (
                          <SelectItem key={String(field.key)} value={String(field.key)}>
                            {field.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      value={exceptionQuery}
                      onChange={(event) => setExceptionQuery(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          void runSearch();
                        }
                      }}
                      placeholder="Search a username"
                      className="h-10"
                      aria-label="Search a username for an exception"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10"
                      onClick={() => void runSearch()}
                      disabled={searching}
                    >
                      {searching ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Search className="h-4 w-4" />
                      )}
                      <span className="ml-2">Search</span>
                    </Button>
                  </div>

                  {exceptionResults.length > 0 && (
                    <ul className="mt-3 divide-y divide-border rounded-md border border-border">
                      {exceptionResults.map((person) => (
                        <li key={person.id} className="flex items-center gap-3 px-3 py-2">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">
                              {person.display_name || person.username}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              @{person.username}
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-9 shrink-0"
                            onClick={() => void addException(person)}
                            disabled={addingExceptionId === person.id}
                          >
                            {addingExceptionId === person.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Plus className="h-3.5 w-3.5" />
                            )}
                            <span className="ml-1.5">Allow</span>
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-4 border-t border-border pt-3">
                    <p className="ed-meta">Current exceptions</p>
                    {exceptionsLoading ? (
                      <div className="mt-2 space-y-2">
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-10 w-full" />
                      </div>
                    ) : exceptions.length === 0 ? (
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                        No exceptions yet. Everyone follows the rules above.
                      </p>
                    ) : (
                      <ul className="mt-1 divide-y divide-border">
                        {exceptions.map((exception) => {
                          const person = names[exception.target_id];
                          return (
                            <li key={exception.id} className="flex items-center gap-3 py-2.5">
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium">
                                  {person
                                    ? person.display_name || person.username
                                    : `User ${exception.target_id.slice(0, 8)}`}
                                </p>
                                <p className="truncate text-xs text-muted-foreground">
                                  {fieldLabel(exception.field)} ·{' '}
                                  {exception.allowed ? 'Allowed' : 'Hidden'}
                                </p>
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-9 shrink-0 text-muted-foreground hover:text-destructive"
                                onClick={() => void removeException(exception.id)}
                                disabled={removingExceptionId === exception.id}
                                aria-label="Remove exception"
                              >
                                {removingExceptionId === exception.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <X className="h-4 w-4" />
                                )}
                              </Button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </Panel>
              </>
            )}
          </TabsContent>

          {/* ------------------------------------------------------------ blocked */}
          <TabsContent value="blocked" className="mt-4 space-y-4">
            <Panel
              title="Block someone"
              icon={Ban}
              description="Blocked people cannot message you, call you, or send friend requests. Pending requests are withdrawn."
            >
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  value={blockQuery}
                  onChange={(event) => setBlockQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      void blockByUsername();
                    }
                  }}
                  placeholder="Username"
                  className="h-10 flex-1"
                  aria-label="Username to block"
                />
                <Button
                  type="button"
                  className="h-10 shrink-0"
                  onClick={() => void blockByUsername()}
                  disabled={blocking}
                >
                  {blocking ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Ban className="h-4 w-4" />
                  )}
                  <span className="ml-2">Block</span>
                </Button>
              </div>
            </Panel>

            <Panel title="Blocked accounts">
              {blockedLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : blocked.length === 0 ? (
                <EmptyState
                  icon={Ban}
                  title="No blocked accounts"
                  description="Anyone you block will appear here, and you can unblock them at any time."
                />
              ) : (
                <ul className="divide-y divide-border">
                  {blocked.map((row) => {
                    const person = names[row.blocked_id];
                    return (
                      <li key={row.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-muted">
                          <Ban className="h-4 w-4 text-muted-foreground" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {person
                              ? person.display_name || person.username
                              : `User ${row.blocked_id.slice(0, 8)}`}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {person ? `@${person.username} · ` : ''}
                            Blocked {relativeTime(row.created_at)}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-9 shrink-0"
                          onClick={() => void unblock(row.blocked_id)}
                          disabled={unblockingId === row.blocked_id}
                        >
                          {unblockingId === row.blocked_id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <X className="h-3.5 w-3.5" />
                          )}
                          <span className="ml-1.5">Unblock</span>
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          </TabsContent>

          {/* ------------------------------------------------------------ sessions */}
          <TabsContent value="sessions" className="mt-4 space-y-4">
            <Panel
              title="Link previews"
              icon={Link2}
              description="Controls whether Mesta fetches a page's title and image when a message contains a link."
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">Show link previews</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground text-pretty">
                    The link address is sent to Mesta's own preview service, which fetches the
                    page on your behalf. It is never sent to Google, Bing or any third-party
                    metadata provider, and the destination site never sees your IP address.
                    Turning this off stops every preview request.
                  </p>
                </div>
                <Switch
                  checked={linkPreviews}
                  onCheckedChange={(next) => {
                    setLinkPreviews(next);
                    setPreviewsEnabled(next);
                  }}
                  className="shrink-0"
                  aria-label="Show link previews"
                />
              </div>
            </Panel>

            <Panel
              title="Active sessions"
              icon={Laptop}
              description="Browsers that have signed in to your account. Revoke anything you do not recognise."
            >
              {sessionsLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-14 w-full" />
                </div>
              ) : sessions.length === 0 ? (
                <EmptyState
                  icon={Laptop}
                  title="No sessions recorded"
                  description="This browser registers itself as soon as the page loads."
                />
              ) : (
                <ul className="divide-y divide-border">
                  {sessions.map((session) => {
                    const isCurrent = session.user_agent === currentUserAgent;
                    const revoked = Boolean(session.revoked_at);
                    const mobile = /android|iphone|ipad|mobile/i.test(session.user_agent);
                    return (
                      <li
                        key={session.id}
                        className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-muted">
                          {mobile ? (
                            <Smartphone className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <Laptop className="h-4 w-4 text-muted-foreground" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-medium">
                              {session.device_label || 'Unknown device'}
                            </span>
                            {isCurrent && !revoked && (
                              <Badge className="border-transparent bg-accent px-2 py-0 text-[10px] font-semibold uppercase tracking-[0.12em] text-accent-foreground">
                                This device
                              </Badge>
                            )}
                            {revoked && (
                              <Badge variant="outline" className="px-2 py-0 text-[10px] uppercase tracking-[0.12em]">
                                Revoked
                              </Badge>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {revoked
                              ? `Revoked ${relativeTime(session.revoked_at as string)}`
                              : `Last active ${relativeTime(session.last_active_at)}`}
                          </p>
                        </div>
                        {!revoked && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-9 shrink-0"
                            onClick={() => void revoke(session.id)}
                            disabled={revokingId === session.id}
                          >
                            {revokingId === session.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <X className="h-3.5 w-3.5" />
                            )}
                            <span className="ml-1.5">Revoke</span>
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          </TabsContent>

          {/* ------------------------------------------------------------ audit */}
          <TabsContent value="audit" className="mt-4 space-y-4">
            <Panel
              title="Privacy audit trail"
              icon={Clock}
              description="Every change to your privacy settings, blocks and sessions, newest first."
            >
              {auditLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : audit.length === 0 ? (
                <EmptyState
                  icon={Clock}
                  title="Nothing recorded yet"
                  description="Changes you make in the privacy center will be listed here."
                />
              ) : (
                <div className="overflow-x-auto rounded-md border border-border">
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead className="border-b border-border bg-muted/60">
                      <tr>
                        <th className="whitespace-nowrap px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                          Action
                        </th>
                        <th className="whitespace-nowrap px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                          Detail
                        </th>
                        <th className="whitespace-nowrap px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                          When
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {audit.map((row) => (
                        <tr key={row.id}>
                          <td className="whitespace-nowrap px-3 py-2.5 font-medium">
                            {humanizeAction(row.action)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-xs text-muted-foreground">
                            {describeDetail(row.detail)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-xs text-muted-foreground">
                            {new Date(row.created_at).toLocaleString([], {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </TabsContent>

          {/* ------------------------------------------------------------ data */}
          <TabsContent value="data" className="mt-4 space-y-4">
            <Panel
              title="Download my data"
              icon={Download}
              description="A JSON file with your profile, privacy settings, contacts and audit trail. Message bodies are end-to-end encrypted, so they are exported as ciphertext only."
            >
              <Button
                type="button"
                className="h-11 w-full sm:w-auto"
                onClick={() => void downloadData()}
                disabled={exporting}
              >
                {exporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span className="ml-2">{exporting ? 'Preparing export…' : 'Download my data'}</span>
              </Button>
            </Panel>

            <section className="rounded-lg border border-destructive/40 bg-destructive/5 p-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
                <h2 className="font-serif text-base font-bold text-destructive">Danger zone</h2>
              </div>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Deleting your account removes your profile, keys and messages. This cannot be undone.
              </p>
              <Button
                type="button"
                variant="destructive"
                className="mt-3 h-11 w-full sm:w-auto"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="h-4 w-4" />
                <span className="ml-2">Delete my account</span>
              </Button>
            </section>
          </TabsContent>
        </Tabs>
      </div>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes @{profile?.username ?? 'your account'} and everything attached
              to it. You will be signed out immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleting}
              onClick={(event) => {
                event.preventDefault();
                void confirmDelete();
              }}
            >
              {deleting ? 'Deleting…' : 'Delete account'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
