import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Fingerprint, Lock, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/db/supabase';
import {
  clearFailures,
  readLock,
  readLockout,
  recordFailure,
  recordServerLockout,
  setPin as savePin,
  verifyPin,
  writeLock,
} from '@/lib/appLock';
import {
  broadcastLock,
  clearSessionUnlock,
  isSessionUnlocked,
  markSessionUnlocked,
  subscribeToRemoteLock,
} from '@/lib/appLockSession';
import {
  deviceAuthSupported,
  hasDeviceAuth,
  isBiometricPromptOpen,
  nativeBiometricAvailable,
  verifyDeviceAuth,
} from '@/lib/deviceAuth';

/**
 * Wraps the whole route tree. While locked it renders the lock screen and
 * nothing else, so no private component is ever mounted — there is no cached
 * DOM to reveal behind the overlay.
 */
export function AppLockGate({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [unlockedFor, setUnlockedFor] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const [bioReady, setBioReady] = useState(false);
  const [blockedUntil, setBlockedUntil] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [setupPin, setSetupPin] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [setupError, setSetupError] = useState<string | null>(null);
  const hiddenAtRef = useRef<number | null>(null);

  const settings = user ? readLock(user.id) : null;
  const unlocked = Boolean(
    user && (unlockedFor === user.id || isSessionUnlocked(user.id)),
  );
  const locked = Boolean(user && settings?.enabled && settings.pinHash && !unlocked);
  // A device with no local PIN, on an account that has App Lock configured
  // elsewhere, must set one up before any private content is shown.
  const needsSetup = Boolean(
    user && !settings?.enabled && profile?.app_lock_enabled === true && !unlocked,
  );

  const lockNow = useCallback(() => {
    if (!user) return;
    const current = readLock(user.id);
    if (!current.enabled || !current.pinHash) return;
    clearSessionUnlock();
    setUnlockedFor(null);
    setPin('');
    setError(null);
    broadcastLock(user.id);
    window.dispatchEvent(new CustomEvent('mesta:lock-now'));
  }, [user]);

  const unlock = useCallback(() => {
    if (!user) return;
    clearFailures(user.id);
    markSessionUnlocked(user.id);
    setUnlockedFor(user.id);
    setPin('');
    setError(null);
  }, [user]);

  // Lockout state is read once per user so a blocked account cannot reach the
  // PIN form at all.
  useEffect(() => {
    if (!user) {
      setBlockedUntil(null);
      return;
    }
    const lockout = readLockout(user.id);
    setBlockedUntil(lockout.blocked ? lockout.until : null);
  }, [user]);

  useEffect(() => {
    if (!user || !locked) return;
    if (!hasDeviceAuth(user.id)) {
      setBioReady(false);
      return;
    }
    void deviceAuthSupported().then(setBioReady);
  }, [locked, user]);

  // In the Android app the fingerprint prompt opens by itself, once per lock.
  // Cancelling it leaves the PIN field and the button below.
  useEffect(() => {
    if (!user || !locked || !bioReady || blockedUntil || !nativeBiometricAvailable()) return;
    let asked = false;
    const ask = () => {
      if (asked || document.visibilityState !== 'visible') return;
      asked = true;
      void verifyDeviceAuth(user.id).then((ok) => {
        if (ok) unlock();
      });
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => document.removeEventListener('visibilitychange', ask);
  }, [user, locked, bioReady, blockedUntil, unlock]);

  // Lifecycle: visibility, pagehide/pageshow (including bfcache restores) and
  // the Page Lifecycle freeze event.
  useEffect(() => {
    if (!user) return;

    const onVisibility = () => {
      if (isBiometricPromptOpen()) return;
      const current = readLock(user.id);
      if (!current.enabled || !current.pinHash) return;
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
        // "Immediately" locks while the app is still in the background, so the
        // content is already hidden when the user comes back.
        if (current.timeout === 0) lockNow();
        return;
      }
      const away = hiddenAtRef.current ? Date.now() - hiddenAtRef.current : 0;
      hiddenAtRef.current = null;
      if (away >= current.timeout) lockNow();
    };

    const onPageHide = () => {
      const current = readLock(user.id);
      if (!current.enabled || !current.pinHash) return;
      hiddenAtRef.current = Date.now();
      if (current.timeout === 0) lockNow();
    };

    // A bfcache restore brings the previous JS heap back, including an unlocked
    // flag. Force a lock so the restored page cannot skip authentication.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) lockNow();
    };

    const onFreeze = () => lockNow();

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('freeze', onFreeze);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('freeze', onFreeze);
    };
  }, [user, lockNow]);

  // Another tab locking must lock this one too.
  useEffect(() => {
    if (!user) return;
    return subscribeToRemoteLock((lockedUser) => {
      if (lockedUser !== user.id) return;
      clearSessionUnlock();
      setUnlockedFor(null);
      setPin('');
      setError(null);
    });
  }, [user]);

  useEffect(() => {
    const onForceLock = () => lockNow();
    window.addEventListener('mesta:lock-now', onForceLock);
    return () => window.removeEventListener('mesta:lock-now', onForceLock);
  }, [lockNow]);

  useEffect(() => {
    if (!blockedUntil) return;
    const tick = () => {
      const left = Math.max(0, blockedUntil - Date.now());
      setRemaining(left);
      if (left === 0) setBlockedUntil(null);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [blockedUntil]);

  if (!user) return <>{children}</>;
  if (!locked && !needsSetup) return <>{children}</>;

  if (blockedUntil) {
    const hours = Math.floor(remaining / 3_600_000);
    const minutes = Math.floor((remaining % 3_600_000) / 60_000);
    const seconds = Math.floor((remaining % 60_000) / 1000);
    return (
      <div data-app-lock className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-background px-6">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
          <ShieldAlert className="h-7 w-7 text-destructive" />
        </div>
        <div className="text-center">
          <p className="font-serif text-xl font-bold">Access temporarily blocked</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground text-pretty">
            Too many incorrect PIN attempts. For your security, MestaChat is locked for 5 hours.
          </p>
        </div>
        <p className="font-mono text-2xl font-semibold tabular-nums">
          {String(hours).padStart(2, '0')}:{String(minutes).padStart(2, '0')}:
          {String(seconds).padStart(2, '0')}
        </p>
      </div>
    );
  }

  if (needsSetup) {
    const submitSetup = async () => {
      if (setupPin.length < 4) {
        setSetupError('Use at least 4 digits.');
        return;
      }
      if (setupPin !== setupConfirm) {
        setSetupError('The two PINs do not match.');
        return;
      }
      setBusy(true);
      try {
        await savePin(user.id, setupPin);
        writeLock(user.id, { enabled: true });
        await supabase.from('profiles').update({ app_lock_enabled: true }).eq('id', user.id);
        markSessionUnlocked(user.id);
        setUnlockedFor(user.id);
        setSetupPin('');
        setSetupConfirm('');
        setSetupError(null);
      } catch {
        setSetupError('Could not save the PIN. Try again.');
      } finally {
        setBusy(false);
      }
    };

    return (
      <div data-app-lock className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-background px-6">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
          <Lock className="h-7 w-7 text-primary" />
        </div>
        <div className="text-center">
          <p className="font-serif text-xl font-bold">Set up App Lock on this device</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground text-pretty">
            App Lock is on for your account. Choose a PIN for this device before continuing.
          </p>
        </div>
        <Input
          type="password"
          inputMode="numeric"
          autoComplete="new-password"
          value={setupPin}
          onChange={(event) => {
            setSetupPin(event.target.value.replace(/\D/g, '').slice(0, 8));
            setSetupError(null);
          }}
          placeholder="New PIN"
          className="h-12 w-56 px-3 text-center text-lg tracking-[0.3em]"
        />
        <Input
          type="password"
          inputMode="numeric"
          autoComplete="new-password"
          value={setupConfirm}
          onChange={(event) => {
            setSetupConfirm(event.target.value.replace(/\D/g, '').slice(0, 8));
            setSetupError(null);
          }}
          placeholder="Confirm PIN"
          className="h-12 w-56 px-3 text-center text-lg tracking-[0.3em]"
        />
        {setupError && <p className="text-sm text-destructive">{setupError}</p>}
        <Button
          className="h-11 w-56"
          onClick={() => void submitSetup()}
          disabled={busy || setupPin.length < 4}
        >
          Save PIN
        </Button>
      </div>
    );
  }

  const submit = async () => {
    if (pin.length < 4 || busy) return;
    setBusy(true);
    const ok = await verifyPin(user.id, pin);
    setBusy(false);
    if (ok) {
      unlock();
      return;
    }
    const state = recordFailure(user.id);
    setPin('');
    setShake(true);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(180);
    window.setTimeout(() => setShake(false), 450);
    if (state.blocked) {
      void recordServerLockout(user.id);
      setBlockedUntil(state.until);
      setError(null);
    } else {
      const left = 3 - state.failures;
      setError(`Incorrect PIN. ${left} attempt${left === 1 ? '' : 's'} left.`);
    }
  };

  return (
    <div data-app-lock className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-background px-6">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
        <Lock className="h-7 w-7 text-primary" />
      </div>
      <div className="text-center">
        <p className="font-serif text-xl font-bold">MestaChat is locked</p>
        <p className="mt-1 text-sm text-muted-foreground">Enter your PIN to continue</p>
      </div>
      <div className={shake ? 'animate-shake' : undefined}>
        <Input
          type="password"
          inputMode="numeric"
          autoComplete="off"
          value={pin}
          onChange={(event) => {
            setPin(event.target.value.replace(/\D/g, '').slice(0, 8));
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void submit();
          }}
          placeholder="••••"
          className="h-12 w-48 px-3 text-center text-lg tracking-[0.4em]"
          autoFocus
        />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button className="h-11 w-48" onClick={() => void submit()} disabled={pin.length < 4 || busy}>
        Unlock
      </Button>
      {bioReady && (
        <Button
          variant="outline"
          className="h-11 w-48"
          onClick={() => {
            void verifyDeviceAuth(user.id).then((ok) => {
              if (ok) unlock();
              else setError('Device unlock failed. Use your PIN.');
            });
          }}
        >
          <Fingerprint className="mr-2 h-4 w-4" />
          Use fingerprint or face
        </Button>
      )}
    </div>
  );
}
