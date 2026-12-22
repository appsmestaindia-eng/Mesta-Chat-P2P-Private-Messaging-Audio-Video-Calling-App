import { Link } from 'react-router-dom';
import {
  ArrowRight,
  AtSign,
  Check,
  FileLock2,
  Lock,
  MailX,
  Moon,
  PhoneOff,
  ShieldCheck,
  Smartphone,
  Sun,
  Video,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { Logo } from '@/components/common/Logo';
import {
  CallsVisual,
  E2eeVisual,
  MediaVisual,
  NoSimVisual,
  SecurityVisual,
  UsernameVisual,
} from '@/components/landing/Visuals';

const FEATURES = [
  {
    icon: Lock,
    kicker: 'End-to-end encryption',
    title: 'Private conversations, sealed on your device',
    body: 'Every message is encrypted with AES-GCM 256 before it leaves your browser. Conversation keys are wrapped per device with ECDH P-256, so the server only ever holds ciphertext it cannot open.',
    points: ['Keys never leave your device', 'Per-device key envelopes', 'Rotate a conversation key any time'],
    visual: <E2eeVisual />,
  },
  {
    icon: PhoneOff,
    kicker: 'No SIM binding',
    title: 'No phone number. No SIM. No contact upload.',
    body: 'Mesta never asks for a phone number, so there is nothing to leak, recycle or link back to you. Your account exists only as a username and a verified email kept private on the server.',
    points: ['Nothing tied to a carrier', 'No address book upload', 'Nothing to port or recycle'],
    visual: <NoSimVisual />,
  },
  {
    icon: AtSign,
    kicker: 'Username identity',
    title: 'One username is all anyone ever sees',
    body: 'People find you by your exact username — never by email, never by phone. Your email address is used once to verify the account and then stays out of every public surface.',
    points: ['Username-only discovery', 'Email never shown on profiles', 'Email search is blocked'],
    visual: <UsernameVisual />,
  },
  {
    icon: FileLock2,
    kicker: 'Encrypted media',
    title: 'Photos, videos and files, encrypted before upload',
    body: 'Images, video, documents and voice notes are encrypted on your device and stored as opaque blobs. Recipients decrypt locally, and disappearing timers purge the ciphertext from the server.',
    points: ['Encrypted attachments', 'Voice notes with timers', 'Disappearing messages'],
    visual: <MediaVisual />,
  },
  {
    icon: ShieldCheck,
    kicker: 'Account security',
    title: 'Privacy-first account protection',
    body: 'Passwords are hashed by Supabase Auth and never stored in plaintext. Sign-in is throttled, every attempt is logged, and administrative access to private data is written to an immutable audit trail.',
    points: ['Hashed passwords only', 'Login throttling and lockout', 'Audited admin access'],
    visual: <SecurityVisual />,
  },
  {
    icon: Video,
    kicker: 'Secure calling',
    title: 'Audio and video calls that stay between you',
    body: 'Calls run peer-to-peer over WebRTC with DTLS-SRTP encryption, falling back to a TURN relay only when a direct path is impossible. Group calls connect every participant directly.',
    points: ['Peer-to-peer by default', 'TURN relay fallback', 'Group voice and video'],
    visual: <CallsVisual />,
  },
];

const STEPS = [
  { title: 'Create your account', body: 'Pick a username and password, and add an email only so we can verify you own the account.' },
  { title: 'Verify once', body: 'Enter the six-digit code we send. After that, you sign in with your username — never your email.' },
  { title: 'Start talking', body: 'Find people by username, open a chat, and every message is encrypted before it is sent.' },
];

export default function LandingPage() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="landing-legacy min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-5 md:gap-4 md:px-8">
          <Link to="/" aria-label="MestaChat home" className="min-w-0">
            <Logo size="md" showTagline name="Mesta Chat" />
          </Link>
          <nav className="ml-6 hidden items-center gap-6 md:flex">
            <a href="#privacy" className="text-sm text-muted-foreground hover:text-foreground">
              Privacy
            </a>
            <a href="#features" className="text-sm text-muted-foreground hover:text-foreground">
              Features
            </a>
            <a href="#how" className="text-sm text-muted-foreground hover:text-foreground">
              How it works
            </a>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            {user ? (
              <Button asChild className="h-10 px-3 md:px-4">
                <Link to="/app">Open app</Link>
              </Button>
            ) : (
              <>
                <Button variant="outline" asChild className="hidden h-10 px-3 md:inline-flex md:px-4">
                  <Link to="/login">Login</Link>
                </Button>
                <Button asChild className="h-10 px-3 md:px-4">
                  <Link to="/register">Get Started</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-accent/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-accent/10 blur-3xl" />

          <div className="relative mx-auto grid w-full max-w-6xl gap-10 px-5 py-14 md:grid-cols-2 md:items-center md:gap-14 md:px-8 md:py-24">
            <div className="min-w-0">
              <p className="ed-meta">MestaChat &mdash; privacy-first messaging</p>
              <h1 className="mt-4 font-serif text-4xl font-bold leading-[1.08] tracking-tight text-balance md:text-6xl">
                Your Conversations. Your Privacy.
              </h1>
              <p className="mt-5 max-w-prose text-base leading-relaxed text-muted-foreground text-pretty md:text-lg">
                Connect freely. No SIM binding. No public email. Just your username.
              </p>

              <div className="mt-8 flex flex-col gap-3 md:flex-row">
                <Button asChild className="h-12 px-6">
                  <Link to="/register">
                    Get Started
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button variant="outline" asChild className="h-12 px-6">
                  <Link to="/login">Login</Link>
                </Button>
              </div>

              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
                {['No phone number', 'No public email', 'End-to-end encrypted'].map((item) => (
                  <li key={item} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Check className="h-4 w-4 shrink-0 text-accent" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="min-w-0">
              <div className="ed-card overflow-hidden rounded-xl border border-border p-0">
                <div className="aspect-[4/3] w-full">
                  <E2eeVisual />
                </div>
                <div className="flex items-center gap-3 border-t border-border px-4 py-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
                    <Lock className="h-4 w-4" />
                  </span>
                  <p className="min-w-0 text-xs leading-relaxed text-muted-foreground">
                    Messages are sealed on your device. Mesta stores ciphertext only.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Trust strip */}
        <section className="border-y border-border bg-muted/40">
          <div className="mx-auto grid w-full max-w-6xl gap-6 px-5 py-8 md:grid-cols-3 md:px-8">
            {[
              { icon: Smartphone, title: 'No SIM required', body: 'Sign up with a username, not a phone number.' },
              { icon: MailX, title: 'Email stays private', body: 'Never shown on profiles, never searchable.' },
              { icon: ShieldCheck, title: 'Encrypted by default', body: 'Every message, file and call is protected.' },
            ].map((item) => (
              <div key={item.title} className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
                  <item.icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground text-pretty">{item.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto w-full max-w-6xl px-5 py-16 md:px-8 md:py-24">
          <div className="max-w-2xl">
            <p className="ed-meta">What makes Mesta different</p>
            <h2 className="mt-3 font-serif text-3xl font-bold tracking-tight text-balance md:text-4xl">
              Privacy you can verify, not just read about
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground text-pretty">
              Six design decisions that keep your identity, your conversations and your media out of
              everyone else's hands — including ours.
            </p>
          </div>

          <div className="mt-12 space-y-14 md:space-y-20">
            {FEATURES.map((feature, index) => (
              <article
                key={feature.title}
                className="grid items-center gap-8 md:grid-cols-2 md:gap-14"
              >
                <div className={index % 2 === 1 ? 'min-w-0 md:order-2' : 'min-w-0'}>
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
                      <feature.icon className="h-5 w-5" />
                    </span>
                    <p className="ed-meta">{feature.kicker}</p>
                  </div>
                  <h3 className="mt-4 font-serif text-2xl font-bold tracking-tight text-balance md:text-3xl">
                    {feature.title}
                  </h3>
                  <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground text-pretty md:text-base">
                    {feature.body}
                  </p>
                  <ul className="mt-5 space-y-2">
                    {feature.points.map((point) => (
                      <li key={point} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                        <span className="text-pretty">{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className={index % 2 === 1 ? 'min-w-0 md:order-1' : 'min-w-0'}>
                  <div className="ed-card overflow-hidden rounded-xl border border-border p-0">
                    <div className="aspect-[4/3] w-full">{feature.visual}</div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="border-y border-border bg-muted/40">
          <div className="mx-auto w-full max-w-6xl px-5 py-16 md:px-8 md:py-20">
            <p className="ed-meta">How it works</p>
            <h2 className="mt-3 font-serif text-3xl font-bold tracking-tight text-balance md:text-4xl">
              Three steps, then you never type your email again
            </h2>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {STEPS.map((step, index) => (
                <div key={step.title} className="ed-card min-w-0 p-6">
                  <span className="font-serif text-3xl font-bold text-accent/40">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h3 className="mt-3 font-serif text-lg font-bold text-balance">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
                    {step.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Privacy band */}
        <section id="privacy" className="bg-primary text-primary-foreground">
          <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-16 md:grid-cols-2 md:items-center md:px-8 md:py-20">
            <div className="min-w-0">
              <p className="ed-meta text-primary-foreground/60">Email privacy policy</p>
              <h2 className="mt-3 font-serif text-3xl font-bold tracking-tight text-balance md:text-4xl">
                Your email is account data, not public identity
              </h2>
              <p className="mt-4 max-w-prose text-sm leading-relaxed text-primary-foreground/70 text-pretty md:text-base">
                We never display your email on your profile, never let anyone search by it, and never
                use it as a messaging identifier. Access is restricted to authorised backend
                operations and every administrative lookup is written to an audit log.
              </p>
              <p className="mt-4 max-w-prose text-sm leading-relaxed text-primary-foreground/60 text-pretty">
                We disclose account information only when legally required through valid legal
                process or an applicable emergency obligation. We do not promise absolute
                confidentiality against lawful disclosure.
              </p>
              <Button
                variant="ghost"
                asChild
                className="mt-6 h-11 border border-primary-foreground/40 text-primary-foreground hover:bg-primary-foreground/10"
              >
                <Link to="/privacy">Read the Privacy Policy</Link>
              </Button>
            </div>

            <div className="min-w-0">
              <div className="overflow-hidden rounded-xl border border-primary-foreground/20">
                <div className="aspect-[4/3] w-full">
                  <SecurityVisual />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto w-full max-w-6xl px-5 py-16 text-center md:px-8 md:py-24">
          <h2 className="mx-auto max-w-2xl font-serif text-3xl font-bold tracking-tight text-balance md:text-4xl">
            Start a conversation nobody else can read
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-muted-foreground text-pretty">
            Create your username, verify once, and leave your phone number out of it entirely.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 md:flex-row">
            <Button asChild className="h-12 px-6">
              <Link to="/register">
                Get Started
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" asChild className="h-12 px-6">
              <Link to="/login">Login</Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 py-10 md:flex-row md:items-start md:justify-between md:px-8">
          <div className="min-w-0">
            <Logo size="md" showTagline name="Mesta Chat" />
            <p className="mt-2 max-w-sm text-sm text-muted-foreground text-pretty">
              Private messaging without a phone number. End-to-end encrypted by default.
            </p>
            <div className="mt-4 flex items-center gap-2">
              <img
                src="/brand/mesta-company.png"
                alt="Mesta"
                className="h-5 w-5 shrink-0 object-contain"
                decoding="async"
              />
              <span className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                An Mesta Company
              </span>
            </div>
          </div>
          <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <Link to="/policies" className="text-muted-foreground hover:text-foreground">
              Policies &amp; Legal
            </Link>
            <Link to="/privacy" className="text-muted-foreground hover:text-foreground">
              Privacy Policy
            </Link>
            <Link to="/register" className="text-muted-foreground hover:text-foreground">
              Get Started
            </Link>
            <Link to="/login" className="text-muted-foreground hover:text-foreground">
              Login
            </Link>
          </nav>
        </div>
        <div className="border-t border-border">
          <p className="mx-auto w-full max-w-6xl px-5 py-4 text-xs text-muted-foreground md:px-8">
            © 2026 MestaChat. Email addresses are used only for verification and account recovery.
          </p>
        </div>
      </footer>
    </div>
  );
}
