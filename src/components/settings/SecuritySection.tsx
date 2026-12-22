import { useEffect, useState } from 'react';
import {
  Fingerprint,
  Info,
  KeyRound,
  Laptop,
  Lock,
  Mail,
  RotateCcw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/db/supabase';
import { LOCK_OPTIONS, readLock, setPin, writeLock } from '@/lib/appLock';
import {
  deviceAuthSupported,
  enrollDeviceAuth,
  hasDeviceAuth,
  removeDeviceAuth,
} from '@/lib/deviceAuth';
import { backupIdentity, hasKeyBackup, restoreIdentity } from '@/lib/e2ee';
import { isTrustedDevice, trustDevice, untrustDevice } from '@/lib/trustedDevice';

type Panel =
  | 'encryption'
  | 'facts'
  | 'devices'
  | 'verification'
  | 'keys'
  | 'sessions'
  | 'recovery'
  | 'applock'
  | null;

const ROWS = [
  {
    id: 'encryption' as const,
    icon: Lock,
    label: 'Your Encryption',
    description: 'How messages, media and movements are sealed on your device.',
  },
  {
    id: 'facts' as const,
    icon: Info,
    label: 'Account Facts',
    description: 'What the server actually stores about your account.',
  },
  {
    id: 'devices' as const,
    icon: Laptop,
    label: 'Linked Devices',
    description: 'Every browser that holds a wrapped copy of your keys.',
  },
  {
    id: 'verification' as const,
    icon: ShieldCheck,
    label: 'Security Verification',
    description: 'Verify a contact’s key fingerprint before you trust it.',
  },
  {
    id: 'keys' as const,
    icon: KeyRound,
    label: 'Key Management',
    description: 'Back up, restore or rotate this device’s encryption key.',
  },
  {
    id: 'sessions' as const,
    icon: Smartphone,
    label: 'Active Sessions',
    description: 'Review signed-in sessions and revoke anything unfamiliar.',
  },
  {
    id: 'recovery' as const,
    icon: RotateCcw,
    label: 'Account Recovery',
    description: 'Password reset and recovery phrase — kept separate.',
  },
  {
    id: 'applock' as const,
    icon: Fingerprint,
    label: 'App Lock',
    description: 'Require a PIN or device unlock to open MestaChat.',
  },
];

function Row({
  icon: Icon,
  label,
  description,
  onClick,
}: {
  icon: typeof Lock;
  label: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-muted/60"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{label}</span>
        <span className="block truncate text-xs text-muted-foreground">{description}</span>
      </span>
    </button>
  );
}

export function SecuritySection() {
  const { user, profile } = useAuth();
  const [panel, setPanel] = useState<Panel>(null);

  const [backedUp, setBackedUp] = useState<boolean | null>(null);
  const [phrase, setPhrase] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [trusted, setTrusted] = useState(false);

  const [lockEnabled, setLockEnabled] = useState(false);
  const [lockTimeout, setLockTimeout] = useState(60000);
  const [pinDraft, setPinDraft] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [bioEnrolled, setBioEnrolled] = useState(false);
  const [bioSupported, setBioSupported] = useState(false);

  useEffect(() => {
    if (!user) return;
    const settings = readLock(user.id);
    setLockEnabled(settings.enabled);
    setLockTimeout(settings.timeout);
    setBioEnrolled(hasDeviceAuth(user.id));
    void deviceAuthSupported().then(setBioSupported);
    void hasKeyBackup(user.id).then(setBackedUp);
    setTrusted(isTrustedDevice(user.id));
  }, [user]);

  const close = () => {
    setPanel(null);
    setPhrase('');
    setConfirm('');
    setPinDraft('');
    setPinConfirm('');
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

  const savePin = async () => {
    if (!user) return;
    if (pinDraft.length < 4) {
      toast.error('Use at least 4 digits.');
      return;
    }
    if (pinDraft !== pinConfirm) {
      toast.error('The two PINs do not match.');
      return;
    }
    await setPin(user.id, pinDraft);
    setPinDraft('');
    setPinConfirm('');
    toast.success('PIN saved.');
  };

  const toggleLock = (next: boolean) => {
    if (!user) return;
    if (next && !readLock(user.id).pinHash) {
      toast.error('Set a PIN first.');
      return;
    }
    writeLock(user.id, { enabled: next });
    setLockEnabled(next);
    // Mirrors the choice to the account so a newly linked device is required
    // to set up its own PIN instead of inheriting trust.
    void supabase.from('profiles').update({ app_lock_enabled: next }).eq('id', user.id);
    toast.success(next ? 'App Lock enabled.' : 'App Lock disabled.');
  };

  return (
    <>
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {ROWS.map((row) => (
          <Row
            key={row.id}
            icon={row.icon}
            label={row.label}
            description={row.description}
            onClick={() => setPanel(row.id)}
          />
        ))}
      </div>

      {/* Your Encryption */}
      <Dialog open={panel === 'encryption'} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle>Your Encryption</DialogTitle>
            <DialogDescription>
              Messages, media and movements are sealed on your device before they leave it.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
            <p className="text-pretty">
              Every conversation has its own key. The server stores ciphertext and routing metadata —
              it never receives the key, so it cannot read your messages.
            </p>
            <p className="text-pretty">
              Your key is wrapped with your recovery phrase. Without that phrase, a new browser
              cannot decrypt your history.
            </p>
            <div className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2">
              <span className="text-sm text-foreground">Key backup</span>
              {backedUp === true ? (
                <Badge variant="secondary">
                  <ShieldCheck className="mr-1 h-3 w-3" />
                  Protected
                </Badge>
              ) : (
                <Badge variant="outline">Not backed up</Badge>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Account Facts */}
      <Dialog open={panel === 'facts'} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle>Account Facts</DialogTitle>
            <DialogDescription>What the server actually stores about you.</DialogDescription>
          </DialogHeader>
          <dl className="space-y-2 text-sm">
            {[
              ['Username', profile?.username ? `@${profile.username}` : '—'],
              ['Display name', profile?.display_name || '—'],
              ['Email', profile?.email ?? '—'],
              ['Message content', 'Encrypted — not readable by the server'],
              ['Recovery phrase', 'Never sent to the server'],
              ['App Lock PIN', 'Stored only on this device, hashed'],
            ].map(([label, value]) => (
              <div key={label} className="flex items-start justify-between gap-4 border-b border-border pb-2 last:border-b-0">
                <dt className="shrink-0 text-muted-foreground">{label}</dt>
                <dd className="min-w-0 break-words text-right">{value}</dd>
              </div>
            ))}
          </dl>
        </DialogContent>
      </Dialog>

      {/* Linked Devices */}
      <Dialog open={panel === 'devices'} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle>Linked Devices</DialogTitle>
            <DialogDescription>
              Every browser that holds a wrapped copy of your keys.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4 rounded-md border border-border px-3 py-2">
              <div className="min-w-0">
                <p className="text-sm font-medium">Remember on this device</p>
                <p className="text-xs text-muted-foreground">
                  {trusted
                    ? 'Enabled — chats open without asking.'
                    : 'Disabled — the phrase is asked each time.'}
                </p>
              </div>
              <Switch
                checked={trusted}
                aria-label="Trusted device"
                onCheckedChange={(next) => {
                  if (!user) return;
                  if (!next) {
                    untrustDevice(user.id);
                    setTrusted(false);
                    toast.success('This device will ask for your phrase again.');
                    return;
                  }
                  if (phrase.length < 8) {
                    toast.error('Enter your recovery phrase in Key Management first.');
                    return;
                  }
                  trustDevice(user.id, phrase);
                  setTrusted(true);
                  toast.success('This device will unlock your chats automatically.');
                }}
              />
            </div>
            <Button variant="outline" className="w-full" asChild>
              <a href="/app/sessions">Review all signed-in sessions</a>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Security Verification */}
      <Dialog open={panel === 'verification'} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle>Security Verification</DialogTitle>
            <DialogDescription>
              Compare a contact’s key fingerprint out of band before you trust it.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
            <p className="text-pretty">
              Open a conversation, tap the contact’s name, and compare the safety number shown there
              with the one on their device. If both match, nobody is intercepting the conversation.
            </p>
            <p className="text-pretty">
              If the numbers differ, stop sharing sensitive information and verify through another
              channel.
            </p>
          </div>
        </DialogContent>
      </Dialog>

      {/* Key Management */}
      <Dialog open={panel === 'keys'} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle>Key Management</DialogTitle>
            <DialogDescription>
              Back up or restore the key that unlocks your chats on a new browser.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="km-phrase">Recovery phrase</Label>
              <Input
                id="km-phrase"
                type="password"
                autoComplete="off"
                value={phrase}
                onChange={(e) => setPhrase(e.target.value)}
                placeholder="At least 8 characters"
                className="px-3"
              />
            </div>
            {backedUp !== true && (
              <div className="space-y-1.5">
                <Label htmlFor="km-confirm">Confirm phrase</Label>
                <Input
                  id="km-confirm"
                  type="password"
                  autoComplete="off"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="px-3"
                />
              </div>
            )}
            <div className="flex flex-col gap-2 md:flex-row">
              {backedUp !== true && (
                <Button className="flex-1" onClick={() => void saveBackup()} disabled={busy}>
                  Save backup
                </Button>
              )}
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => void restore()}
                disabled={busy || phrase.length < 8}
              >
                Restore from phrase
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Active Sessions */}
      <Dialog open={panel === 'sessions'} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle>Active Sessions</DialogTitle>
            <DialogDescription>
              Review signed-in sessions and revoke anything unfamiliar.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
              Revoking a session signs that browser out immediately. It does not change your
              encryption keys, so your history stays readable here.
            </p>
            <Button variant="outline" className="w-full" asChild>
              <a href="/app/sessions">Open session manager</a>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Account Recovery */}
      <Dialog open={panel === 'recovery'} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <DialogHeader>
            <DialogTitle>Account Recovery</DialogTitle>
            <DialogDescription>
              Password recovery and key recovery are separate. Resetting your password never
              replaces your encryption keys.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="rec-email">Account email</Label>
              <Input id="rec-email" value={profile?.email ?? ''} readOnly className="px-3" />
            </div>
            <Button onClick={() => void sendReset()} disabled={busy || !profile?.email}>
              <Mail className="mr-2 h-4 w-4" />
              {resetSent ? 'Send again' : 'Send reset link'}
            </Button>
            <p className="text-pretty text-xs text-muted-foreground">
              Lost your recovery phrase too? Your key cannot be recovered — that is what makes the
              encryption meaningful. You can still start a fresh key from Key Management.
            </p>
          </div>
        </DialogContent>
      </Dialog>

      {/* App Lock */}
      <Dialog open={panel === 'applock'} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-lg">
          <DialogHeader>
            <DialogTitle>App Lock</DialogTitle>
            <DialogDescription>
              Require a PIN or device unlock to open MestaChat. The PIN never leaves this device.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="al-enable">Enable App Lock</Label>
              <Switch
                id="al-enable"
                checked={lockEnabled}
                onCheckedChange={toggleLock}
                aria-label="Enable App Lock"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="al-timeout">Lock after</Label>
              <select
                id="al-timeout"
                value={lockTimeout}
                onChange={(e) => {
                  if (!user) return;
                  const value = Number(e.target.value);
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

            <div className="space-y-2 border-t border-border pt-4">
              <Label htmlFor="al-pin">
                {readLock(user?.id ?? '').pinHash ? 'Change PIN' : 'Set PIN'} (4–8 digits)
              </Label>
              <Input
                id="al-pin"
                type="password"
                inputMode="numeric"
                value={pinDraft}
                onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 8))}
                placeholder="••••"
                className="px-3"
              />
              <Input
                type="password"
                inputMode="numeric"
                value={pinConfirm}
                onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 8))}
                placeholder="Confirm PIN"
                aria-label="Confirm PIN"
                className="px-3"
              />
              <Button onClick={() => void savePin()} disabled={pinDraft.length < 4}>
                Save PIN
              </Button>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
              <div className="min-w-0 flex-1">
                <Label htmlFor="al-bio">Device unlock</Label>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {bioSupported
                    ? 'Unlock with your fingerprint or face instead of the PIN.'
                    : 'This device has no fingerprint or face unlock available.'}
                </p>
              </div>
              <Switch
                id="al-bio"
                checked={bioEnrolled}
                disabled={!bioSupported}
                aria-label="Device unlock"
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
              />
            </div>

            <Button
              variant="outline"
              className="w-full"
              disabled={!lockEnabled}
              onClick={() => {
                if (!user) return;
                window.dispatchEvent(new CustomEvent('mesta:lock-now'));
              }}
            >
              Lock now
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
