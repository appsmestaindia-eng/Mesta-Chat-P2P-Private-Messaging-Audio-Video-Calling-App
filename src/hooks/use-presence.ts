import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import {
  ensurePresence,
  getOnlineIds,
  releasePresence,
  subscribePresence,
} from '@/lib/presence';

/**
 * Live online roster backed by the shared presence channel in `lib/presence`.
 * Every consumer shares one socket; the channel is torn down when the last
 * consumer unmounts.
 */
export function usePresence(): Set<string> {
  const { user } = useAuth();
  const [ids, setIds] = useState<Set<string>>(getOnlineIds());

  useEffect(() => {
    if (!user) return;
    ensurePresence(user.id);
    const unsubscribe = subscribePresence(setIds);
    return () => {
      unsubscribe();
      releasePresence();
    };
  }, [user]);

  return ids;
}
