import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/db/supabase';
import { fetchGroupPermissions, type GroupPermissions } from '@/services/api';

export interface GroupPermissionState {
  permissions: GroupPermissions;
  /** Owner or admin — the only roles that bypass `admins`-only restrictions. */
  isAdmin: boolean;
  canSend: boolean;
  canAddMembers: boolean;
  canStartCalls: boolean;
  canPin: boolean;
  loading: boolean;
}

const OPEN: GroupPermissions = {
  who_can_send: 'everyone',
  who_can_add_members: 'everyone',
  who_can_start_calls: 'everyone',
  who_can_pin: 'everyone',
};

/**
 * Reads the group's permission columns and keeps them live.
 *
 * The database is the authority — every one of these flags is also enforced by
 * RLS, so a stale value here can only ever show the wrong banner, never let a
 * restricted action through. Realtime keeps the banner honest when the owner
 * changes a setting while a member has the chat open.
 */
export function useGroupPermissions(
  conversationId: string | undefined,
  userId: string | undefined,
  isGroup: boolean,
): GroupPermissionState {
  const [permissions, setPermissions] = useState<GroupPermissions>(OPEN);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!conversationId || !userId || !isGroup) {
      setPermissions(OPEN);
      setIsAdmin(false);
      setLoading(false);
      return;
    }
    try {
      const [perms, memberRow] = await Promise.all([
        fetchGroupPermissions(conversationId),
        supabase
          .from('conversation_members')
          .select('role')
          .eq('conversation_id', conversationId)
          .eq('user_id', userId)
          .maybeSingle(),
      ]);
      setPermissions(perms);
      const role = (memberRow.data?.role ?? 'member') as string;
      setIsAdmin(role === 'owner' || role === 'admin');
    } catch {
      // A read failure must not lock the composer. RLS still blocks the write,
      // so falling back to the permissive default is safe and keeps the chat
      // usable while the network recovers.
      setPermissions(OPEN);
      setIsAdmin(false);
    } finally {
      setLoading(false);
    }
  }, [conversationId, userId, isGroup]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!conversationId || !isGroup) return;
    const channel = supabase
      .channel(`group-perms:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'conversations',
          filter: `id=eq.${conversationId}`,
        },
        () => {
          void load();
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [conversationId, isGroup, load]);

  const allowed = (value: GroupPermissions[keyof GroupPermissions]) =>
    value === 'everyone' || isAdmin;

  return {
    permissions,
    isAdmin,
    canSend: allowed(permissions.who_can_send),
    canAddMembers: allowed(permissions.who_can_add_members),
    canStartCalls: allowed(permissions.who_can_start_calls),
    canPin: allowed(permissions.who_can_pin),
    loading,
  };
}
