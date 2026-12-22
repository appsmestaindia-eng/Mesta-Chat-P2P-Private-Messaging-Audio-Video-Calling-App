import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Eye, EyeOff, Loader2, Lock, Moon, Sun, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { UsernameSuggestions } from '@/components/profile/UsernameSuggestions';
import { useTheme } from '@/contexts/ThemeContext';
import { supabase } from '@/db/supabase';
import { isUsernameAvailable } from '@/services/api';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Logo } from '@/components/common/Logo';
import { claimPendingReferral } from '@/services/referrals';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_RE = /^[A-Za-z0-9_]{3,24}$/;
const PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

const PRIVACY_POINTS = [
  'No phone number, ever',
  'Find people by username, not by contact list',
  'Messages are encrypted on your device',
  'Delete your account and its data at any time',
];

type UsernameStatus = 'idle' | 'invalid' | 'checking' | 'available' | 'taken' | 'error';

interface FormErrors {
  email?: string;
  username?: string;
  password?: string;
  confirm?: string;
  terms?: string;
  privacy?: string;
  policies?: string;
}

interface RegisterResponse {
  user_id: string;
  username: string;
  access_token: string | null;
  refresh_token: string | null;
}

async function readFunctionError(error: unknown): Promise<string | null> {
  if (!error || typeof error !== 'object' || !('context' in error)) return null;
  const context = (error as { context?: unknown }).context;
  if (!(context instanceof Response)) return null;
  try {
    const raw = await context.text();
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && 'error' in parsed) {
      const message = (parsed as { error?: unknown }).error;
      if (typeof message === 'string' && message.trim()) return message;
    }
  } catch {
    return null;
  }
  return null;
}

export default function RegisterPage() {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [agreePolicies, setAgreePolicies] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>('idle');
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const value = username.trim();
    if (!value) {
      setUsernameStatus('idle');
      return;
    }
    if (!USERNAME_RE.test(value)) {
      setUsernameStatus('invalid');
      return;
    }

    setUsernameStatus('checking');
    let cancelled = false;
    const timer = setTimeout(() => {
      isUsernameAvailable(value)
        .then((available) => {
          if (!cancelled) setUsernameStatus(available ? 'available' : 'taken');
        })
        .catch(() => {
          if (!cancelled) setUsernameStatus('error');
        });
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username]);

  const passwordChecks = [
    { label: '8+ characters', met: password.length >= 8 },
    { label: 'Upper & lower case', met: /[a-z]/.test(password) && /[A-Z]/.test(password) },
    { label: 'At least one number', met: /\d/.test(password) },
  ];

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedUsername = username.trim();
    const nextErrors: FormErrors = {};

    if (!EMAIL_RE.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!USERNAME_RE.test(trimmedUsername)) {
      nextErrors.username = 'Use 3 to 24 letters, numbers, or underscores.';
    } else if (usernameStatus === 'taken') {
      nextErrors.username = 'That username is already taken.';
    }
    if (!PASSWORD_RE.test(password)) {
      nextErrors.password = 'Use at least 8 characters with upper and lower case letters and a number.';
    }
    if (confirm !== password) {
      nextErrors.confirm = 'Passwords do not match.';
    }
    if (!agreeTerms) {
      nextErrors.terms = 'Please accept the User Agreement to continue.';
    }
    if (!agreePrivacy) {
      nextErrors.privacy = 'Please accept the Privacy Policy to continue.';
    }
    if (!agreePolicies) {
      nextErrors.policies = 'Please accept the published policies to continue.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke('auth-register', {
        body: {
          email: trimmedEmail,
          password,
          username: trimmedUsername,
          display_name: trimmedUsername,
        },
      });

      if (error) {
        const message =
          (await readFunctionError(error)) ??
          'We could not create your account. Please try again.';
        setFormError(message);
        toast.error(message);
        return;
      }

      const payload = data as RegisterResponse | null;

      if (!payload?.access_token || !payload.refresh_token) {
        const message = 'Your account was created, but we could not sign you in. Please log in.';
        setFormError(message);
        toast.error(message);
        navigate('/login', { replace: true });
        return;
      }

      const { error: sessionError } = await supabase.auth.setSession({
        access_token: payload.access_token,
        refresh_token: payload.refresh_token,
      });

      if (sessionError) {
        const message = 'Your account was created, but we could not sign you in. Please log in.';
        setFormError(message);
        toast.error(message);
        navigate('/login', { replace: true });
        return;
      }

      // Attribution runs after the session exists, so the claim is made as the
      // new account. A failure here must never block sign-in.
      await claimPendingReferral();

      toast.success('Welcome to MestaChat.');
      navigate('/app', { replace: true });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background md:grid md:grid-cols-2">
      {/* Editorial panel */}
      <aside className="hidden flex-col justify-between bg-primary p-10 text-primary-foreground md:flex md:p-14">
        <Link to="/" aria-label="Mesta home">
          <Logo size="lg" showTagline tone="inverse" name="Mesta Chat" />
        </Link>

        <div className="max-w-md">
          <p className="ed-meta text-primary-foreground">Create your account</p>
          <h2 className="mt-5 font-serif text-4xl leading-tight">A quieter place to talk.</h2>
          <p className="mt-5 text-base leading-relaxed">
            Mesta asks for two things: an email address and a username. Everything else &mdash;
            your number, your contacts, your location &mdash; stays with you.
          </p>

          <ul className="mt-8 space-y-3">
            {PRIVACY_POINTS.map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm leading-relaxed">
                <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>

          <blockquote className="ed-pullquote mt-10 text-primary-foreground">
            Privacy is not a setting you switch on. It is the default.
          </blockquote>
        </div>

        <p className="ed-meta text-primary-foreground">Mesta &mdash; private by default</p>
      </aside>

      {/* Form panel */}
      <div className="flex min-h-screen flex-col md:min-h-0">
        <div className="flex items-center justify-between px-5 py-5 md:justify-end md:px-10">
          <Link to="/" className="md:hidden" aria-label="Mesta home">
            <Logo size="sm" name="Mesta Chat" />
          </Link>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="h-12 w-12 md:h-10 md:w-10"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </Button>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 pb-14 md:px-10">
          <div className="ed-reveal w-full max-w-md">
            <p className="ed-meta">New account</p>
            <h1 className="mt-3 font-serif text-3xl leading-tight md:text-4xl">
              Create your account
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              An email address and a username are all you need. No phone number required.
            </p>

            <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
              {formError && (
                <div
                  role="alert"
                  className="border-l-2 border-destructive bg-muted px-4 py-3 text-sm text-destructive"
                >
                  {formError}
                </div>
              )}

              <div>
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  aria-invalid={Boolean(errors.email)}
                  className="mt-2 h-12 text-base md:text-base"
                  required
                />
                {errors.email && <p className="mt-1.5 text-sm text-destructive">{errors.email}</p>}
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Used once to verify you own the account. Never shown to anyone, never searchable,
                  and never needed to sign in.
                </p>
              </div>

              <div>
                <Label htmlFor="username">Username</Label>
                <div className="relative mt-2">
                  <span
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  >
                    @
                  </span>
                  <Input
                    id="username"
                    name="username"
                    autoComplete="username"
                    placeholder="your_handle"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    aria-invalid={Boolean(errors.username)}
                    className="h-12 pl-9 pr-11 text-base md:text-base"
                    required
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2">
                    {usernameStatus === 'checking' && (
                      <Loader2
                        className="h-4 w-4 animate-spin text-muted-foreground"
                        aria-hidden="true"
                      />
                    )}
                    {usernameStatus === 'available' && (
                      <Check className="h-4 w-4 text-accent" aria-hidden="true" />
                    )}
                    {usernameStatus === 'taken' && (
                      <X className="h-4 w-4 text-destructive" aria-hidden="true" />
                    )}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed">
                  {usernameStatus === 'checking' && (
                    <span className="text-muted-foreground">Checking availability&hellip;</span>
                  )}
                  {usernameStatus === 'available' && (
                    <span className="text-foreground">@{username.trim()} is available.</span>
                  )}
                  {usernameStatus === 'taken' && (
                    <span className="text-destructive">@{username.trim()} is already taken.</span>
                  )}
                  {usernameStatus === 'invalid' && (
                    <span className="text-muted-foreground">
                      3 to 24 characters: letters, numbers, and underscores only.
                    </span>
                  )}
                  {usernameStatus === 'error' && (
                    <span className="text-muted-foreground">
                      Availability could not be checked. We will confirm it when you submit.
                    </span>
                  )}
                  {usernameStatus === 'idle' && (
                    <span className="text-muted-foreground">
                      This is how people will find you. You can change it later in your profile.
                    </span>
                  )}
                </p>
                {errors.username && (
                  <p className="mt-1.5 text-sm text-destructive">{errors.username}</p>
                )}
                <UsernameSuggestions
                  seed={email.split('@')[0] ?? ''}
                  exclude={username.trim().toLowerCase()}
                  onPick={(name) => {
                    setUsername(name);
                    setErrors((prev) => ({ ...prev, username: undefined }));
                  }}
                />
              </div>

              <div>
                <Label htmlFor="password">Password</Label>
                <div className="relative mt-2">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    aria-invalid={Boolean(errors.password)}
                    className="h-12 pr-12 text-base md:text-base"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-0 top-0 grid h-12 w-12 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {password.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                    {passwordChecks.map((check) => (
                      <li
                        key={check.label}
                        className={cn(
                          'flex items-center gap-1.5 text-xs',
                          check.met ? 'text-foreground' : 'text-muted-foreground',
                        )}
                      >
                        <Check
                          className={cn(
                            'h-3.5 w-3.5',
                            check.met ? 'text-accent' : 'text-muted-foreground',
                          )}
                          aria-hidden="true"
                        />
                        {check.label}
                      </li>
                    ))}
                  </ul>
                )}
                {errors.password && (
                  <p className="mt-1.5 text-sm text-destructive">{errors.password}</p>
                )}
              </div>

              <div>
                <Label htmlFor="confirm">Confirm password</Label>
                <Input
                  id="confirm"
                  type={showPassword ? 'text' : 'password'}
                  name="confirm"
                  autoComplete="new-password"
                  placeholder="Repeat your password"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  aria-invalid={Boolean(errors.confirm)}
                  className="mt-2 h-12 text-base md:text-base"
                  required
                />
                {errors.confirm && (
                  <p className="mt-1.5 text-sm text-destructive">{errors.confirm}</p>
                )}
              </div>

              <div className="space-y-4 border-t border-border pt-5">
                <p className="text-sm text-muted-foreground text-pretty">
                  Read the full{' '}
                  <Link
                    to="/policies"
                    className="text-accent underline underline-offset-4 hover:no-underline"
                  >
                    Policies &amp; Legal
                  </Link>{' '}
                  published by Mesta Chat before you create an account.
                </p>
                <div>
                  <div className="flex items-start gap-3">
                    <Checkbox
                      id="policies"
                      checked={agreePolicies}
                      onCheckedChange={(checked) => setAgreePolicies(checked === true)}
                      className="mt-1 h-5 w-5"
                      required
                    />
                    <Label htmlFor="policies" className="text-sm font-normal leading-relaxed">
                      I have read and accept the published Policies &amp; Legal, including the
                      Community Guidelines and the Acceptable Use Policy.
                    </Label>
                  </div>
                  {errors.policies && (
                    <p className="mt-1.5 text-sm text-destructive">{errors.policies}</p>
                  )}
                </div>
                <div>
                  <div className="flex items-start gap-3">
                    <Checkbox
                      id="terms"
                      checked={agreeTerms}
                      onCheckedChange={(checked) => setAgreeTerms(checked === true)}
                      className="mt-1 h-5 w-5"
                    />
                    <div className="text-sm leading-relaxed">
                      <Label htmlFor="terms" className="font-normal">
                        I agree to the User Agreement.
                      </Label>{' '}
                      <Dialog>
                        <DialogTrigger asChild>
                          <button
                            type="button"
                            className="text-accent underline underline-offset-4 hover:no-underline"
                          >
                            Read the summary
                          </button>
                        </DialogTrigger>
                        <DialogContent className="max-w-lg">
                          <DialogHeader>
                            <DialogTitle className="font-serif text-2xl">
                              User Agreement
                            </DialogTitle>
                            <DialogDescription>
                              A plain-language summary of the rules that keep Mesta usable.
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
                            <p>
                              You must be old enough to consent to online services in your country,
                              or have a guardian&rsquo;s permission, to hold an account.
                            </p>
                            <p>
                              One account per person. Usernames are unique and may not be used to
                              impersonate someone else or to mislead people about who you are.
                            </p>
                            <p>
                              You are responsible for what you send. Harassment, threats, and
                              illegal content lead to suspension, and repeated reports are reviewed
                              by a human.
                            </p>
                            <p>
                              You can delete your account at any time. Messages you sent are removed
                              from your conversations, and your profile is no longer discoverable.
                            </p>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </div>
                  {errors.terms && (
                    <p className="mt-1.5 text-sm text-destructive">{errors.terms}</p>
                  )}
                </div>

                <div>
                  <div className="flex items-start gap-3">
                    <Checkbox
                      id="privacy"
                      checked={agreePrivacy}
                      onCheckedChange={(checked) => setAgreePrivacy(checked === true)}
                      className="mt-1 h-5 w-5"
                    />
                    <div className="text-sm leading-relaxed">
                      <Label htmlFor="privacy" className="font-normal">
                        I agree to the Privacy Policy.
                      </Label>{' '}
                      <Dialog>
                        <DialogTrigger asChild>
                          <button
                            type="button"
                            className="text-accent underline underline-offset-4 hover:no-underline"
                          >
                            Read the summary
                          </button>
                        </DialogTrigger>
                        <DialogContent className="max-w-lg">
                          <DialogHeader>
                            <DialogTitle className="font-serif text-2xl">Privacy Policy</DialogTitle>
                            <DialogDescription>
                              What we store, what we never ask for, and what we cannot read.
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
                            <p>
                              We store your email address, your username, and the metadata needed to
                              route messages: who sent what, to which conversation, and when.
                            </p>
                            <p>
                              We never ask for your phone number, never upload your address book,
                              and never build advertising profiles from your activity.
                            </p>
                            <p>
                              Message bodies and media are encrypted on your device before they are
                              stored. We cannot read them, and we cannot hand over what we cannot
                              read.
                            </p>
                            <p>
                              You can export or delete your data from Settings at any time. Deleting
                              your account removes your profile and your messages.
                            </p>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </div>
                  {errors.privacy && (
                    <p className="mt-1.5 text-sm text-destructive">{errors.privacy}</p>
                  )}
                </div>
              </div>

              <Button type="submit" disabled={submitting} className="h-12 w-full text-base">
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Creating account&hellip;
                  </>
                ) : (
                  'Create account'
                )}
              </Button>
            </form>

            <div className="mt-8 border-t border-border pt-6">
              <p className="text-sm text-muted-foreground">
                Already have an account?{' '}
                <Link
                  to="/login"
                  className="font-medium text-foreground underline underline-offset-4 hover:text-accent"
                >
                  Sign in
                </Link>
              </p>
              <p className="mt-3 text-sm text-muted-foreground">
                <Link to="/" className="underline-offset-4 hover:text-foreground hover:underline">
                  Back to home
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
