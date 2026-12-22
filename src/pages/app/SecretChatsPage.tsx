import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, EyeOff, Lock, Plus, Settings2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { deviceAuthSupported, enrollDeviceAuth, verifyDeviceAuth } from '@/lib/deviceAuth';
import { setSecureMode } from '@/lib/mestaSecure';
import {
  addToSecretChats,
  clearAuthFailures,
  fetchAuthStatus,
  formatLockRemaining,
  lockRemaining,
  recordAuthFailure,
  clearFailures,
  delayFor,
  fetchSecretConversationIds,
  fetchSecretSettings,
  readFailures,
  recordFailure,
  removeFromSecretChats,
  saveSecretSettings,
  setSecretPin,
  verifySecretPin,
} from '@/lib/secretChats';
import { fetchConversationSummaries } from '@/services/api';
import { avatarUrl } from '@/services/storage';
import type { ConversationSummary } from '@/types/types';

type Stage = 'loading' | 'setup' | 'unlock' | 'open';

export default function SecretChatsPage() {
  // The whole Secret Chats section is capture-protected while it is on screen.
  useEffect(() => {
    setSecureMode(true);
    return () => setSecureMode(false);
  }, []);

  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [stage, setStage] = useState<Stage>('loading');
  const [hasPin, setHasPin] = useState(false);
  const [bioSupported, setBioSupported] = useState(false);
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [secretIds, setSecretIds] = useState<string[]>([]);
  const [all, setAll] = useState<ConversationSummary[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tapCount, setTapCount] = useState(3);
  const [lockedUntil, setLockedUntil] = useState<string | null>(null);
  const [lockLeft, setLockLeft] = useState(0);
  const [idleLeft, setIdleLeft] = useState(120);
  const [authStep, setAuthStep] = useState(1);

  const load = useCallback(async () => {
    if (!user) return;
    const settings = await fetchSecretSettings(user.id);
    setHasPin(Boolean(settings.pin_verifier));
    setTapCount(settings.tap_count);
    setStage(settings.pin_verifier ? 'unlock' : 'setup');
    void deviceAuthSupported().then(setBioSupported);
    const status = await fetchAuthStatus();
    setLockedUntil(status.locked_until);
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  // The vault closes itself after two minutes without interaction. The last ten
  // seconds are shown as a countdown banner so the close is never a surprise.
  useEffect(() => {
    if (stage !== 'open') return;
    let remaining = 120;
    setIdleLeft(120);
    const leave = () => {
      setStage('unlock');
      setSecretIds([]);
      setAll([]);
      setAuthStep(1);
      navigate('/app', { replace: true });
    };
    const tick = () => {
      remaining -= 1;
      setIdleLeft(remaining);
      if (remaining <= 0) leave();
    };
    let interval = window.setInterval(tick, 1000);
    const arm = () => {
      remaining = 120;
      setIdleLeft(120);
      window.clearInterval(interval);
      interval = window.setInterval(tick, 1000);
    };
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
    for (const event of events) window.addEventListener(event, arm, { passive: true });
    return () => {
      window.clearInterval(interval);
      for (const event of events) window.removeEventListener(event, arm);
    };
  }, [stage, navigate]);

  const openVault = useCallback(async () => {
    if (!user) return;
    const ids = await fetchSecretConversationIds(user.id);
    setSecretIds(ids);
    const convs = await fetchConversationSummaries();
    setAll(convs);
    setStage('open');
  }, [user]);

  const submitPin = async () => {
    if (!user) return;
    const failures = readFailures(user.id);
    const wait = delayFor(failures);
    if (wait > 0) {
      setError(`Too many attempts. Wait ${Math.ceil(wait / 1000)}s.`);
      return;
    }
    setBusy(true);
    const ok = await verifySecretPin(user.id, pin);
    if (!ok) {
      const status = await recordAuthFailure();
      setBusy(false);
      setPin('');
      if (status.locked_until && lockRemaining(status.locked_until) > 0) {
        setLockedUntil(status.locked_until);
        setError(null);
        return;
      }
      setError(`Incorrect PIN. ${status.failed_attempts} of 3 attempts used.`);
      return;
    }
    // Second verification: the vault requires the PIN twice.
    if (authStep === 1) {
      setBusy(false);
      setAuthStep(2);
      setPin('');
      setError(null);
      return;
    }
    await clearAuthFailures();
    clearFailures(user.id);
    setBusy(false);
    setPin('');
    setError(null);
    setAuthStep(1);
    await openVault();
  };

  const createPin = async () => {
    if (!user) return;
    if (pin.length < 6) {
      setError('Use at least 6 digits.');
      return;
    }
    if (pin !== pinConfirm) {
      setError('The two PINs do not match.');
      return;
    }
    setBusy(true);
    await setSecretPin(user.id, pin);
    setBusy(false);
    setHasPin(true);
    setPin('');
    setPinConfirm('');
    setError(null);
    toast.success('Secret PIN set.');
    await openVault();
  };

  const enrollDevice = async () => {
    if (!user) return;
    setBusy(true);
    const enrolled = await enrollDeviceAuth(user.id, profile?.username ?? '');
    if (!enrolled.ok) {
      setBusy(false);
      setError(enrolled.error ?? 'Device authentication is not available.');
      return;
    }
    const ok = await verifyDeviceAuth(user.id);
    setBusy(false);
    if (!ok) {
      setError('Device authentication failed.');
      return;
    }
    await saveSecretSettings(user.id, { biometric_enabled: true });
    await openVault();
  };

  const unlockWithDevice = async () => {
    if (!user) return;
    setBusy(true);
    const ok = await verifyDeviceAuth(user.id);
    if (!ok) {
      const status = await recordAuthFailure();
      setBusy(false);
      if (status.locked_until && lockRemaining(status.locked_until) > 0) {
        setLockedUntil(status.locked_until);
        return;
      }
      setError('Device authentication failed. Use your PIN.');
      return;
    }
    if (authStep === 1) {
      setBusy(false);
      setAuthStep(2);
      setError(null);
      return;
    }
    await clearAuthFailures();
    setBusy(false);
    setError(null);
    setAuthStep(1);
    await openVault();
  };

  const secretConvs = all.filter((c) => secretIds.includes(c.id));
  const eligible = all.filter((c) => !secretIds.includes(c.id));

  if (stage === 'loading') {
    return <div className="p-6 text-sm text-muted-foreground">Loading…</div>;
  }

  if (lockLeft > 0) {
    return (
      <div className="mx-auto w-full max-w-md p-4 md:p-6">
        <Card>
          <CardContent className="space-y-3 p-5 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <Lock className="h-6 w-6" />
            </span>
            <h1 className="text-balance font-serif text-xl font-bold">Secret Chats are locked</h1>
            <p className="text-pretty text-sm text-muted-foreground">
              Three failed attempts. Access is blocked for five hours, on every device.
            </p>
            <p className="font-mono text-lg font-semibold tabular-nums">
              {formatLockRemaining(lockLeft)}
            </p>
            <Button variant="ghost" className="w-full" onClick={() => navigate('/app')}>
              Back to chats
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (stage === 'setup' || stage === 'unlock') {
    return (
      <div className="mx-auto w-full max-w-md p-4 md:p-6">
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Lock className="h-6 w-6" />
          </span>
          <h1 className="text-balance font-serif text-xl font-bold">
            {stage === 'setup'
              ? 'Set up Secret Chats'
              : authStep === 2
                ? 'Verify again'
                : 'Secret Chats'}
          </h1>
          <p className="text-pretty text-sm text-muted-foreground">
            {stage === 'setup'
              ? 'Choose how to unlock your vault. This is separate from your account password.'
              : authStep === 2
                ? 'Enter your PIN a second time to confirm.'
                : 'Authenticate to open your vault.'}
          </p>
        </div>

        <Card>
          <CardContent className="space-y-3 p-4">
            <div className="space-y-1.5">
              <Label htmlFor="secret-pin">{stage === 'setup' ? 'Secret PIN' : 'PIN'}</Label>
              <Input
                id="secret-pin"
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, '').slice(0, 12));
                  setError(null);
                }}
                placeholder="••••••"
                className="px-3"
              />
            </div>
            {stage === 'setup' && (
              <div className="space-y-1.5">
                <Label htmlFor="secret-pin2">Confirm PIN</Label>
                <Input
                  id="secret-pin2"
                  type="password"
                  inputMode="numeric"
                  value={pinConfirm}
                  onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  className="px-3"
                />
              </div>
            )}

            {error && <p className="text-sm text-destructive">{error}</p>}

            <Button
              className="w-full"
              disabled={busy || pin.length < 6}
              onClick={() => void (stage === 'setup' ? createPin() : submitPin())}
            >
              {stage === 'setup' ? 'Create PIN' : 'Unlock'}
            </Button>

            {bioSupported && (
              <Button variant="outline" className="w-full" disabled={busy} onClick={() => void (stage === 'setup' ? enrollDevice() : unlockWithDevice())}>
                <ShieldCheck className="mr-2 h-4 w-4" />
                Use device authentication
              </Button>
            )}

            <Button variant="ghost" className="w-full" onClick={() => navigate('/app')}>
              Back to chats
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl p-4 md:p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-balance font-serif text-xl font-bold">
            <EyeOff className="h-5 w-5 text-primary" />
            Secret Chats
          </h1>
          <p className="text-pretty text-xs text-muted-foreground">
            Hidden from chats, search and notifications.
          </p>
        </div>
        <div className="flex shrink-0 gap-1">
          <Button size="icon" variant="ghost" aria-label="Back to chats" onClick={() => navigate('/app')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="ghost" aria-label="Secret Chats settings" onClick={() => setSettingsOpen(true)}>
            <Settings2 className="h-4 w-4" />
          </Button>
          <Button size="icon" aria-label="Add Here" onClick={() => { setPicked([]); setAddOpen(true); }}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {idleLeft <= 10 && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <Lock className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1 text-pretty">
            Secret Chats close in {idleLeft}s and return to your chats.
          </span>
        </div>
      )}

      <div className="mt-4 overflow-hidden rounded-lg border border-border bg-card">
        {secretConvs.length === 0 && (
          <p className="p-4 text-pretty text-sm text-muted-foreground">
            Nothing here yet. Tap + to move a conversation into your vault.
          </p>
        )}
        {secretConvs.map((c) => {
          const name = c.title || c.peer_display_name || 'Conversation';
          return (
            <div key={c.id} className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0">
              <Avatar className="h-10 w-10 shrink-0 border border-border">
                <AvatarImage src={avatarUrl(c.peer_avatar_url ?? c.avatar_url, 96) ?? undefined} alt="" />
                <AvatarFallback className="bg-secondary text-xs text-secondary-foreground">
                  {name.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <button
                type="button"
                className="min-w-0 flex-1 text-left"
                onClick={() => navigate(`/app/chats/${c.id}`)}
              >
                <span className="block truncate text-sm font-medium">{name}</span>
              </button>
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  if (!user) return;
                  await removeFromSecretChats(user.id, c.id);
                  setSecretIds((prev) => prev.filter((id) => id !== c.id));
                  toast.success('Moved back to normal chats.');
                }}
              >
                Move out
              </Button>
            </div>
          );
        })}
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Here</DialogTitle>
            <DialogDescription>
              Move existing conversations into your vault. History and keys are preserved.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            {eligible.length === 0 && (
              <p className="text-sm text-muted-foreground">No other conversations available.</p>
            )}
            {eligible.map((c) => {
              const name = c.title || c.peer_display_name || 'Conversation';
              const checked = picked.includes(c.id);
              return (
                <label
                  key={c.id}
                  className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md px-2 hover:bg-muted/60"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setPicked((prev) =>
                        checked ? prev.filter((id) => id !== c.id) : [...prev, c.id],
                      )
                    }
                    className="h-4 w-4"
                  />
                  <span className="min-w-0 flex-1 truncate text-sm">{name}</span>
                </label>
              );
            })}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={picked.length === 0}
              onClick={async () => {
                if (!user) return;
                await addToSecretChats(user.id, picked);
                setSecretIds((prev) => [...prev, ...picked]);
                setAddOpen(false);
                toast.success(`${picked.length} conversation${picked.length === 1 ? '' : 's'} moved.`);
              }}
            >
              Move to vault
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm">
          <DialogHeader>
            <DialogTitle>Secret Chats settings</DialogTitle>
            <DialogDescription>Logo tap activation count.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="tap-count">Taps to open (1–20)</Label>
              <Input
                id="tap-count"
                type="number"
                min={1}
                max={20}
                value={tapCount}
                onChange={(e) => setTapCount(Number(e.target.value))}
                className="px-3"
              />
            </div>
            <Button
              className="w-full"
              onClick={async () => {
                if (!user) return;
                const clamped = Math.min(20, Math.max(1, Math.round(tapCount)));
                await saveSecretSettings(user.id, { tap_count: clamped });
                setTapCount(clamped);
                toast.success(`Logo now needs ${clamped} taps.`);
                setSettingsOpen(false);
              }}
            >
              Save
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
