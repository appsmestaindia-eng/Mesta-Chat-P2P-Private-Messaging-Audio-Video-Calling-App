import { Navigate, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2 } from 'lucide-react';
import { KeyBackupGate } from '@/components/security/KeyBackupGate';
import { fetchServerLockout } from '@/lib/appLock';
import { ShieldAlert } from 'lucide-react';

interface RouteGuardProps {
  children: ReactNode;
  requireAdmin?: boolean;
}

export function RouteGuard({ children, requireAdmin = false }: RouteGuardProps) {
  const { user, profile, loading } = useAuth();
  const location = useLocation();
  const [lockoutMs, setLockoutMs] = useState<number | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void fetchServerLockout(user.id).then((ms) => {
      if (!cancelled) setLockoutMs(ms);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!lockoutMs) return;
    const id = window.setInterval(() => {
      setLockoutMs((current) => (current && current > 1000 ? current - 1000 : null));
    }, 1000);
    return () => window.clearInterval(id);
  }, [lockoutMs]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  if (profile?.status === 'suspended') {
    return <Navigate to="/suspended" replace />;
  }

  if (profile && profile.email_verified === false) {
    return <Navigate to="/verify" replace state={{ email: user.email }} />;
  }

  if (requireAdmin && profile?.is_super_admin !== true) {
    return <Navigate to="/app" replace />;
  }

  if (lockoutMs) {
    const hours = Math.floor(lockoutMs / 3_600_000);
    const minutes = Math.floor((lockoutMs % 3_600_000) / 60_000);
    const seconds = Math.floor((lockoutMs % 60_000) / 1000);
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background px-6">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
          <ShieldAlert className="h-7 w-7 text-destructive" />
        </div>
        <div className="text-center">
          <p className="font-serif text-xl font-bold">Access temporarily blocked</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Too many incorrect PIN attempts on this account. Access is blocked for 5 hours on every device.
          </p>
        </div>
        <p className="font-mono text-2xl font-semibold tabular-nums">
          {String(hours).padStart(2, '0')}:{String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
        </p>
      </div>
    );
  }

  return (
    <>
      <KeyBackupGate />
      {children}
    </>
  );
}
