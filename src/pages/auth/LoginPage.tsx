import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AtSign, Eye, EyeOff, Loader2, Lock, Moon, ShieldCheck, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { toast } from 'sonner';
import { Logo } from '@/components/common/Logo';

const USERNAME_RE = /^[a-zA-Z0-9_]{3,24}$/;

const ASSURANCES = [
  'Sign in with your username — your email stays private',
  'Your encryption keys never leave this device',
  'No phone number, no SIM, no contact upload',
];

export default function LoginPage() {
  const { user, loading, signIn } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/app';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden="true" />
        <span className="sr-only">Loading your session</span>
      </div>
    );
  }

  if (user) return <Navigate to={from} replace />;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const handle = username.trim().replace(/^@/, '');
    if (!USERNAME_RE.test(handle)) {
      setError('Enter your username — 3 to 24 letters, numbers or underscores.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signIn(handle, password);
      if (result.error) {
        setError(result.error);
        return;
      }
      toast.success('Signed in.');
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-background md:flex-row">
      <aside className="relative hidden min-w-0 flex-1 flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground md:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-accent/20 blur-3xl" />

        <Link to="/" className="relative" aria-label="Mesta home">
          <Logo size="lg" showTagline tone="inverse" name="Mesta Chat" />
        </Link>

        <div className="relative max-w-md">
          <p className="ed-meta text-primary-foreground/60">Welcome back</p>
          <h1 className="mt-3 font-serif text-4xl font-bold leading-tight text-balance">
            Your Conversations. Your Privacy.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-primary-foreground/70 text-pretty">
            Connect freely. No SIM binding. No public email. Just your username.
          </p>

          <ul className="mt-8 space-y-3">
            {ASSURANCES.map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-primary-foreground/80">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span className="text-pretty">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-primary-foreground/40">
          End-to-end encrypted. We cannot read your messages.
        </p>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between px-5 py-4 md:px-8">
          <Link to="/" className="md:hidden" aria-label="Mesta home">
            <Logo size="sm" name="Mesta Chat" />
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </header>

        <div className="flex flex-1 items-center justify-center px-5 pb-12 md:px-8">
          <div className="w-full max-w-sm">
            <p className="ed-meta">Sign in</p>
            <h2 className="mt-2 font-serif text-2xl font-bold tracking-tight text-balance">
              Username and password
            </h2>
            <p className="mt-2 text-sm text-muted-foreground text-pretty">
              Your email address is never used to sign in and is never shown to anyone.
            </p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
              <div className="space-y-2">
                <Label htmlFor="username">Username</Label>
                <div className="relative">
                  <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="username"
                    name="username"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="h-12 pl-9"
                    placeholder="your_username"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    aria-invalid={Boolean(error)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="password">Password</Label>
                  <Link
                    to="/forgot-password"
                    className="shrink-0 text-xs font-medium text-accent underline-offset-4 hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    className="h-12 pl-9 pr-11"
                    placeholder="Your password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              )}

              <Button type="submit" className="h-12 w-full" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Signing in
                  </>
                ) : (
                  'Sign in'
                )}
              </Button>
            </form>

            <p className="mt-6 text-sm text-muted-foreground">
              New to Mesta?{' '}
              <Link to="/register" className="font-medium text-accent underline-offset-4 hover:underline">
                Create an account
              </Link>
            </p>

            <p className="mt-8 text-xs leading-relaxed text-muted-foreground text-pretty">
              By signing in you accept our{' '}
              <Link to="/privacy" className="underline underline-offset-4 hover:text-foreground">
                Privacy Policy
              </Link>
              . Email addresses are used only for verification and account recovery.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
