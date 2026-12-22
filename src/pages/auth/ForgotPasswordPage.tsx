import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Copy, Eye, EyeOff, KeyRound, Loader2, Lock, Moon, Sun } from 'lucide-react';
import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { Label } from '@/components/ui/label';
import { useTheme } from '@/contexts/ThemeContext';
import { supabase } from '@/db/supabase';
import { toast } from 'sonner';
import { Logo } from '@/components/common/Logo';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

interface DeliveryResponse {
  delivery?: 'email' | 'development';
  dev_code?: string | null;
  warning?: string | null;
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

export default function ForgotPasswordPage() {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const value = email.trim().toLowerCase();
    if (!EMAIL_RE.test(value)) {
      setError('Enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(value, {
        redirectTo: `${window.location.origin}/auth/confirm`,
      });

      if (resetError) {
        const message = 'We could not send the recovery code. Please try again.';
        setError(message);
        toast.error(message);
        return;
      }

      setEmail(value);
      setWarning(null);
      setStep('reset');
      toast.success('Recovery code sent. Check your inbox.');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'We could not start the recovery. Please try again.';
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (code.length !== 6) {
      setError('Enter the six-digit code from your email.');
      return;
    }
    if (!PASSWORD_RE.test(password)) {
      setError('Use at least 8 characters with upper and lower case letters and a number.');
      return;
    }
    if (confirm !== password) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token: code,
        type: 'recovery',
      });

      if (verifyError) {
        const message = 'That code is invalid or has expired. Request a new one and try again.';
        setError(message);
        toast.error(message);
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({ password });

      if (updateError) {
        const message = 'We could not update your password. Please try again.';
        setError(message);
        toast.error(message);
        return;
      }

      toast.success('Password updated. Sign in with your new password.');
      navigate('/login', { replace: true });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'We could not reset your password. Please try again.';
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangeEmail = () => {
    setStep('request');
    setCode('');
    setPassword('');
    setConfirm('');
    setWarning(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 md:h-20 md:px-8">
          <Link to="/" aria-label="Mesta home">
            <Logo size="md" showTagline name="Mesta Chat" />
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
      </header>

      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center px-5 py-12 md:min-h-[calc(100vh-5rem)] md:py-16">
        <div className="ed-reveal w-full">
          <div className="grid h-14 w-14 place-items-center rounded-full border border-border text-accent">
            <KeyRound className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="ed-meta mt-6">
            {step === 'request' ? 'Password recovery' : 'Step 2 of 2'}
          </p>
          <h1 className="mt-3 font-serif text-3xl leading-tight md:text-4xl">
            {step === 'request' ? 'Reset your password' : 'Choose a new password'}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            {step === 'request'
              ? 'Enter the email address on your account and we will send a six-digit recovery code.'
              : `Enter the code sent to ${email} and choose a new password.`}
          </p>

          {step === 'request' ? (
            <form onSubmit={handleRequest} noValidate className="mt-8 space-y-4">
              {error && (
                <div
                  role="alert"
                  className="border-l-2 border-destructive bg-muted px-4 py-3 text-sm text-destructive"
                >
                  {error}
                </div>
              )}
              <div>
                <Label htmlFor="recovery-email">Email address</Label>
                <Input
                  id="recovery-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="mt-2 h-12 text-base md:text-base"
                  required
                />
              </div>
              <Button type="submit" disabled={submitting} className="h-12 w-full text-base">
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Sending code&hellip;
                  </>
                ) : (
                  'Send recovery code'
                )}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleReset} noValidate className="mt-8 space-y-5">

              {warning && (
                <p className="text-xs leading-relaxed text-muted-foreground">{warning}</p>
              )}

              <div>
                <Label htmlFor="recovery-code">Recovery code</Label>
                <div className="mt-2">
                  <InputOTP
                    id="recovery-code"
                    maxLength={6}
                    value={code}
                    onChange={setCode}
                    pattern={REGEXP_ONLY_DIGITS}
                    containerClassName="justify-between md:justify-start"
                    aria-label="Six-digit recovery code"
                  >
                    <InputOTPGroup className="gap-2">
                      {[0, 1, 2, 3, 4, 5].map((index) => (
                        <InputOTPSlot
                          key={index}
                          index={index}
                          className="h-12 w-9 rounded-md border text-lg font-medium md:h-14 md:w-12"
                        />
                      ))}
                    </InputOTPGroup>
                  </InputOTP>
                </div>
              </div>

              <div>
                <Label htmlFor="new-password">New password</Label>
                <div className="relative mt-2">
                  <Input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    name="new-password"
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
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
                <p className="mt-1.5 text-xs text-muted-foreground">
                  At least 8 characters, with upper and lower case letters and a number.
                </p>
              </div>

              <div>
                <Label htmlFor="confirm-password">Confirm new password</Label>
                <Input
                  id="confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  name="confirm-password"
                  autoComplete="new-password"
                  placeholder="Repeat your new password"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  className="mt-2 h-12 text-base md:text-base"
                  required
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="border-l-2 border-destructive bg-muted px-4 py-3 text-sm text-destructive"
                >
                  {error}
                </div>
              )}

              <Button
                type="submit"
                disabled={submitting || code.length !== 6}
                className="h-12 w-full text-base"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Updating password&hellip;
                  </>
                ) : (
                  'Update password'
                )}
              </Button>

              <Button
                type="button"
                variant="ghost"
                onClick={handleChangeEmail}
                className="h-11 w-full"
              >
                Use a different email address
              </Button>
            </form>
          )}

          <div className="mt-8 border-t border-border pt-6">
            <p className="text-sm text-muted-foreground">
              <Link
                to="/login"
                className="font-medium text-foreground underline underline-offset-4 hover:text-accent"
              >
                Back to sign in
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
