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
import { ensureDevice, keepSharingKeys, openDevice } from '@/lib/e2ee';
import { clearChatMemory } from '@/lib/chatMemory';
import { clearAccount, clearAll } from '@/lib/chatCache';
import { setPushUser } from '@/lib/androidApp';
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

const PROFILE_KEY = 'mesta:offline-profile';

/** The signed-in user as supabase-js saved it, for starting with no network. */
function storedUser(): User | null {
  try {
    // This server's sign-in only: a phone or browser can still hold an old one.
    const project = new URL(import.meta.env.VITE_SUPABASE_URL as string).hostname.split('.')[0];
    const saved = JSON.parse(localStorage.getItem(`sb-${project}-auth-token`) ?? 'null') as
      | { user?: User }
      | null;
    return saved?.user ?? null;
  } catch {
    return null;
  }
}

function cachedProfile(userId: string): Profile | null {
  try {
    const row = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null') as Profile | null;
    return row?.id === userId ? row : null;
  } catch {
    return null;
  }
}

/** Keeps the same object for the same account, so screens do not reload. */
function sameUser(prev: User | null, next: User | null): User | null {
  return prev && next && prev.id === next.id && prev.updated_at === next.updated_at ? prev : next;
}

function rememberProfile(row: Profile | null): void {
  try {
    if (row) localStorage.setItem(PROFILE_KEY, JSON.stringify(row));
    else localStorage.removeItem(PROFILE_KEY);
  } catch {
    // Storage blocked: offline start is simply unavailable.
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
      rememberProfile(row);
      await ensureDevice(session.user.id);
      setDeviceReady(true);
      void touchLastSeen();
    } catch (error) {
      console.error('profile load failed', error);
      const offline = cachedProfile(session.user.id);
      setProfile(offline);
      if (!offline) return;
      // The device keys are local, so cached chats can still be read.
      await ensureDevice(session.user.id)
        .then(() => setDeviceReady(true))
        .catch(() => undefined);
    }
  }, []);

  useEffect(() => (deviceReady && user?.id ? keepSharingKeys() : undefined), [deviceReady, user?.id]);

  useEffect(() => {
    const previous = cachedAccountRef.current;
    const next = user?.id ?? null;
    if (previous && previous !== next) {
      // Account switch (or sign-out): drop the old account's rows and the
      // profile cache before anything can read them.
      void clearAccount(previous);
      clearChatMemory();
      resetProfileCache();
    }
    cachedAccountRef.current = next;
  }, [user?.id]);

  useEffect(() => {
    let active = true;

    // Offline, an expired token cannot be refreshed. Keep the saved sign-in
    // until the network is back instead of sending the user to the login page.
    const offlineSession = (): Session | null => {
      const saved = navigator.onLine ? null : storedUser();
      return saved ? ({ user: saved } as Session) : null;
    };

    // Someone who was signed in sees their chats at once. The session and the
    // profile are still checked below, and a revoked one goes to the login page.
    const early = offlineSession()?.user ?? storedUser();
    const earlyProfile = early ? cachedProfile(early.id) : null;
    if (early && (earlyProfile || !navigator.onLine)) {
      setUser(early);
      setProfile(earlyProfile);
      setLoading(false);
      void openDevice(early.id).then((ready) => {
        if (active && ready) setDeviceReady(true);
      });
    }

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        const session = data.session ?? offlineSession();
        setUser((prev) => sameUser(prev, session?.user ?? null));
        await loadProfile(session);
      })
      .catch((error) => console.error('session restore failed', error))
      .finally(() => {
        if (active) setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((event, changed) => {
      if (event === 'SIGNED_OUT') setPushUser('');
      // getSession above already handles the first one.
      if (event === 'INITIAL_SESSION') return;
      const session = changed ?? (event === 'SIGNED_OUT' ? null : offlineSession());
      setUser((prev) => sameUser(prev, session?.user ?? null));
      // A renewed token is the same person: nothing to load again.
      if (event === 'TOKEN_REFRESHED') return;
      void loadProfile(session);
    });

    const onOnline = () => {
      void supabase.auth.getSession().then(({ data }) => {
        if (!active || !data.session) return;
        const next = data.session.user;
        setUser((prev) => sameUser(prev, next));
        void loadProfile(data.session);
      });
    };
    window.addEventListener('online', onOnline);

    return () => {
      active = false;
      listener.subscription.unsubscribe();
      window.removeEventListener('online', onOnline);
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
    setPushUser('');
    await supabase.auth.signOut();
    // Wipe cached chat history and profiles so the next person to open this
    // device cannot read the previous session's conversations.
    if (accountId) await clearAccount(accountId);
    else await clearAll();
    clearChatMemory();
    resetProfileCache();
    rememberProfile(null);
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
