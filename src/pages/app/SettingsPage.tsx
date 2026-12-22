import { PrivacyControls } from '@/components/settings/PrivacyControls';
import { SecuritySection } from '@/components/settings/SecuritySection';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import DailyFeedbackDialog from '@/components/feedback/DailyFeedbackDialog';
import { Link, useNavigate } from 'react-router-dom';
import {
  Ban,
  Bell,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  MessageSquareHeart,
  Clock,
  Globe,
  Image as ImageIcon,
  Info,
  Keyboard,
  KeyRound,
  Laptop,
  LifeBuoy,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Palette,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
import {
  NotificationPreviewPicker,
  type NotificationPreviewMode,
} from '@/components/notifications/NotificationPreviewPicker';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchNotificationPreferences, saveNotificationPreferences } from '@/services/privacy';
import { cn } from '@/lib/utils';

type ThemeMode = 'light' | 'dark' | 'system';

const THEME_MODE_KEY = 'mesta-theme-mode';
const SUPPORT_EMAIL = 'apps.mestaindia@gmail.com';
const SUPPORT_MAILTO = `mailto:${SUPPORT_EMAIL}?subject=Mesta%20Chat%20help`;

function readThemeMode(): ThemeMode {
  const stored = localStorage.getItem(THEME_MODE_KEY);
  return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system';
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-7">
      <h2 className="font-serif text-xl font-bold">{title}</h2>
      {description && (
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
      )}
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-lg border border-border bg-card p-4', className)}>{children}</div>
  );
}

function NavRow({
  to,
  icon: Icon,
  label,
  description,
}: {
  to: string;
  icon: LucideIcon;
  label: string;
  description: string;
}) {
  return (
    <Link
      to={to}
      className="flex min-h-[56px] items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-muted">
        <Icon className="h-4 w-4 text-muted-foreground" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-pretty text-xs leading-relaxed text-muted-foreground">
          {description}
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

function FaqItem({ question, children }: { question: string; children: ReactNode }) {
  return (
    <details className="group border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 text-pretty">{question}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{children}</p>
    </details>
  );
}

export default function SettingsPage() {
  const { user, profile, signOut } = useAuth();
  const { setMode: applyThemeMode } = useTheme();
  const navigate = useNavigate();

  const [mode, setMode] = useState<ThemeMode>(readThemeMode);
  const setThemeRef = useRef(applyThemeMode);
  setThemeRef.current = applyThemeMode;

  const [previewMode, setPreviewMode] = useState<NotificationPreviewMode>('plain');
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [previewSaving, setPreviewSaving] = useState(false);

  const [signingOut, setSigningOut] = useState(false);

  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(THEME_MODE_KEY, mode);
    if (mode === 'system') {
      const query = window.matchMedia('(prefers-color-scheme: dark)');
      setThemeRef.current(query.matches ? 'dark' : 'light');
      const handler = (event: MediaQueryListEvent) => {
        setThemeRef.current(event.matches ? 'dark' : 'light');
      };
      query.addEventListener('change', handler);
      return () => query.removeEventListener('change', handler);
    }
    setThemeRef.current(mode);
    return undefined;
  }, [mode]);

  useEffect(() => {
    if (!user) {
      setPreviewLoading(false);
      return;
    }
    let active = true;
    setPreviewLoading(true);
    const run = async () => {
      try {
        const preferences = await fetchNotificationPreferences(user.id);
        if (!active) return;
        setPreviewMode(preferences?.notification_preview === 'encrypted' ? 'encrypted' : 'plain');
      } catch {
        if (active) setPreviewMode('plain');
      } finally {
        if (active) setPreviewLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [user]);


  const handlePreviewChange = async (next: NotificationPreviewMode) => {
    if (!user || previewSaving || next === previewMode) return;
    const previous = previewMode;
    setPreviewMode(next);
    setPreviewSaving(true);
    try {
      await saveNotificationPreferences(user.id, { notification_preview: next });
      toast.success(
        next === 'plain'
          ? 'Notifications will show the message text.'
          : 'Notifications will hide the message text.',
      );
    } catch (err) {
      if (mountedRef.current) setPreviewMode(previous);
      toast.error(
        err instanceof Error ? err.message : 'Notification type could not be saved. Try again.',
      );
    } finally {
      if (mountedRef.current) setPreviewSaving(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate('/login');
    } catch {
      toast.error('Signing out failed. Try again.');
    } finally {
      if (mountedRef.current) setSigningOut(false);
    }
  };

  const displayName = profile?.display_name?.trim() || profile?.username || 'Your profile';
  const username = profile?.username ?? '—';
  const initials = (profile?.display_name?.trim() || profile?.username || 'M')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="border-b border-border px-4 pb-5 pt-6 md:px-6">
        <p className="ed-meta">Preferences</p>
        <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight md:text-4xl">Settings</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Your account, what you share, how your keys are kept, and how to reach us.
        </p>
        <div className="sig-masthead-rule mt-4" />
      </div>

      <div className="px-4 pb-12 md:px-6">
        <Section
          title="Account Information"
          description="Who you are on Mesta, how it looks, and where your media lives."
        >
          <Card>
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 font-serif text-base font-bold text-primary">
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-serif text-lg font-bold">{displayName}</p>
                <p className="truncate text-xs text-muted-foreground">@{username}</p>
              </div>
              <Badge variant="outline" className="shrink-0 font-normal capitalize">
                {profile?.role ?? 'member'}
              </Badge>
            </div>

            <dl className="mt-3 divide-y divide-border border-t border-border">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="shrink-0 text-sm text-muted-foreground">Email</dt>
                <dd className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-sm font-medium">{user?.email ?? 'Not set'}</span>
                  {profile?.email_verified ? (
                    <Badge className="shrink-0 gap-1 border-transparent bg-accent font-normal text-accent-foreground">
                      <Check className="h-3 w-3" />
                      Verified
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="shrink-0 font-normal text-muted-foreground"
                    >
                      Unverified
                    </Badge>
                  )}
                </dd>
              </div>
            </dl>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Your email is private. It is never shown on your profile and never searchable.
            </p>
          </Card>

          <NavRow
            to="/app/profile"
            icon={UserRound}
            label="Edit profile"
            description="Change your display name, photo and about text."
          />

          <Card>
            <div className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-muted-foreground" />
              <p className="font-serif text-base font-bold">Appearance</p>
            </div>
            <div
              role="group"
              aria-label="Theme"
              className="mt-3 grid grid-cols-3 gap-1 rounded-lg border border-border bg-muted p-1"
            >
              {(['light', 'dark', 'system'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setMode(option)}
                  aria-pressed={mode === option}
                  className={cn(
                    'h-12 rounded-md text-sm font-medium capitalize transition-colors',
                    mode === option
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {option}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              {mode === 'system'
                ? 'Mesta follows your operating system’s light or dark preference and switches with it.'
                : `Mesta stays in ${mode} mode regardless of your system setting.`}
            </p>
          </Card>

                  </Section>

        <Section
          title="Privacy"
          description="Who can reach you, what they can see, and what your notifications reveal."
        >
          <PrivacyControls />
        </Section>

        <Section
          title="Security"
          description="How your keys are kept, which devices hold them, and how you verify them."
        >
          <SecuritySection />
        </Section>

        <Section title="Notifications" description="Alerts for messages, calls and groups.">
          <Card>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Message alerts, call ringing, group activity, sounds and quiet hours are managed in one
              place. Alerts fire while Mesta is open in a tab — nothing is pushed through a
              third-party notification service.
            </p>
          </Card>
          <NavRow
            to="/app/notifications"
            icon={Bell}
            label="Notification settings"
            description="Alerts, sounds, quiet hours and do-not-disturb."
          />
          <button
            type="button"
            onClick={() => setFeedbackOpen(true)}
            className="flex min-h-[56px] w-full items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-muted">
              <MessageSquareHeart className="h-4 w-4 text-muted-foreground" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">Feedback &amp; suggestions</span>
              <span className="block text-pretty text-xs leading-relaxed text-muted-foreground">
                Rate your experience, report a bug or suggest an improvement.
              </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        </Section>

        <Section
          title="Help & Support"
          description="Answers to the questions we get most, and a way to reach a person."
        >
          <Card>
            <FaqItem question="Are my messages really end-to-end encrypted?">
              Yes. Messages, photos and movements are encrypted on your device with a per-conversation
              AES key, wrapped separately for each member device. The server only ever stores
              ciphertext it cannot open.
            </FaqItem>
            <FaqItem question="How do I move Mesta to a new device?">
              Open Security → Linked Devices and approve the new browser from a device you already
              trust. Keys are wrapped per device, so the new one can read only what it is given.
            </FaqItem>
            <FaqItem question="Can I hide message text from lock-screen banners?">
              Yes. Set Notification preview to Encrypted Message in Notification settings, and the body is replaced
              with a neutral line while the sender name stays visible.
            </FaqItem>
            <FaqItem question="How do I report a problem or a person?">
              Email the team using the contact link below. Include the username and a short
              description — never send your recovery phrase or private key.
            </FaqItem>
          </Card>

          <a
            href={SUPPORT_MAILTO}
            className="flex min-h-[56px] items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-muted">
              <LifeBuoy className="h-4 w-4 text-muted-foreground" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">Contact support</span>
              <span className="block truncate text-xs leading-relaxed text-muted-foreground">
                {SUPPORT_EMAIL}
              </span>
            </span>
            <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
          </a>
        </Section>

        <Section title="Sign Out" description="End this session on this browser.">
          <Card>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Signing out clears this browser’s session. Your keys stay wrapped on your other
              devices, so nothing is lost.
            </p>
            <Button
              type="button"
              variant="outline"
              className="mt-3 h-12 w-full gap-2 sm:w-auto"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
            >
              {signingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
              Sign out
            </Button>
          </Card>
        </Section>
      </div>
      <DailyFeedbackDialog forceOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </div>
  );
}
