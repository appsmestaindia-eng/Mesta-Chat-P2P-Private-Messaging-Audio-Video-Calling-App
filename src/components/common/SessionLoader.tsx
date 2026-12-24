import { Loader2 } from 'lucide-react';
import { Logo } from '@/components/common/Logo';
import { isNativeApp } from '@/lib/platform';

/** Shown while the session loads. The app shows only the Mesta Chat mark. */
export function SessionLoader() {
  return (
    <div className="grid min-h-screen place-items-center bg-background">
      {isNativeApp() ? (
        <Logo size="lg" name="Mesta Chat" />
      ) : (
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden="true" />
      )}
      <span className="sr-only">Loading your session</span>
    </div>
  );
}
