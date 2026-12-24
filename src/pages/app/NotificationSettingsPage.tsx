import { Link } from 'react-router-dom';
import { isNativeApp } from '@/lib/platform';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Activity,
  AlertTriangle,
  BellOff,
  BellRing,
  Clock,
  Eye,
  Globe,
  Info,
  Loader2,
  Lock,
  MessageSquare,
  Moon,
  Phone,
  Play,
  Scale,
  ShieldCheck,
  Smartphone,
  Users,
  Vibrate,
  Volume2,
  type LucideIcon,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { fetchConversationSummaries } from '@/services/api';
import {
  applyPrivacyPreset,
  fetchContactNotificationSettings,
  fetchNotificationPreferences,
  saveContactNotificationSetting,
  saveNotificationPreferences,
  searchPeople,
} from '@/services/privacy';
import {
  currentSubscription,
  disablePush,
  enablePush,
  notificationPermission,
  pushSupported,
  sendTestNotification,
} from '@/lib/push';
import {
  ALERT_SOUND_OPTIONS,
  CALL_SOUND_OPTIONS,
  playAlertSound,
  vibrateAlert,
  vibrationSupported,
} from '@/lib/alertSounds';
import { ALERT_PREFS_EVENT } from '@/hooks/useAlertSound';
import type {
  ContactNotificationSetting,
  NotificationPreferences,
  PrivacyPreset,
} from '@/types/privacy.types';
import { cn } from '@/lib/utils';

const DEFAULT_PREFERENCES: NotificationPreferences = {
  user_id: '',
  messages_enabled: true,
  calls_enabled: true,
  groups_enabled: true,
  activity_enabled: true,
  sound_enabled: true,
  vibration_enabled: true,
  preview_enabled: true,
  hide_content_on_lock_screen: true,
  quiet_hours_enabled: false,
  quiet_hours_start: '22:00',
  quiet_hours_end: '07:00',
  dnd_enabled: false,
  dnd_start: '00:00',
  dnd_end: '07:00',
  alert_sound: 'chime',
  call_sound: 'ring',
  alert_volume: 70,
  preset: 'balanced',
  notification_preview: 'plain',
  updated_at: '',
};

const PRESETS: { value: PrivacyPreset; label: string; hint: string; icon: LucideIcon }[] = [
  { value: 'maximum', label: 'Maximum privacy', hint: 'Only what you allow gets through', icon: Lock },
  { value: 'balanced', label: 'Balanced', hint: 'Messages and calls, quiet otherwise', icon: Scale },
  { value: 'open', label: 'Open', hint: 'Everything arrives right away', icon: Globe },
];

const PRESET_LABELS: Record<PrivacyPreset, string> = {
  maximum: 'Maximum privacy',
  balanced: 'Balanced',
  open: 'Open',
};

const PERMISSION_LABELS: Record<string, string> = {
  granted: 'Allowed',
  denied: 'Blocked',
  default: 'Not asked yet',
  unsupported: 'Unavailable',
};

interface ContactEntry {
  id: string;
  name: string;
  username: string | null;
  avatarUrl: string | null;
}

interface PushState {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  subscribed: boolean;
}

function toTimeValue(value: string | null | undefined): string {
  if (!value) return '';
  return value.slice(0, 5);
}

function toDateInputValue(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function Panel({
  title,
  description,
  icon: Icon,
  action,
  children,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {Icon && <Icon className="h-4 w-4 shrink-0 text-accent" />}
            <h2 className="font-serif text-base font-bold">{title}</h2>
          </div>
          {description && (
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
          )}
        </div>
        {action}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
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

function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="mb-1 block text-xs font-medium text-muted-foreground">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  );
}

function SwitchRow({
  title,
  description,
  checked,
  onCheckedChange,
  disabled,
  icon: Icon,
  badge,
}: {
  title: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (value: boolean) => void;
  disabled?: boolean;
  icon?: LucideIcon;
  badge?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="flex min-w-0 items-start gap-2.5">
        {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-sm font-medium">{title}</p>
            {badge}
          </div>
          {description && (
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>
          )}
        </div>
      </div>
      <label className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center">
        <Switch
          checked={checked}
          onCheckedChange={onCheckedChange}
          disabled={disabled}
          aria-label={title}
        />
      </label>
    </div>
  );
}

function ContactRow({
  contact,
  setting,
  saving,
  onSave,
}: {
  contact: ContactEntry;
  setting: ContactNotificationSetting | null;
  saving: boolean;
  onSave: (patch: Partial<ContactNotificationSetting>) => void;
}) {
  const savedSound = setting?.custom_sound ?? '';
  const [sound, setSound] = useState(savedSound);

  useEffect(() => {
    setSound(savedSound);
  }, [savedSound]);

  const muted = setting?.muted ?? false;
  const muteUntil = toDateInputValue(setting?.mute_until);
  const scheduleStart = toTimeValue(setting?.schedule_start);
  const scheduleEnd = toTimeValue(setting?.schedule_end);

  const commitSound = () => {
    const next = sound.trim();
    if (next === savedSound) return;
    onSave({ custom_sound: next ? next : null });
  };

  return (
    <li className="rounded-lg border border-border bg-background/40 p-3">
      <div className="flex items-center gap-3">
        <Avatar className="h-9 w-9 shrink-0">
          <AvatarImage src={contact.avatarUrl ?? undefined} alt="" />
          <AvatarFallback className="text-[11px] font-semibold">
            {initialsOf(contact.name)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="truncate text-sm font-medium">{contact.name}</p>
            {muted && (
              <Badge variant="secondary" className="px-1.5 py-0 text-[10px] font-medium">
                Muted
              </Badge>
            )}
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {contact.username ? `@${contact.username}` : 'Username hidden'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {saving && (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" aria-hidden="true" />
          )}
          <label className="flex h-12 w-12 cursor-pointer items-center justify-center">
            <Switch
              checked={muted}
              onCheckedChange={(value) => onSave({ muted: value })}
              aria-label={`Mute notifications from ${contact.name}`}
            />
          </label>
        </div>
      </div>

      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <Field
          label="Mute until"
          htmlFor={`mute-until-${contact.id}`}
          hint="Leave empty to mute until you turn it back on."
        >
          <Input
            id={`mute-until-${contact.id}`}
            type="date"
            className="h-12"
            value={muteUntil}
            onChange={(event) => {
              const value = event.target.value;
              onSave({ mute_until: value ? new Date(`${value}T23:59:59`).toISOString() : null });
            }}
          />
        </Field>
        <Field
          label="Custom sound"
          htmlFor={`sound-${contact.id}`}
          hint="Name of a sound on this device. Empty uses the default."
        >
          <Input
            id={`sound-${contact.id}`}
            type="text"
            className="h-12"
            placeholder="Default"
            maxLength={40}
            value={sound}
            onChange={(event) => setSound(event.target.value)}
            onBlur={commitSound}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur();
            }}
          />
        </Field>
        <Field label="Schedule starts" htmlFor={`schedule-start-${contact.id}`}>
          <Input
            id={`schedule-start-${contact.id}`}
            type="time"
            className="h-12"
            value={scheduleStart}
            onChange={(event) => onSave({ schedule_start: event.target.value || null })}
          />
        </Field>
        <Field label="Schedule ends" htmlFor={`schedule-end-${contact.id}`}>
          <Input
            id={`schedule-end-${contact.id}`}
            type="time"
            className="h-12"
            value={scheduleEnd}
            onChange={(event) => onSave({ schedule_end: event.target.value || null })}
          />
        </Field>
      </div>
    </li>
  );
}

import { NotificationCategoryGrid } from '@/components/notifications/NotificationCategoryGrid';
import { NotificationPreviewPicker } from '@/components/notifications/NotificationPreviewPicker';

export default function NotificationSettingsPage() {
  const { user } = useAuth();

  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [prefsLoading, setPrefsLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [presetBusy, setPresetBusy] = useState<PrivacyPreset | null>(null);
  const [testing, setTesting] = useState(false);

  const [push, setPush] = useState<PushState>({
    supported: false,
    permission: 'unsupported',
    subscribed: false,
  });
  const [pushBusy, setPushBusy] = useState(false);

  const [contacts, setContacts] = useState<ContactEntry[]>([]);
  const [contactsLoading, setContactsLoading] = useState(true);
  const [contactSettings, setContactSettings] = useState<
    Record<string, ContactNotificationSetting>
  >({});
  const [contactSaving, setContactSaving] = useState<string | null>(null);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refreshPushState = useCallback(async () => {
    const supported = pushSupported();
    const permission = notificationPermission();
    let subscribed = false;
    if (supported) {
      try {
        subscribed = Boolean(await currentSubscription());
      } catch {
        subscribed = false;
      }
    }
    if (mountedRef.current) setPush({ supported, permission, subscribed });
  }, []);

  const loadPreferences = useCallback(async () => {
    if (!user) return;
    setPrefsLoading(true);
    try {
      const row = await fetchNotificationPreferences(user.id);
      if (!mountedRef.current) return;
      setPrefs(row ?? { ...DEFAULT_PREFERENCES, user_id: user.id });
    } catch (error) {
      if (mountedRef.current) {
        toast.error(
          error instanceof Error ? error.message : 'Notification settings could not be loaded.',
        );
      }
    } finally {
      if (mountedRef.current) setPrefsLoading(false);
    }
  }, [user]);

  const loadContacts = useCallback(async () => {
    if (!user) return;
    setContactsLoading(true);
    try {
      const [summaries, settings] = await Promise.all([
        fetchConversationSummaries(),
        fetchContactNotificationSettings(user.id),
      ]);
      if (!mountedRef.current) return;

      const map = new Map<string, ContactEntry>();
      for (const summary of summaries) {
        if (summary.type !== 'direct' || !summary.peer_id) continue;
        if (summary.peer_id === user.id || map.has(summary.peer_id)) continue;
        map.set(summary.peer_id, {
          id: summary.peer_id,
          name:
            summary.peer_display_name?.trim() ||
            summary.peer_username?.trim() ||
            'Mesta member',
          username: summary.peer_username,
          avatarUrl: summary.peer_avatar_url,
        });
      }

      const list = Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
      setContacts(list);
      setContactSettings(
        Object.fromEntries(settings.map((row) => [row.contact_id, row])) as Record<
          string,
          ContactNotificationSetting
        >,
      );

      const missing = list.filter((contact) => !contact.username).slice(0, 8);
      if (missing.length) {
        const resolved = await Promise.all(
          missing.map(async (contact) => {
            try {
              const rows = await searchPeople(contact.name);
              return rows.find((row) => row.id === contact.id) ?? null;
            } catch {
              return null;
            }
          }),
        );
        if (!mountedRef.current) return;
        setContacts((prev) =>
          prev.map((contact) => {
            const hit = resolved.find((row) => row?.id === contact.id);
            if (!hit) return contact;
            return {
              ...contact,
              username: hit.username,
              name: contact.name || hit.display_name || hit.username,
              avatarUrl: contact.avatarUrl ?? hit.avatar_url,
            };
          }),
        );
      }
    } catch (error) {
      if (mountedRef.current) {
        toast.error(
          error instanceof Error ? error.message : 'Your contacts could not be loaded.',
        );
      }
    } finally {
      if (mountedRef.current) setContactsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void loadPreferences();
    void loadContacts();
    void refreshPushState();
  }, [user, loadPreferences, loadContacts, refreshPushState]);

  const updatePreference = async (patch: Partial<NotificationPreferences>) => {
    if (!user || !prefs) return;
    const key = Object.keys(patch)[0] ?? '';
    const previous = prefs;
    setPrefs({ ...prefs, ...patch });
    setSavingKey(key);
    try {
      await saveNotificationPreferences(user.id, patch);
      toast.success('Notification setting saved.');
    } catch (error) {
      if (mountedRef.current) {
        setPrefs(previous);
        toast.error(error instanceof Error ? error.message : 'The change could not be saved.');
      }
    } finally {
      if (mountedRef.current) setSavingKey(null);
    }
  };

  // Tone and volume changes are saved without a toast — the tone itself is the
  // feedback, and a toast on every tap would be noise.
  const saveQuietly = async (patch: Partial<NotificationPreferences>) => {
    if (!user || !prefs) return;
    const previous = prefs;
    setPrefs({ ...prefs, ...patch });
    try {
      await saveNotificationPreferences(user.id, patch);
      window.dispatchEvent(new Event(ALERT_PREFS_EVENT));
    } catch (error) {
      if (mountedRef.current) {
        setPrefs(previous);
        toast.error(error instanceof Error ? error.message : 'The change could not be saved.');
      }
    }
  };

  const runTest = async () => {
    if (!prefs) return;
    setTesting(true);
    // Play locally first so the tone is heard even if the push takes a moment.
    playAlertSound(prefs.alert_sound, prefs.alert_volume);
    if (prefs.vibration_enabled) vibrateAlert('message');
    const result = await sendTestNotification();
    if (mountedRef.current) setTesting(false);
    if (result.ok) toast.success('Test notification sent. Check this device.');
    else toast.error(result.error ?? 'The test notification could not be sent.');
  };

  const applyPreset = async (preset: PrivacyPreset) => {
    if (!user) return;
    setPresetBusy(preset);
    try {
      await applyPrivacyPreset(preset);
      const row = await fetchNotificationPreferences(user.id);
      if (mountedRef.current) {
        setPrefs(row ?? { ...DEFAULT_PREFERENCES, user_id: user.id, preset });
      }
      toast.success(`${PRESET_LABELS[preset]} preset applied.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The preset could not be applied.');
    } finally {
      if (mountedRef.current) setPresetBusy(null);
    }
  };

  const togglePush = async (next: boolean) => {
    if (!user) return;
    setPushBusy(true);
    try {
      if (next) {
        const result = await enablePush(user.id);
        if (result.ok) {
          toast.success('Push notifications are on for this device.');
        } else {
          toast.error(result.error ?? 'Push notifications could not be enabled.');
        }
      } else {
        await disablePush();
        toast.success('Push notifications are off for this device.');
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'The device subscription could not be updated.',
      );
    } finally {
      await refreshPushState();
      if (mountedRef.current) setPushBusy(false);
    }
  };

  const saveContact = async (contactId: string, patch: Partial<ContactNotificationSetting>) => {
    if (!user) return;
    const previous = contactSettings[contactId] ?? null;
    const base: ContactNotificationSetting = {
      id: `local-${contactId}`,
      user_id: user.id,
      contact_id: contactId,
      muted: false,
      mute_until: null,
      custom_sound: null,
      schedule_start: null,
      schedule_end: null,
      updated_at: new Date().toISOString(),
    };
    const optimistic: ContactNotificationSetting = {
      ...base,
      ...(previous ?? {}),
      ...patch,
    };
    setContactSettings((prev) => ({ ...prev, [contactId]: optimistic }));
    setContactSaving(contactId);
    try {
      await saveContactNotificationSetting(user.id, contactId, patch);
      toast.success('Contact notification settings saved.');
    } catch (error) {
      if (mountedRef.current) {
        setContactSettings((prev) => {
          const next = { ...prev };
          if (previous) next[contactId] = previous;
          else delete next[contactId];
          return next;
        });
        toast.error(
          error instanceof Error ? error.message : 'The contact settings could not be saved.',
        );
      }
    } finally {
      if (mountedRef.current) setContactSaving(null);
    }
  };

  const permissionLabel = PERMISSION_LABELS[push.permission] ?? 'Unknown';
  const permissionDenied = push.permission === 'denied';
  const permissionUnasked = push.permission === 'default';

  return (
    <div className="mx-auto w-full max-w-3xl">
      {isNativeApp() ? (
        <Link to="/app/diagnostics" className="block px-4 pt-4 text-sm font-medium underline md:px-6">
          Check push status on this phone
        </Link>
      ) : null}
      <div className="border-b border-border px-4 pb-5 pt-6 md:px-6">
        <p className="ed-meta">Delivery desk</p>
        <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight md:text-4xl">
          Notifications
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Decide what reaches you, when Mesta stays quiet, and how each contact is allowed to
          interrupt.
        </p>
        <div className="sig-masthead-rule mt-4" />
      </div>

      <div className="space-y-4 px-4 pb-12 pt-5 md:px-6">
        {!prefsLoading && !prefs ? (
          <Panel
            title="Notification settings unavailable"
            description="Your settings could not be read. Check your connection and try again."
          >
            <Button
              type="button"
              variant="outline"
              className="h-12"
              onClick={() => void loadPreferences()}
            >
              Try again
            </Button>
          </Panel>
        ) : (
          <>
            <NotificationCategoryGrid />

            <div className="rounded-xl border border-border bg-muted/40 p-4">
              <p className="text-sm font-semibold text-foreground">Android heads-up banners</p>
              <p className="mt-1 text-pretty text-xs text-muted-foreground">
                Android locks a notification channel's importance the first time an app posts to
                it. If alerts only land in the drawer, open Android Settings → Apps → MestaChat →
                Notifications and set the channel to Urgent with Pop on screen enabled. That is a
                one-time device setting the browser cannot change.
              </p>
            </div>

            {/* ------------------------------------------------------- device notifications */}
            <Panel
              title="Device notifications"
              icon={Smartphone}
              description="Push alerts are delivered by your browser, even when Mesta is closed."
            >
              {prefsLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-16 w-full rounded-md" />
                  <Skeleton className="h-10 w-full rounded-md" />
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={push.supported ? 'secondary' : 'outline'}>
                      {push.supported ? 'Push supported' : 'Push unsupported'}
                    </Badge>
                    <Badge variant="outline">Permission: {permissionLabel}</Badge>
                    <Badge variant="outline">
                      {push.subscribed ? 'Registered on this device' : 'Not registered'}
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-background/40 p-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                          push.subscribed
                            ? 'bg-accent/15 text-accent'
                            : 'bg-muted text-muted-foreground',
                        )}
                      >
                        {pushBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : push.subscribed ? (
                          <BellRing className="h-4 w-4" />
                        ) : (
                          <BellOff className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium">Push notifications on this device</p>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {push.subscribed
                            ? 'This browser is registered to receive alerts.'
                            : 'This browser is not registered yet.'}
                        </p>
                      </div>
                    </div>
                    <label className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center">
                      <Switch
                        checked={push.subscribed}
                        onCheckedChange={(value) => void togglePush(value)}
                        disabled={pushBusy || !push.supported}
                        aria-label="Push notifications on this device"
                      />
                    </label>
                  </div>

                  {!push.supported && (
                    <div className="flex items-start gap-2 rounded-md border border-border bg-muted/50 p-3">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        This browser does not support push notifications. You will still see in-app
                        alerts while Mesta is open, and your choices below are saved for other devices.
                      </p>
                    </div>
                  )}

                  {push.supported && permissionDenied && (
                    <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                      <p className="text-xs leading-relaxed text-foreground">
                        Notifications are blocked for this site. Allow them in your browser&apos;s site
                        settings, then reload this page to turn push back on.
                      </p>
                    </div>
                  )}

                  {push.supported && permissionUnasked && !push.subscribed && (
                    <div className="flex items-start gap-2 rounded-md border border-border bg-muted/50 p-3">
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        You have not granted permission yet. Turning this on will ask your browser for
                        permission first.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </Panel>

            {/* ---------------------------------------------------------------- categories */}
            <Panel
              title="Categories"
              icon={ShieldCheck}
              description="Choose which kinds of activity are allowed to reach you."
            >
              {prefsLoading || !prefs ? (
                <div className="space-y-3">
                  <Skeleton className="h-12 w-full rounded-md" />
                  <Skeleton className="h-12 w-full rounded-md" />
                  <Skeleton className="h-12 w-full rounded-md" />
                  <Skeleton className="h-12 w-full rounded-md" />
                </div>
              ) : (
                <div className="divide-y divide-border">
                  <SwitchRow
                    title="Messages"
                    description="New direct messages and replies."
                    icon={MessageSquare}
                    checked={prefs.messages_enabled}
                    onCheckedChange={(value) => void updatePreference({ messages_enabled: value })}
                    disabled={savingKey === 'messages_enabled'}
                  />
                  <SwitchRow
                    title="Calls"
                    description="Incoming voice and video call rings."
                    icon={Phone}
                    checked={prefs.calls_enabled}
                    onCheckedChange={(value) => void updatePreference({ calls_enabled: value })}
                    disabled={savingKey === 'calls_enabled'}
                  />
                  <SwitchRow
                    title="Groups"
                    description="Activity in group conversations you belong to."
                    icon={Users}
                    checked={prefs.groups_enabled}
                    onCheckedChange={(value) => void updatePreference({ groups_enabled: value })}
                    disabled={savingKey === 'groups_enabled'}
                  />
                  <SwitchRow
                    title="Activity"
                    description="Reactions, mentions, friend requests and other updates."
                    icon={Activity}
                    checked={prefs.activity_enabled}
                    onCheckedChange={(value) => void updatePreference({ activity_enabled: value })}
                    disabled={savingKey === 'activity_enabled'}
                  />
                </div>
              )}
            </Panel>

            {/* -------------------------------------------------------------------- alerts */}
            <Panel
              title="Alerts"
              icon={BellRing}
              description="How an alert behaves once it is allowed through."
            >
              {prefsLoading || !prefs ? (
                <div className="space-y-3">
                  <Skeleton className="h-12 w-full rounded-md" />
                  <Skeleton className="h-12 w-full rounded-md" />
                  <Skeleton className="h-12 w-full rounded-md" />
                  <Skeleton className="h-16 w-full rounded-md" />
                </div>
              ) : (
                <div className="divide-y divide-border">
                  <SwitchRow
                    title="Sound"
                    description="Play a tone when an alert arrives."
                    icon={Volume2}
                    checked={prefs.sound_enabled}
                    onCheckedChange={(value) => void updatePreference({ sound_enabled: value })}
                    disabled={savingKey === 'sound_enabled'}
                  />
                  {prefs.sound_enabled && (
                    <div className="space-y-5 py-4">
                      <TonePicker
                        label="Message tone"
                        hint="Tap a tone to hear it."
                        options={ALERT_SOUND_OPTIONS}
                        value={prefs.alert_sound}
                        onSelect={(id) => {
                          playAlertSound(id, prefs.alert_volume);
                          void saveQuietly({ alert_sound: id as NotificationPreferences['alert_sound'] });
                        }}
                      />
                      <TonePicker
                        label="Call tone"
                        hint="Used for incoming audio and video calls."
                        options={CALL_SOUND_OPTIONS}
                        value={prefs.call_sound}
                        onSelect={(id) => {
                          playAlertSound(id, prefs.alert_volume);
                          void saveQuietly({ call_sound: id as NotificationPreferences['call_sound'] });
                        }}
                      />
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium">Volume</p>
                            <p className="text-xs text-muted-foreground">
                              Applies to alerts while MestaChat is open.
                            </p>
                          </div>
                          <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                            {prefs.alert_volume}%
                          </span>
                        </div>
                        <Slider
                          value={[prefs.alert_volume]}
                          min={0}
                          max={100}
                          step={5}
                          aria-label="Alert volume"
                          onValueChange={([value]) =>
                            setPrefs((prev) => (prev ? { ...prev, alert_volume: value } : prev))
                          }
                          onValueCommit={([value]) => {
                            playAlertSound(prefs.alert_sound, value);
                            void saveQuietly({ alert_volume: value });
                          }}
                        />
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <Button
                          variant="secondary"
                          className="h-11 w-full sm:w-auto"
                          disabled={testing}
                          onClick={() => void runTest()}
                        >
                          {testing ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <Play className="mr-2 h-4 w-4" />
                          )}
                          Send test notification
                        </Button>
                        <p className="text-xs text-muted-foreground">
                          Delivers a real push to this device and plays the tone above.
                        </p>
                      </div>
                    </div>
                  )}
                  <SwitchRow
                    title="Vibration"
                    description={
                      vibrationSupported()
                        ? 'Buzz the device in step with the alert tone.'
                        : 'This browser does not expose vibration to web pages — iOS never does. The setting is saved for devices that support it.'
                    }
                    icon={Vibrate}
                    checked={prefs.vibration_enabled}
                    onCheckedChange={(value) => {
                      if (value) vibrateAlert('message');
                      void updatePreference({ vibration_enabled: value });
                    }}
                    disabled={savingKey === 'vibration_enabled'}
                  />
                  <SwitchRow
                    title="Preview"
                    description="Show who the message is from in the alert."
                    icon={Eye}
                    checked={prefs.preview_enabled}
                    onCheckedChange={(value) => void updatePreference({ preview_enabled: value })}
                    disabled={savingKey === 'preview_enabled'}
                  />
                  <div className="py-3">
                    <p className="mb-2 text-sm font-semibold text-foreground">
                      Notification preview
                    </p>
                    <NotificationPreviewPicker
                      value={prefs.notification_preview ?? 'plain'}
                      onChange={(mode) => void updatePreference({ notification_preview: mode })}
                      disabled={savingKey === 'notification_preview'}
                    />
                  </div>
                  <SwitchRow
                    title="Hide content on lock screen"
                    description="Message content is never sent to push services — Mesta messages are end-to-end encrypted, so only a generic alert can be shown. Keep this on to hide even the sender on a locked screen."
                    icon={Lock}
                    checked={prefs.hide_content_on_lock_screen}
                    onCheckedChange={(value) =>
                      void updatePreference({ hide_content_on_lock_screen: value })
                    }
                    disabled={savingKey === 'hide_content_on_lock_screen'}
                    badge={
                      <Badge variant="secondary" className="px-1.5 py-0 text-[10px] font-medium">
                        Recommended
                      </Badge>
                    }
                  />
                </div>
              )}
            </Panel>

            {/* ------------------------------------------------- quiet hours & do not disturb */}
            <Panel
              title="Quiet hours & Do Not Disturb"
              icon={Moon}
              description="Silence alerts during a daily window. Calls still ring unless Do Not Disturb is on."
            >
              {prefsLoading || !prefs ? (
                <div className="space-y-3">
                  <Skeleton className="h-12 w-full rounded-md" />
                  <Skeleton className="h-24 w-full rounded-md" />
                  <Skeleton className="h-12 w-full rounded-md" />
                  <Skeleton className="h-24 w-full rounded-md" />
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <SwitchRow
                      title="Quiet hours"
                      description="Mute non-urgent alerts between two times each day."
                      icon={Clock}
                      checked={prefs.quiet_hours_enabled}
                      onCheckedChange={(value) => void updatePreference({ quiet_hours_enabled: value })}
                      disabled={savingKey === 'quiet_hours_enabled'}
                    />
                    <div
                      className={cn(
                        'mt-2 grid gap-3 sm:grid-cols-2',
                        !prefs.quiet_hours_enabled && 'opacity-60',
                      )}
                    >
                      <Field label="Starts" htmlFor="quiet-hours-start">
                        <Input
                          id="quiet-hours-start"
                          type="time"
                          className="h-12"
                          value={toTimeValue(prefs.quiet_hours_start)}
                          onChange={(event) =>
                            void updatePreference({ quiet_hours_start: event.target.value })
                          }
                          disabled={!prefs.quiet_hours_enabled || savingKey === 'quiet_hours_start'}
                        />
                      </Field>
                      <Field label="Ends" htmlFor="quiet-hours-end">
                        <Input
                          id="quiet-hours-end"
                          type="time"
                          className="h-12"
                          value={toTimeValue(prefs.quiet_hours_end)}
                          onChange={(event) =>
                            void updatePreference({ quiet_hours_end: event.target.value })
                          }
                          disabled={!prefs.quiet_hours_enabled || savingKey === 'quiet_hours_end'}
                        />
                      </Field>
                    </div>
                  </div>

                  <div className="border-t border-border pt-4">
                    <SwitchRow
                      title="Do Not Disturb"
                      description="Hold every alert, including calls, until the window ends."
                      icon={Moon}
                      checked={prefs.dnd_enabled}
                      onCheckedChange={(value) => void updatePreference({ dnd_enabled: value })}
                      disabled={savingKey === 'dnd_enabled'}
                    />
                    <div
                      className={cn(
                        'mt-2 grid gap-3 sm:grid-cols-2',
                        !prefs.dnd_enabled && 'opacity-60',
                      )}
                    >
                      <Field label="Starts" htmlFor="dnd-start">
                        <Input
                          id="dnd-start"
                          type="time"
                          className="h-12"
                          value={toTimeValue(prefs.dnd_start)}
                          onChange={(event) => void updatePreference({ dnd_start: event.target.value })}
                          disabled={!prefs.dnd_enabled || savingKey === 'dnd_start'}
                        />
                      </Field>
                      <Field label="Ends" htmlFor="dnd-end">
                        <Input
                          id="dnd-end"
                          type="time"
                          className="h-12"
                          value={toTimeValue(prefs.dnd_end)}
                          onChange={(event) => void updatePreference({ dnd_end: event.target.value })}
                          disabled={!prefs.dnd_enabled || savingKey === 'dnd_end'}
                        />
                      </Field>
                    </div>
                  </div>
                </div>
              )}
            </Panel>

            {/* ------------------------------------------------------------------- presets */}
            <Panel
              title="Presets"
              icon={ShieldCheck}
              description="One tap sets every notification field at once. Fine-tune anything above."
              action={
                prefs ? (
                  <Badge variant="outline" className="shrink-0">
                    {PRESET_LABELS[prefs.preset] ?? 'Custom'}
                  </Badge>
                ) : null
              }
            >
              {prefsLoading ? (
                <div className="grid gap-2 sm:grid-cols-3">
                  <Skeleton className="h-16 w-full rounded-md" />
                  <Skeleton className="h-16 w-full rounded-md" />
                  <Skeleton className="h-16 w-full rounded-md" />
                </div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-3">
                  {PRESETS.map(({ value, label, hint, icon: Icon }) => (
                    <Button
                      key={value}
                      type="button"
                      variant={prefs?.preset === value ? 'default' : 'outline'}
                      className="h-auto min-h-12 justify-start gap-2 px-3 py-2 text-left"
                      onClick={() => void applyPreset(value)}
                      disabled={presetBusy !== null}
                    >
                      {presetBusy === value ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                      ) : (
                        <Icon className="h-4 w-4 shrink-0" />
                      )}
                      <span className="min-w-0">
                        <span className="block text-sm font-medium">{label}</span>
                        <span className="block text-[11px] font-normal leading-snug opacity-80">
                          {hint}
                        </span>
                      </span>
                    </Button>
                  ))}
                </div>
              )}
            </Panel>

            {/* -------------------------------------------------------- per-contact controls */}
            <Panel
              title="Per-contact controls"
              icon={Users}
              description="Mute one person, give them their own sound, or limit alerts to a schedule."
              action={
                contacts.length > 0 ? (
                  <Badge variant="outline" className="shrink-0">
                    {contacts.length}
                  </Badge>
                ) : null
              }
            >
              {contactsLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-32 w-full rounded-lg" />
                  <Skeleton className="h-32 w-full rounded-lg" />
                  <Skeleton className="h-32 w-full rounded-lg" />
                </div>
              ) : contacts.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="No contacts yet"
                  description="Start a direct conversation and that person will appear here with their own notification controls."
                />
              ) : (
                <ul className="space-y-2">
                  {contacts.map((contact) => (
                    <ContactRow
                      key={contact.id}
                      contact={contact}
                      setting={contactSettings[contact.id] ?? null}
                      saving={contactSaving === contact.id}
                      onSave={(patch) => void saveContact(contact.id, patch)}
                    />
                  ))}
                </ul>
              )}
            </Panel>

          </>
        )}
      </div>
    </div>
  );
}

function TonePicker({
  label,
  hint,
  options,
  value,
  onSelect,
}: {
  label: string;
  hint: string;
  options: { id: string; label: string }[];
  value: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = option.id === value;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(option.id)}
              className={cn(
                'min-h-11 rounded-full border px-4 text-sm font-medium transition-colors',
                active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-foreground hover:bg-muted',
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
