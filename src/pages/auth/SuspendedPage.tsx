import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, Lock, LogOut, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { Logo } from '@/components/common/Logo';

export default function SuspendedPage() {
  const { signOut, profile } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      toast.success('Signed out.');
      navigate('/', { replace: true });
    } catch {
      toast.error('Could not sign out. Please try again.');
      setSigningOut(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 md:h-20 md:px-8">
          <Link to="/" aria-label="Mesta home">
            <Logo size="md" showTagline name="Mesta Chat" />
          </Link>
          <Link
            to="/"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Back to home
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 py-16">
        <div className="ed-reveal w-full max-w-lg text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full border border-destructive text-destructive">
            <ShieldAlert className="h-7 w-7" aria-hidden="true" />
          </div>

          <p className="ed-meta mt-6">Account status</p>
          <h1 className="mt-3 font-serif text-3xl leading-tight md:text-4xl">
            This account is suspended.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground md:text-base">
            Access to messaging has been paused while our team reviews activity on this account.
            Your conversations stay encrypted and untouched &mdash; you simply cannot send or
            receive messages until the review is complete.
          </p>

          {profile?.username && (
            <p className="mt-4 text-sm text-muted-foreground">
              Signed in as{' '}
              <span className="font-medium text-foreground">@{profile.username}</span>
            </p>
          )}

          <div className="mt-8 flex flex-col gap-3 md:flex-row md:justify-center">
            <Button onClick={handleSignOut} disabled={signingOut} className="h-12 px-6 text-base">
              {signingOut ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Signing out&hellip;
                </>
              ) : (
                <>
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </>
              )}
            </Button>
            <Button asChild variant="outline" className="h-12 px-6 text-base">
              <Link to="/">Return to home</Link>
            </Button>
          </div>

          <p className="mt-8 text-xs leading-relaxed text-muted-foreground">
            Think this is a mistake? Reply to the notice sent to your email address and a member of
            our team will review the decision.
          </p>
        </div>
      </main>
    </div>
  );
}
