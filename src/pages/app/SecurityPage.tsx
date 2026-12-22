import { useEffect, useState } from 'react';
import { KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/db/supabase';
import { backupIdentity, hasKeyBackup, restoreIdentity } from '@/lib/e2ee';
import { toast } from 'sonner';
import { isTrustedDevice, trustDevice, untrustDevice } from '@/lib/trustedDevice';
import { LOCK_OPTIONS, readLock, setPin, writeLock } from '@/lib/appLock';
import { deviceAuthSupported, enrollDeviceAuth, hasDeviceAuth, removeDeviceAuth } from '@/lib/deviceAuth';
import {
  fetchMessagingPrivacy,
  saveMessagingPrivacy,
  type MessagingPrivacy,
} from '@/services/messagingPrivacy';

export default function SecurityPage() {
  const { user, profile } = useAuth();
  const [backedUp, setBackedUp] = useState<boolean | null>(null);
  const [phrase, setPhrase] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [lockEnabled, setLockEnabled] = useState(false);
  const [lockTimeout, setLockTimeout] = useState(60000);
  const [pinDraft, setPinDraft] = useState('');
  const [bioEnrolled, setBioEnrolled] = useState(false);
  const [bioSupported, setBioSupported] = useState(false);
  const [trusted, setTrusted] = useState(false);
  const [messaging, setMessaging] = useState<MessagingPrivacy>({
    typing_indicators: true,
    recording_indicators: true,
    read_receipts: true,
  });

  useEffect(() => {
    if (!user) return;
    const settings = readLock(user.id);
    setLockEnabled(settings.enabled);
    setLockTimeout(settings.timeout);
    setBioEnrolled(hasDeviceAuth(user.id));
    void deviceAuthSupported().then(setBioSupported);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void hasKeyBackup(user.id).then(setBackedUp);
    setTrusted(isTrustedDevice(user.id));
    void fetchMessagingPrivacy(user.id).then(setMessaging);
  }, [user]);

  const toggleTrusted = (next: boolean) => {
    if (!user) return;
    if (!next) {
      untrustDevice(user.id);
      setTrusted(false);
      toast.success('This device will ask for your phrase again.');
      return;
    }
    if (phrase.length < 8) {
      toast.error('Enter your recovery phrase above, then turn this on.');
      return;
    }
    trustDevice(user.id, phrase);
    setTrusted(true);
    toast.success('This device will unlock your chats automatically.');
  };

  const sendReset = async () => {
    if (!profile?.email) return;
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(profile.email, {
      redirectTo: `${window.location.origin}/login`,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setResetSent(true);
    toast.success('Password reset link sent. Your encryption keys are untouched.');
  };

  const saveBackup = async () => {
    if (!user) return;
    if (phrase.length < 8) {
      toast.error('Use at least 8 characters.');
      return;
    }
    if (phrase !== confirm) {
      toast.error('The two phrases do not match.');
      return;
    }
    setBusy(true);
    try {
      await backupIdentity(user.id, phrase);
      if (trusted) trustDevice(user.id, phrase);
      setBackedUp(true);
      setPhrase('');
      setConfirm('');
      toast.success('Encryption key assigned. Reloading your chats…');
      window.setTimeout(() => window.location.assign('/app'), 700);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the backup.');
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    if (!user) return;
    setBusy(true);
    try {
      const ok = await restoreIdentity(user.id, phrase);
      if (!ok) {
        toast.error('That phrase did not unlock your keys.');
        return;
      }
      if (trusted) trustDevice(user.id, phrase);
      setPhrase('');
      toast.success('Encryption key restored. Reloading your chats…');
      window.setTimeout(() => window.location.assign('/app'), 700);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 p-4 md:p-6">
      <div>
        <h1 className="text-xl font-semibold text-balance md:text-2xl">Security</h1>
        <p className="mt-1 text-sm text-muted-foreground text-pretty">
          Password recovery and encryption key recovery are separate. Resetting your password never
          replaces your encryption keys.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Lock className="h-4 w-4 text-primary" />
            Password recovery
          </CardTitle>
          <CardDescription className="text-pretty">
            We email a reset link to {profile?.email ?? 'your address'}. Your message history stays
            readable because your encryption keys are not changed.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="recovery-email">Account email</Label>
            <Input id="recovery-email" value={profile?.email ?? ''} readOnly />
          </div>
          <Button onClick={sendReset} disabled={busy || !profile?.email}>
            <Mail className="mr-2 h-4 w-4" />
            {resetSent ? 'Send again' : 'Send reset link'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <KeyRound className="h-4 w-4 text-primary" />
            Encryption key recovery
            {backedUp === true && (
              <Badge variant="secondary" className="ml-auto">
                <ShieldCheck className="mr-1 h-3 w-3" />
                Protected
              </Badge>
            )}
          </CardTitle>
          <CardDescription className="text-pretty">
            Your chats are end-to-end encrypted. A recovery phrase lets you unlock them on a new
            browser. Only you know it — it is never sent to our servers.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="recovery-phrase">Recovery phrase</Label>
            <Input
              id="recovery-phrase"
              type="password"
              autoComplete="off"
              value={phrase}
              onChange={(event) => setPhrase(event.target.value)}
              placeholder="At least 8 characters"
            />
          </div>
          {backedUp !== true && (
            <div className="space-y-1.5">
              <Label htmlFor="recovery-confirm">Confirm phrase</Label>
              <Input
                id="recovery-confirm"
                type="password"
                autoComplete="off"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
              />
            </div>
          )}
          <div className="flex flex-col gap-2 md:flex-row">
            <Button onClick={saveBackup} disabled={busy}>
              {backedUp === true ? 'Update recovery phrase' : 'Create recovery phrase'}
            </Button>
            <Button variant="outline" onClick={restore} disabled={busy || !phrase}>
              Unlock this browser
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" />
              Advanced privacy
            </CardTitle>
            <CardDescription>
              Control who can find you, see your details, and contact you.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" className="w-full" asChild>
              <a href="/app/privacy">Open Privacy Center</a>
            </Button>
          </CardContent>
        </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Linked devices
          </CardTitle>
          <CardDescription className="text-pretty">
            See every device signed in to your account and revoke any of them remotely.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" className="w-full" asChild>
            <a href="/app/sessions">Manage active sessions</a>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Trusted device
          </CardTitle>
          <CardDescription className="text-pretty">
            Remember your recovery phrase on this browser so your chats unlock automatically. Turn
            this off on shared or public devices.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-medium">Remember on this device</p>
              <p className="text-xs text-muted-foreground">
                {trusted ? 'Enabled — chats open without asking.' : 'Disabled — the phrase is asked each time.'}
              </p>
            </div>
            <Switch checked={trusted} onCheckedChange={toggleTrusted} aria-label="Trusted device" />
          </div>
        </CardContent>
      </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-4 w-4" />
              Auto Lock
            </CardTitle>
            <CardDescription>
              Lock MestaChat after a period of inactivity. Your session stays signed in.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="auto-lock">Enable Auto Lock</Label>
              <Switch
                id="auto-lock"
                checked={lockEnabled}
                onCheckedChange={(next) => {
                  if (!user) return;
                  if (next && !readLock(user.id).pinHash) {
                    toast.error('Set a PIN first.');
                    return;
                  }
                  writeLock(user.id, { enabled: next });
                  setLockEnabled(next);
                  void supabase.from('profiles').update({ app_lock_enabled: next }).eq('id', user.id);
                }}
                aria-label="Enable Auto Lock"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lock-timeout">Lock after</Label>
              <select
                id="lock-timeout"
                value={lockTimeout}
                onChange={(event) => {
                  if (!user) return;
                  const value = Number(event.target.value);
                  writeLock(user.id, { timeout: value });
                  setLockTimeout(value);
                }}
                className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
              >
                {LOCK_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="lock-pin">App PIN (4–8 digits)</Label>
              <div className="flex gap-2">
                <Input
                  id="lock-pin"
                  type="password"
                  inputMode="numeric"
                  value={pinDraft}
                  onChange={(event) => setPinDraft(event.target.value.replace(/\D/g, '').slice(0, 8))}
                  placeholder="••••"
                  className="px-3"
                />
                <Button
                  onClick={() => {
                    if (!user) return;
                    if (pinDraft.length < 4) {
                      toast.error('Use at least 4 digits.');
                      return;
                    }
                    void setPin(user.id, pinDraft).then(() => {
                      setPinDraft('');
                      toast.success('PIN saved.');
                    });
                  }}
                >
                  Save PIN
                </Button>
              </div>
            </div>
          
            <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
              <div className="min-w-0 flex-1">
                <Label htmlFor="device-unlock">Device unlock</Label>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {bioSupported
                    ? 'Unlock with your fingerprint or face instead of the PIN.'
                    : 'This device has no fingerprint or face unlock available.'}
                </p>
              </div>
              <Switch
                id="device-unlock"
                checked={bioEnrolled}
                disabled={!bioSupported}
                onCheckedChange={(next) => {
                  if (!user) return;
                  if (!next) {
                    removeDeviceAuth(user.id);
                    setBioEnrolled(false);
                    toast.success('Device unlock removed.');
                    return;
                  }
                  void enrollDeviceAuth(user.id, profile?.username ?? '').then((result) => {
                    if (result.ok) {
                      setBioEnrolled(true);
                      toast.success('Device unlock enabled.');
                    } else {
                      toast.error(result.error ?? 'Could not enable device unlock.');
                    }
                  });
                }}
                aria-label="Device unlock"
              />
            </div>
</CardContent>
        </Card>

    </div>
  );
}
