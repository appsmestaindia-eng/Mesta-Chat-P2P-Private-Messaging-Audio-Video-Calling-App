import { reportCall } from '@/lib/callActivity';
import { watchShare } from '@/lib/shareWatch';
import { keepScreenAwake, releaseScreenAwake } from '@/lib/wakeLock';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { supabase } from '@/db/supabase';
import { db } from '@/services/db';
import {
  endGroupCallForAll,
  fetchActiveGroupCall,
  fetchSettings,
  joinGroupCall,
  leaveGroupCall,
  setGroupParticipantMedia,
  startGroupCall as startGroupCallRpc,
  type GroupCall,
} from '@/services/api';
import { GroupCallEngine, type GroupCallType, type GroupParticipant } from '@/lib/groupCall';
import { notifyCategory } from '@/lib/push';
import { useAuth } from './AuthContext';
import type { CallType } from '@/types/types';
import { DEFAULT_ICE, iceServersForCall, loadIceServers } from '@/lib/iceServers';
import { finishOnServer } from '@/lib/finishCall';

/** Phones in a call report every ten seconds; longer silence means they are gone. */
const recently = () => new Date(Date.now() - 5 * 60_000).toISOString();

export type GroupCallPhase = 'idle' | 'connecting' | 'active' | 'ended';

export interface GroupCallMember {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
}

interface GroupCallContextType {
  phase: GroupCallPhase;
  call: GroupCall | null;
  callType: GroupCallType;
  participants: GroupParticipant[];
  /** Every member of the conversation, joined or not. */
  members: GroupCallMember[];
  endedReason: string | null;
  audioMuted: boolean;
  videoMuted: boolean;
  error: string | null;
  elapsed: number;
  isHost: boolean;
  incoming: GroupCall | null;
  startGroupCall: (
    conversationId: string,
    type: CallType,
    options?: { muted?: boolean },
  ) => Promise<void>;
  joinIncoming: () => Promise<void>;
  joinActiveCall: (conversationId: string) => Promise<void>;
  dismissIncoming: () => void;
  leave: () => Promise<void>;
  endForAll: () => Promise<void>;
  /** Live WebRTC counters per remote peer, for diagnosing missing video. */
  stats: () => Promise<Awaited<ReturnType<GroupCallEngine['stats']>>>;
  toggleAudio: () => void;
  toggleVideo: () => Promise<void>;
  toggleScreenShare: () => Promise<void>;
  screenSharing: boolean;
  dismissEnded: () => void;
}

const GroupCallContext = createContext<GroupCallContextType | undefined>(undefined);

export function GroupCallProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [phase, setPhase] = useState<GroupCallPhase>('idle');

  // See CallContext: the wake lock is what keeps remote audio alive when the
  // display would otherwise sleep.
  useEffect(() => {
    if (phase !== 'active' && phase !== 'connecting') return;
    void keepScreenAwake();
    return () => releaseScreenAwake();
  }, [phase]);
  const [call, setCall] = useState<GroupCall | null>(null);
  const [callType, setCallType] = useState<GroupCallType>('audio');
  const [participants, setParticipants] = useState<GroupParticipant[]>([]);
  const [members, setMembers] = useState<GroupCallMember[]>([]);
  const [endedReason, setEndedReason] = useState<string | null>(null);
  const [audioMuted, setAudioMuted] = useState(false);
  const [videoMuted, setVideoMuted] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [incoming, setIncoming] = useState<GroupCall | null>(null);

  const engineRef = useRef<GroupCallEngine | null>(null);
  const callRef = useRef<GroupCall | null>(null);
  const phaseRef = useRef<GroupCallPhase>('idle');
  const iceServersRef = useRef<RTCIceServer[]>(DEFAULT_ICE);

  const setPhaseSafe = (next: GroupCallPhase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  // Warmed up here; `attach` asks again, so a call never starts without the relay.
  useEffect(() => {
    void loadIceServers().then((servers) => {
      iceServersRef.current = servers;
    });
  }, []);

  useEffect(() => {
    if (phase !== 'active') return;
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  /**
   * Stops media but deliberately keeps `call` and `members` in state: the
   * overlay needs them to render the "Conversation Ended" screen. Clearing
   * happens in `reset`, once that screen has been dismissed.
   */
  const teardown = useCallback(async () => {
    const engine = engineRef.current;
    engineRef.current = null;
    if (engine) await engine.leave();
    setParticipants([]);
    setAudioMuted(false);
    setVideoMuted(false);
    setScreenSharing(false);
  }, []);

  const reset = useCallback(() => {
    callRef.current = null;
    setCall(null);
    setMembers([]);
    setParticipants([]);
    setEndedReason(null);
    setError(null);
    setElapsed(0);
    setPhaseSafe('idle');
  }, []);

  const dismissEnded = useCallback(() => reset(), [reset]);

  const attach = useCallback(
    async (row: GroupCall) => {
      if (!user) return;
      callRef.current = row;
      setCall(row);
      setCallType(row.call_type === 'video' ? 'video' : 'audio');
      setPhaseSafe('connecting');
      setError(null);
      setEndedReason(null);

      void (async () => {
        const { data: rows } = await db
          .from('conversation_members')
          .select('user_id')
          .eq('conversation_id', row.conversation_id);
        const ids = (rows ?? []).map((r) => r.user_id as string);
        if (!ids.length) return;
        const { data: profiles } = await db
          .from('profiles')
          .select('id, display_name, username, avatar_url')
          .in('id', ids);
        setMembers(
          (profiles ?? []).map((p) => ({
            userId: p.id as string,
            displayName: (p.display_name as string) || (p.username as string) || 'Member',
            avatarUrl: (p.avatar_url as string | null) ?? null,
          })),
        );
      })().catch(() => undefined);

      iceServersRef.current = await iceServersForCall(iceServersRef.current);
      const engine = new GroupCallEngine({
        groupCallId: row.id,
        selfId: user.id,
        selfName: profile?.display_name || profile?.username || 'You',
        selfAvatar: profile?.avatar_url ?? null,
        callType: row.call_type === 'video' ? 'video' : 'audio',
        iceServers: iceServersRef.current,
        onParticipants: (list) => {
          // Closing down also reports participants; that must not revive the call.
          if (engineRef.current !== engine) return;
          setParticipants(list);
          if (list.some((entry) => !entry.isSelf && entry.status === 'connected')) {
            setPhaseSafe('active');
          }
        },
        onEnded: (reason) => {
          setEndedReason(reason);
          setPhaseSafe('ended');
          void teardown();
        },
        onError: (message) => setError(message),
      });

      engineRef.current = engine;
      await engine.start();
      setPhaseSafe('active');
    },
    [profile?.avatar_url, profile?.display_name, profile?.username, teardown, user],
  );

  const startGroupCall = useCallback(
    async (conversationId: string, type: CallType, options?: { muted?: boolean }) => {
      if (!user) return;
      if (phaseRef.current !== 'idle') return;
      setError(null);
      try {
        const row = await startGroupCallRpc(conversationId, type);
        // Ring every other member. The Edge Function re-checks that the call is
        // still active and that this user really is the initiator.
        void notifyCategory('group_call', { conversationId, callId: row.id });
        await attach(row);
        // Mute after the engine exists, so the track is disabled rather than
        // never published. The call is already ringing at this point.
        if (options?.muted) {
          const engine = engineRef.current;
          if (engine && !engine.isAudioMuted) {
            const nowMuted = engine.toggleAudio();
            setAudioMuted(nowMuted);
            void setGroupParticipantMedia(row.id, !nowMuted, !engine.isVideoMuted);
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'The group call could not be started.');
        setPhaseSafe('idle');
        await teardown();
      }
    },
    [attach, teardown, user],
  );

  const joinIncoming = useCallback(async () => {
    const row = incoming;
    if (!row || !user) return;
    setIncoming(null);
    try {
      await joinGroupCall(row.id);
      await attach(row);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The group call could not be joined.');
      setPhaseSafe('idle');
    }
  }, [attach, incoming, user]);

  const joinActiveCall = useCallback(
    async (conversationId: string) => {
      if (!user || phaseRef.current !== 'idle') return;
      setError(null);
      try {
        const row = await fetchActiveGroupCall(conversationId);
        if (!row) {
          setError('That call has already ended.');
          return;
        }
        await joinGroupCall(row.id);
        await attach(row);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'The group call could not be joined.');
        setPhaseSafe('idle');
      }
    },
    [attach, user],
  );

  const dismissIncoming = useCallback(() => setIncoming(null), []);

  const leave = useCallback(async () => {
    const active = callRef.current;
    const engine = engineRef.current;
    if (active) {
      // Only this participant's session is closed; the call keeps running.
      await engine?.leave();
      // Saved again later if the network is gone, unless they are back in it.
      void finishOnServer(async () => {
        const now = engineRef.current;
        if (now && now !== engine && callRef.current?.id === active.id) return;
        await leaveGroupCall(active.id);
      });
    }
    await teardown();
    setEndedReason('You left the call.');
    setPhaseSafe('ended');
  }, [teardown]);

  const endForAll = useCallback(async () => {
    const active = callRef.current;
    const engine = engineRef.current;
    // Sharing stops with the tap, also when the server cannot be reached.
    if (engine?.isScreenSharing) setScreenSharing(await engine.toggleScreenShare());
    if (active) {
      try {
        await endGroupCallForAll(active.id);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'The call could not be ended.');
        return;
      }
      await engine?.endForAll();
    }
    await teardown();
    setEndedReason('Conversation Ended');
    setPhaseSafe('ended');
  }, [teardown]);

  const toggleAudio = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const muted = engine.toggleAudio();
    setAudioMuted(muted);
    const active = callRef.current;
    if (active) void setGroupParticipantMedia(active.id, !muted, !engine.isVideoMuted);
  }, []);

  const toggleVideo = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    const muted = await engine.toggleVideo();
    setVideoMuted(muted);
    const active = callRef.current;
    if (active) void setGroupParticipantMedia(active.id, !engine.isAudioMuted, !muted);
  }, []);

  const toggleScreenShare = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    const sharing = await engine.toggleScreenShare();
    setScreenSharing(sharing);
  }, []);

  // Detect a group call starting in any conversation this account belongs to.
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel(`groupcall-inbox:${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'group_calls' },
        (payload) => {
          const row = payload.new as GroupCall;
          if (row.created_by === user.id) return;
          if (phaseRef.current !== 'idle') return;
          setIncoming(row);
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user]);

  // A member who opens the app after the call started never receives the INSERT
  // event, so look for a live call in their groups that they are not part of.
  useEffect(() => {
    if (!user || phase !== 'idle') return;
    void (async () => {
      const { data: mine } = await db
        .from('conversation_members')
        .select('conversation_id')
        .eq('user_id', user.id);
      const ids = (mine ?? []).map((m) => m.conversation_id as string);
      if (!ids.length) return;

      const { data: active } = await db
        .from('group_calls')
        .select('*')
        .in('conversation_id', ids)
        .eq('status', 'active');
      if (!active?.length) return;

      for (const row of active) {
        if (row.created_by === user.id) continue;
        const { data: seat } = await db
          .from('group_call_participants')
          .select('id')
          .eq('group_call_id', row.id)
          .eq('user_id', user.id)
          .maybeSingle();
        // Leaving a call must not make it ring again on this phone.
        if (seat) continue;
        const { data: present } = await db
          .from('group_call_participants')
          .select('id')
          .eq('group_call_id', row.id)
          .neq('status', 'left')
          .gt('last_seen_at', recently())
          .limit(1);
        if (present?.length && phaseRef.current === 'idle') {
          setIncoming(row as GroupCall);
          return;
        }
      }
    })().catch(() => undefined);
  }, [phase, user]);

  // Restore a group call that was still live when this device reloaded.
  useEffect(() => {
    if (!user) return;
    void (async () => {
      const { data } = await db
        .from('group_call_participants')
        .select('group_call_id, group_calls!inner(id, status)')
        .eq('user_id', user.id)
        .neq('status', 'left')
        .gt('last_seen_at', recently())
        .limit(1);
      const row = data?.[0] as { group_call_id: string } | undefined;
      if (!row || phaseRef.current !== 'idle') return;
      const { data: callRow } = await db
        .from('group_calls')
        .select('*')
        .eq('id', row.group_call_id)
        .eq('status', 'active')
        .maybeSingle();
      if (callRow) await attach(callRow as GroupCall);
    })().catch(() => undefined);
  }, [attach, user]);

  // Keep the active call in sync when the host ends it for everyone.
  useEffect(() => {
    const active = call;
    if (!active) return;
    const channel = supabase
      .channel(`groupcall-state:${active.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'group_calls', filter: `id=eq.${active.id}` },
        (payload) => {
          const row = payload.new as GroupCall;
          // Someone who already left keeps their own message.
          if (row.status === 'ended' && phaseRef.current !== 'idle' && phaseRef.current !== 'ended') {
            setEndedReason('Conversation Ended');
            setPhaseSafe('ended');
            void teardown();
          }
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [call, teardown]);

  useEffect(() => {
    reportCall('group', phase === 'active' || phase === 'connecting');
    return () => reportCall('group', false);
  }, [phase]);

  // Same safety net as in one-to-one calls, only while the screen is shared.
  useEffect(() => {
    const id = call?.id;
    if (!screenSharing || !id || phase !== 'active') return;
    const timer = window.setInterval(() => {
      void supabase
        .from('group_calls')
        .select('status')
        .eq('id', id)
        .maybeSingle()
        .then(({ data }) => {
          if (data?.status !== 'ended' || phaseRef.current !== 'active') return;
          setEndedReason('Conversation Ended');
          setPhaseSafe('ended');
          void teardown();
        });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [screenSharing, call?.id, phase, teardown]);

  // The network dropped, or everyone else is gone without a word.
  useEffect(() => {
    if (!screenSharing) return;
    return watchShare(
      () => engineRef.current?.isConnected ?? false,
      () => {
        const engine = engineRef.current;
        if (engine?.isScreenSharing) void engine.toggleScreenShare();
        setScreenSharing(false);
      },
    );
  }, [screenSharing]);

  const isHost = Boolean(call && user && call.created_by === user.id);

  return (
    <GroupCallContext.Provider
      value={{
        phase,
        call,
        callType,
        participants,
        members,
        endedReason,
        audioMuted,
        videoMuted,
        error,
        elapsed,
        isHost,
        incoming,
        startGroupCall,
        joinIncoming,
        joinActiveCall,
        dismissIncoming,
        leave,
        endForAll,
        stats: () => engineRef.current?.stats() ?? Promise.resolve([]),
        toggleAudio,
        toggleVideo,
        toggleScreenShare,
        screenSharing,
        dismissEnded,
      }}
    >
      {children}
    </GroupCallContext.Provider>
  );
}

export function useGroupCall(): GroupCallContextType {
  const context = useContext(GroupCallContext);
  if (!context) throw new Error('useGroupCall must be used inside GroupCallProvider');
  return context;
}

export { fetchActiveGroupCall };
