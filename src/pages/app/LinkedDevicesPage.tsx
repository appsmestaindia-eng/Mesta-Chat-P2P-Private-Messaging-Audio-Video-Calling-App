import { useEffect, useState } from 'react';
import { Laptop, Loader2, LogOut, Pencil, ShieldCheck, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  fetchLinkedDevices,
  renameLinkedDevice,
  revokeLinkedDevice,
  revokeOtherDevices,
  type LinkedDevice,
} from '@/services/api';
import { toast } from 'sonner';

function describeAgent(agent: string | null): string {
  if (!agent) return 'Unknown browser';
  if (/android/i.test(agent)) return 'Android';
  if (/iphone|ipad|ipod/i.test(agent)) return 'iOS';
  if (/edg\//i.test(agent)) return 'Edge';
  if (/chrome\//i.test(agent)) return 'Chrome';
  if (/firefox\//i.test(agent)) return 'Firefox';
  if (/safari\//i.test(agent)) return 'Safari';
  return 'Browser';
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return `${days} d ago`;
}

export default function LinkedDevicesPage() {
  const [devices, setDevices] = useState<LinkedDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<LinkedDevice | null>(null);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    fetchLinkedDevices()
      .then(setDevices)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Devices could not be loaded.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const active = devices.filter((device) => !device.revoked_at);

  const saveLabel = async () => {
    if (!renaming) return;
    setBusy(true);
    try {
      await renameLinkedDevice(renaming.id, label.trim() || 'Unnamed device');
      toast.success('Device renamed');
      setRenaming(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Rename failed');
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (device: LinkedDevice) => {
    setBusy(true);
    try {
      await revokeLinkedDevice(device.id);
      toast.success('Device revoked');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Revoke failed');
    } finally {
      setBusy(false);
    }
  };

  const revokeOthers = async () => {
    setBusy(true);
    try {
      await revokeOtherDevices(null);
      toast.success('All other devices signed out');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sign out failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-6 md:px-6">
      <div>
        <h1 className="font-serif text-2xl font-bold tracking-tight md:text-3xl">Linked devices</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Every device that has signed in to your account.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add a device</CardTitle>
          <CardDescription className="text-sm leading-relaxed">
            QR pairing is not available yet. It needs a short-lived pairing table on the server, and
            schema changes cannot be applied in this environment. Nothing here pretends otherwise.
          </CardDescription>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="text-base">Your devices</CardTitle>
            <CardDescription className="text-sm">
              {active.length} active {active.length === 1 ? 'device' : 'devices'}
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-10 shrink-0 gap-2"
            disabled={busy || active.length < 2}
            onClick={() => void revokeOthers()}
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden md:inline">Log out others</span>
          </Button>
        </CardHeader>
        <CardContent className="space-y-2">
          {loading && (
            <div className="flex justify-center py-8 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          )}
          {!loading && error && <p className="py-4 text-sm text-destructive">{error}</p>}
          {!loading && !error && devices.length === 0 && (
            <p className="py-6 text-sm text-muted-foreground">No devices recorded yet.</p>
          )}
          {!loading &&
            devices.map((device) => {
              const revoked = Boolean(device.revoked_at);
              const mobile = /android|iphone|ipad/i.test(device.user_agent ?? '');
              return (
                <div
                  key={device.id}
                  className="flex items-center gap-3 rounded-lg border border-border p-3"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    {mobile ? <Smartphone className="h-5 w-5" /> : <Laptop className="h-5 w-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {device.device_label || describeAgent(device.user_agent)}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {describeAgent(device.user_agent)} · {relativeTime(device.last_active_at)}
                      {revoked ? ' · revoked' : ''}
                    </p>
                  </div>
                  {!revoked && (
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9"
                        aria-label="Rename device"
                        onClick={() => {
                          setRenaming(device);
                          setLabel(device.device_label ?? '');
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 text-destructive hover:bg-destructive/10"
                        aria-label="Revoke device"
                        disabled={busy}
                        onClick={() => void revoke(device)}
                      >
                        <LogOut className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                  {revoked && <ShieldCheck className="h-4 w-4 shrink-0 text-muted-foreground" />}
                </div>
              );
            })}
        </CardContent>
      </Card>

      <Dialog open={renaming !== null} onOpenChange={(open) => !open && setRenaming(null)}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
          <DialogHeader>
            <DialogTitle className="pr-8 font-serif text-xl font-bold">Rename device</DialogTitle>
            <DialogDescription className="text-sm">
              Give this device a name you will recognise.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="Office laptop"
            maxLength={40}
            className="mt-2 h-11"
          />
          <DialogFooter className="mt-3 gap-2">
            <Button type="button" variant="ghost" className="h-11" onClick={() => setRenaming(null)}>
              Cancel
            </Button>
            <Button type="button" className="h-11" disabled={busy} onClick={() => void saveLabel()}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
