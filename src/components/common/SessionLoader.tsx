import { Loader2 } from 'lucide-react';
import { isNativeApp } from '@/lib/platform';

/** Shown while the session loads. In the Android app the logo screen covers it. */
export function SessionLoader() {
  return (
    <div data-session-loader className="grid min-h-screen place-items-center bg-background">
      {!isNativeApp() && (
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden="true" />
      )}
      <span className="sr-only">Loading your session</span>
    </div>
  );
}
