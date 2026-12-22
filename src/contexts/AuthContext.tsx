import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/db/supabase';
import { fetchMyProfile, logSecurityEvent, touchLastSeen } from '@/services/api';
import { ensureDevice } from '@/lib/e2ee';
import { clearAccount, clearAll } from '@/lib/chatCache';
import { reset as resetProfileCache } from '@/lib/profileCache';
import type { Profile } from '@/types/types';

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  deviceReady: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** Reads the JSON error body an Edge Function returns on a non-2xx response. */
async function readFunctionError(error: unknown): Promise<string | null> {
  if (!error || typeof error !== 'object' || !('context' in error)) return null;
  const context = (error as { context?: unknown }).context;
  if (!(context instanceof Response)) return null;
  try {
    const body = (await context.json()) as { error?: string };
    return body.error ?? null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [deviceReady, setDeviceReady] = useState(false);
  // The account whose cached chat history is currently on disk. When the signed
  // in identity changes, the previous account's cache is purged before the new
  // one is used — a shared device must never show the last user's messages.
  const cachedAccountRef = useRef<string | null>(null);

  const loadProfile = useCallback(async (session: Session | null) => {
    if (!session?.user) {
      setProfile(null);
      setDeviceReady(false);
      return;
    }
    try {
      const row = await fetchMyProfile(session.user.id);
      setProfile(row);
      await ensureDevice(session.user.id);
      setDeviceReady(true);
      void touchLastSeen();
    } catch (error) {
      console.error('profile load failed', error);
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    const previous = cachedAccountRef.current;
    const next = user?.id ?? null;
    if (previous && previous !== next) {
      // Account switch (or sign-out): drop the old account's rows and the
      // profile cache before anything can read them.
      void clearAccount(previous);
      resetProfileCache();
    }
    cachedAccountRef.current = next;
  }, [user?.id]);

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        setUser(data.session?.user ?? null);
        await loadProfile(data.session);
      })
      .catch((error) => console.error('session restore failed', error))
      .finally(() => {
        if (active) setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      void loadProfile(session);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = async (username: string, password: string) => {
    const handle = username.trim().replace(/^@/, '');

    const { data, error } = await supabase.functions.invoke('auth-login', {
      body: { username: handle, password },
    });

    if (error) {
      return { error: (await readFunctionError(error)) ?? 'Invalid username or password.' };
    }

    const payload = data as
      | { access_token?: string; refresh_token?: string; error?: string }
      | null;

    if (!payload?.access_token || !payload.refresh_token) {
      return { error: payload?.error ?? 'Invalid username or password.' };
    }

    const { error: sessionError } = await supabase.auth.setSession({
      access_token: payload.access_token,
      refresh_token: payload.refresh_token,
    });

    if (sessionError) return { error: sessionError.message };
    return { error: null };
  };

  const signOut = async () => {
    await logSecurityEvent('logout', 'info', {});
    const accountId = user?.id;
    await supabase.auth.signOut();
    // Wipe cached chat history and profiles so the next person to open this
    // device cannot read the previous session's conversations.
    if (accountId) await clearAccount(accountId);
    else await clearAll();
    resetProfileCache();
    cachedAccountRef.current = null;
    setUser(null);
    setProfile(null);
    setDeviceReady(false);
  };

  const refreshProfile = async () => {
    const { data } = await supabase.auth.getSession();
    await loadProfile(data.session);
  };

  return (
    <AuthContext.Provider
      value={{ user, profile, loading, deviceReady, signIn, signOut, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
