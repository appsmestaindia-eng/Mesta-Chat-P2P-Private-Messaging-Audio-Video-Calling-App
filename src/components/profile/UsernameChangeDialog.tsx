import { useEffect, useState } from 'react';
import { AtSign, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { UsernameSuggestions } from './UsernameSuggestions';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import {
  changeUsername,
  checkUsernameAvailable,
  fetchUsernameCooldown,
  validateUsername,
  type UsernameAvailability,
} from '@/services/username';

interface Props {
  userId: string;
  currentUsername: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged: (username: string) => void;
}

export function UsernameChangeDialog({ userId, currentUsername, open, onOpenChange, onChanged }: Props) {
  const [value, setValue] = useState(currentUsername);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [daysLeft, setDaysLeft] = useState(0);
  const [availability, setAvailability] = useState<UsernameAvailability>('idle');

  useEffect(() => {
    if (!open) return;
    setValue(currentUsername);
    setError(null);
    void fetchUsernameCooldown(userId).then((info) => setDaysLeft(info.canChange ? 0 : info.daysRemaining));
  }, [open, userId, currentUsername]);

  // Debounced availability probe. 400ms is long enough to skip most keystrokes
  // and short enough that the answer lands before the user reaches Save.
  useEffect(() => {
    if (!open) return;
    const next = value.trim().toLowerCase();
    if (!next || next === currentUsername) {
      setAvailability('idle');
      return;
    }
    if (validateUsername(next)) {
      setAvailability('invalid');
      return;
    }
    setAvailability('checking');
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void checkUsernameAvailable(next)
        .then((free) => {
          if (!cancelled) setAvailability(free ? 'available' : 'taken');
        })
        .catch(() => {
          if (!cancelled) setAvailability('idle');
        });
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [value, open, currentUsername]);

  const submit = async () => {
    const next = value.trim().toLowerCase();
    if (next === currentUsername) {
      setError('That is already your username.');
      return;
    }
    const invalid = validateUsername(next);
    if (invalid) {
      setError(invalid);
      return;
    }
    if (availability === 'taken') {
      setError('That username is already taken.');
      return;
    }
    setBusy(true);
    const result = await changeUsername(userId, next);
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not change your username.');
      return;
    }
    toast.success('Username updated.');
    onChanged(next);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AtSign className="h-4 w-4" />
            Change username
          </DialogTitle>
          <DialogDescription>
            This is how people find and mention you. You can change it again after 60 days.
          </DialogDescription>
        </DialogHeader>
        {daysLeft > 0 ? (
          <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground">
            You can change your username again in {daysLeft} day{daysLeft === 1 ? '' : 's'}.
          </p>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="new-username">New username</Label>
            <Input
              id="new-username"
              value={value}
              onChange={(event) => {
                setValue(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20));
                setError(null);
              }}
              className="px-3"
              placeholder="yourname"
            />
            <UsernameSuggestions
              seed={currentUsername || value}
              exclude={value.trim().toLowerCase()}
              onPick={(name) => {
                setValue(name);
                setError(null);
              }}
            />
            {availability === 'checking' && (
              <p className="text-sm text-muted-foreground">Checking availability…</p>
            )}
            {availability === 'available' && (
              <p className="flex items-center gap-1.5 text-sm text-primary">
                <Check className="h-4 w-4" />
                {value.trim().toLowerCase()} is available
              </p>
            )}
            {availability === 'taken' && (
              <p className="text-sm text-destructive">That username is already taken.</p>
            )}
            {availability === 'invalid' && (
              <p className="text-sm text-destructive">
                Use 3–20 characters: lowercase letters, numbers or underscores.
              </p>
            )}
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
        )}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {daysLeft === 0 && (
            <Button onClick={() => void submit()} disabled={busy}>
              {busy ? 'Saving…' : 'Save'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
