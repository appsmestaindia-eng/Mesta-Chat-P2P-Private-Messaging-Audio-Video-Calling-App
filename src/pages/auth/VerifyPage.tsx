import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Check, Copy, Loader2, Lock, MailCheck, Moon, Sun } from 'lucide-react';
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

interface VerifyLocationState {
  email?: string;
  devCode?: string | null;
  warning?: string | null;
}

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

function DevCodeNotice({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    if (!navigator.clipboard) {
      toast.error('Copying is not available in this browser. Select the code manually.');
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success('Code copied to the clipboard.');
    } catch {
      toast.error('Could not copy the code. Select it manually.');
    }
  };

  return (
    <div className="border border-dashed border-accent bg-muted p-4">
      <p className="ed-meta text-accent">Development delivery</p>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        No email provider is configured yet, so your code is shown here.
      </p>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="font-mono text-2xl font-bold tabular-nums tracking-[0.35em]">{code}</p>
        <Button
          type="button"
          variant="outline"
          onClick={handleCopy}
          className="h-10 shrink-0 px-3"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              Copy
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

export default function VerifyPage() {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state ?? null) as VerifyLocationState | null;

  const [email, setEmail] = useState(state?.email ?? '');
  const [emailDraft, setEmailDraft] = useState('');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(state?.devCode ?? null);
  const [warning, setWarning] = useState<string | null>(state?.warning ?? null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (!verified) return;
    const timer = setTimeout(() => navigate('/login', { replace: true }), 5000);
    return () => clearTimeout(timer);
  }, [verified, navigate]);

  const handleEmailSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = emailDraft.trim().toLowerCase();
    if (!EMAIL_RE.test(value)) {
      setError('Enter a valid email address.');
      return;
    }
    setError(null);
    setEmail(value);
  };

  const handleVerify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (code.length !== 6) {
      setError('Enter the six-digit code from your email.');
      return;
    }

    setSubmitting(true);
    try {
      const { error: invokeError } = await supabase.functions.invoke('auth-verify', {
        body: { action: 'verify', email, code },
      });

      if (invokeError) {
        const message =
          (await readFunctionError(invokeError)) ??
          'That code could not be verified. Request a new one and try again.';
        setError(message);
        toast.error(message);
        return;
      }

      // Clear any session created before verification so the next sign-in is clean.
      await supabase.auth.signOut();
      setVerified(true);
      toast.success('Email verified. Sign in to start messaging.');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Verification failed. Please try again.';
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    setResending(true);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('auth-verify', {
        body: { action: 'resend', email },
      });

      if (invokeError) {
        const message =
          (await readFunctionError(invokeError)) ??
          'We could not resend the code. Please try again in a moment.';
        setError(message);
        toast.error(message);
        return;
      }

      const payload = data as DeliveryResponse | null;
      setDevCode(payload?.dev_code ?? null);
      setWarning(payload?.warning ?? null);
      setCode('');
      toast.success('A new code has been sent.');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'We could not resend the code. Please try again.';
      setError(message);
      toast.error(message);
    } finally {
      setResending(false);
    }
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
          {verified ? (
            <div>
              <div className="grid h-14 w-14 place-items-center rounded-full border border-accent text-accent">
                <Check className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="ed-meta mt-6">Verified</p>
              <h1 className="mt-3 font-serif text-3xl leading-tight md:text-4xl">
                Your email is confirmed.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Sign in with {email} to open your conversations.
              </p>
              <Button
                onClick={() => navigate('/login', { replace: true })}
                className="mt-8 h-12 w-full text-base"
              >
                Continue to sign in
              </Button>
              <p className="mt-4 text-center text-xs text-muted-foreground">
                Taking you to the sign-in page automatically&hellip;
              </p>
            </div>
          ) : (
            <div>
              <div className="grid h-14 w-14 place-items-center rounded-full border border-border text-accent">
                <MailCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="ed-meta mt-6">Email verification</p>
              <h1 className="mt-3 font-serif text-3xl leading-tight md:text-4xl">
                {email ? 'Enter your six-digit code' : 'Confirm your email address'}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {email
                  ? `We sent a code to ${email}. It expires shortly, so enter it as soon as it arrives.`
                  : 'Enter the email address you registered with so we can match it to your account.'}
              </p>

              {!email ? (
                <form onSubmit={handleEmailSubmit} noValidate className="mt-8 space-y-4">
                  {error && (
                    <div
                      role="alert"
                      className="border-l-2 border-destructive bg-muted px-4 py-3 text-sm text-destructive"
                    >
                      {error}
                    </div>
                  )}
                  <div>
                    <Label htmlFor="verify-email">Email address</Label>
                    <Input
                      id="verify-email"
                      type="email"
                      name="email"
                      autoComplete="email"
                      inputMode="email"
                      placeholder="you@example.com"
                      value={emailDraft}
                      onChange={(event) => setEmailDraft(event.target.value)}
                      className="mt-2 h-12 text-base md:text-base"
                      required
                    />
                  </div>
                  <Button type="submit" className="h-12 w-full text-base">
                    Continue
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleVerify} noValidate className="mt-8 space-y-5">
                  {devCode && <DevCodeNotice code={devCode} />}

                  {warning && (
                    <p className="text-xs leading-relaxed text-muted-foreground">{warning}</p>
                  )}

                  <div>
                    <Label htmlFor="verification-code">Verification code</Label>
                    <div className="mt-2">
                      <InputOTP
                        id="verification-code"
                        maxLength={6}
                        value={code}
                        onChange={setCode}
                        pattern={REGEXP_ONLY_DIGITS}
                        containerClassName="justify-between md:justify-start"
                        aria-label="Six-digit verification code"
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
                        Verifying&hellip;
                      </>
                    ) : (
                      'Verify email'
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    onClick={handleResend}
                    disabled={resending}
                    className="h-11 w-full"
                  >
                    {resending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Sending a new code&hellip;
                      </>
                    ) : (
                      'Resend code'
                    )}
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
          )}
        </div>
      </main>
    </div>
  );
}
