import { useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { ensureDevice, hasKeyBackup, restoreIdentity } from '@/lib/e2ee';
import { loadDeviceIdentity } from '@/lib/keyStore';
import { trustedPhrase } from '@/lib/trustedDevice';

/**
 * Provisions the account encryption key silently on every authorised browser.
 * Recovery is offered in Settings → Security, never as a blocking dialog.
 */
export function KeyBackupGate() {
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;
    void (async () => {
      const local = await loadDeviceIdentity();
      if (!local && (await hasKeyBackup(user.id))) {
        const phrase = trustedPhrase(user.id);
        if (phrase && (await restoreIdentity(user.id, phrase))) return;
      }
      await ensureDevice(user.id);
    })().catch(() => undefined);
  }, [user]);

  return null;
}
