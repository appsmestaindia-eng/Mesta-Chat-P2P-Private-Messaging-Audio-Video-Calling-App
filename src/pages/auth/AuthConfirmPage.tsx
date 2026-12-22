import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Logo } from '@/components/common/Logo';
import { supabase } from '@/db/supabase';

type OtpType = 'signup' | 'recovery' | 'email_change' | 'magiclink' | 'invite' | 'email';

const ALLOWED: OtpType[] = ['signup', 'recovery', 'email_change', 'magiclink', 'invite', 'email'];

type Phase = 'verifying' | 'password' | 'done' | 'error';

export default function AuthConfirmPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const started = useRef(false);

  const [phase, setPhase] = useState<Phase>('verifying');
  const [message, setMessage] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);

  const tokenHash = params.get('token_hash') ?? '';
  const rawType = (params.get('type') ?? 'signup') as OtpType;
  const type: OtpType = ALLOWED.includes(rawType) ? rawType : 'signup';

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    if (!tokenHash) {
      setPhase('error');
      setMessage('This link is incomplete. Request a new email and try again.');
      return;
    }

    void (async () => {
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      if (error) {
        setPhase('error');
        setMessage('This link has expired or has already been used. Request a new email and try again.');
        return;
      }
      if (type === 'recovery') {
        setPhase('password');
        return;
      }
      setPhase('done');
      setTimeout(() => navigate('/app', { replace: true }), 1200);
    })();
  }, [tokenHash, type, navigate]);

  const savePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < 8) {
      toast.error('Use at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      toast.error('The two passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw new Error(error.message);
      toast.success('Your password has been updated.');
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'We could not update your password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo size="md" />
        </div>
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          {phase === 'verifying' && (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Checking your link…</p>
            </div>
          )}

          {phase === 'done' && (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <Check className="h-6 w-6 text-primary" />
              <h1 className="text-lg font-semibold text-balance">You are all set</h1>
              <p className="text-sm text-muted-foreground text-pretty">
                Taking you to Mesta Chat…
              </p>
            </div>
          )}

          {phase === 'error' && (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <AlertTriangle className="h-6 w-6 text-destructive" />
              <h1 className="text-lg font-semibold text-balance">This link did not work</h1>
              <p className="text-sm text-muted-foreground text-pretty">{message}</p>
              <Button asChild variant="outline" className="mt-2">
                <Link to="/login">Back to sign in</Link>
              </Button>
            </div>
          )}

          {phase === 'password' && (
            <form onSubmit={savePassword} className="space-y-4">
              <div className="space-y-1">
                <h1 className="text-lg font-semibold text-balance">Choose a new password</h1>
                <p className="text-sm text-muted-foreground text-pretty">
                  Use at least 8 characters.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-password">New password</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="px-2"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirm password</Label>
                <Input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  className="px-2"
                />
              </div>
              <Button type="submit" className="w-full" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save password
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
