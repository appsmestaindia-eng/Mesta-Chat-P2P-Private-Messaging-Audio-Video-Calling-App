import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { supabase } from '@/db/supabase';
import {
  attachRemoteStream,
  detachAll,
  detachRemoteStream,
  resumeRemoteAudio,
} from '@/lib/callAudio';
import { exitPipIfActive } from '@/lib/callPip';
import { computeCallSafetyCode } from '@/lib/callSafety';
import { canShareScreen } from '@/lib/capabilities';
import { notifyCategory } from '@/lib/push';
import { reportCall } from '@/lib/callActivity';
import { finishOnServer } from '@/lib/finishCall';
import { closeUnanswered, INCOMING_LIMIT_MS, RING_LIMIT_MS } from '@/lib/ringLimit';
import { watchShare } from '@/lib/shareWatch';
import { ensureRealtimeAuth } from '@/lib/realtimeAuth';
import { playCallEvent, playIncomingCall, playRingback, stopSounds } from '@/lib/sounds';
import { keepScreenAwake, releaseScreenAwake } from '@/lib/wakeLock';
import {
  answerCall,
  endCall as endCallRpc,
  fetchCallStatus,
  missCall,
  fetchMyActiveCall,
  fetchSettings,
  startCall as startCallRpc,
  updateCall,
} from '@/services/api';
import type { Call, CallType } from '@/types/types';
import { useAuth } from './AuthContext';
import { DEFAULT_ICE, iceServersForCall, loadIceServers } from '@/lib/iceServers';
import { SCREEN_SHARE_CONSTRAINTS } from '@/lib/screenShare';

export type CallPhase = 'idle' | 'outgoing' | 'incoming' | 'connecting' | 'active' | 'ended';

export interface RemotePeer {
  userId: string;
  stream: MediaStream | null;
  connection: RTCPeerConnection | null;
}

interface CallContextType {
  phase: CallPhase;
  call: Call | null;
  callType: CallType;
  localStream: MediaStream | null;
  peers: RemotePeer[];
  muted: boolean;
  cameraOff: boolean;
  /** Peer's camera state, signalled over the call channel. */
  remoteCameraOff: boolean;
  error: string | null;
  elapsed: number;
  startCall: (
    conversationId: string,
    type: CallType,
    options?: { muted?: boolean },
  ) => Promise<void>;
  /** Microphone state chosen before the call starts. */
  preCallMuted: boolean;
  setPreCallMuted: (muted: boolean) => void;
  acceptCall: () => Promise<void>;
  declineCall: () => Promise<void>;
  endCall: () => Promise<void>;
  toggleMute: () => void;
  toggleCamera: () => void;
  switchCamera: () => Promise<void>;
  toggleVideoMode: () => Promise<void>;
  cameraStarting: boolean;
  cameraError: string | null;
  clearCameraError: () => void;
  sharing: boolean;
  /** The other person is sharing their screen, in a voice or a video call. */
  remoteSharing: boolean;
  toggleScreenShare: () => Promise<void>;
  videoRequested: boolean;
  acceptVideoRequest: () => Promise<void>;
  dismissVideoRequest: () => void;
  /** Short authentication string both sides can read aloud to confirm no interception. */
  safetyCode: string;
}

const CallContext = createContext<CallContextType | undefined>(undefined);

interface SignalPayload {
  kind: 'join' | 'offer' | 'answer' | 'ice' | 'leave' | 'mode';
  from: string;
  to?: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
  mode?: CallType;
}


// getUserMedia rejects with a DOMException whose message is not user-facing.
// Map the cases the user can actually act on, and keep the audio call alive.
function describeCameraError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Camera permission was denied. Allow camera access in your browser settings, then try again.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'No camera was found on this device.';
  }
  if (name === 'NotReadableError' || name === 'AbortError') {
    return 'The camera is already in use by another app. Close it and try again.';
  }
  return 'Could not start the camera. Your audio call is still connected.';
}

export function CallProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [phase, setPhase] = useState<CallPhase>('idle');
  const [call, setCall] = useState<Call | null>(null);
  const [callType, setCallType] = useState<CallType>('audio');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [peers, setPeers] = useState<RemotePeer[]>([]);
  const sinksRef = useRef<Set<string>>(new Set());
  const [muted, setMuted] = useState(false);
  const [preCallMuted, setPreCallMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [remoteCameraOff, setRemoteCameraOff] = useState(false);
  const [remoteSharing, setRemoteSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const clearCameraError = useCallback(() => setCameraError(null), []);
  const [elapsed, setElapsed] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [videoRequested, setVideoRequested] = useState(false);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const connectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const streamsRef = useRef<Map<string, MediaStream>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const iceServersRef = useRef<RTCIceServer[]>(DEFAULT_ICE);
  const callRef = useRef<Call | null>(null);
  const phaseRef = useRef<CallPhase>('idle');
  const screenTrackRef = useRef<MediaStreamTrack | null>(null);
  const [safetyCode, setSafetyCode] = useState('');

  const setPhaseSafe = (next: CallPhase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  useEffect(() => {
    void loadIceServers().then((servers) => {
      iceServersRef.current = servers;
    });
  }, []);

  useEffect(() => {
    if (phase !== 'active') return;
    const timer = window.setInterval(() => setElapsed((v) => v + 1), 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  const syncPeers = useCallback(() => {
    setPeers(
      Array.from(connectionsRef.current.keys()).map((userId) => ({
        userId,
        stream: streamsRef.current.get(userId) ?? null,
        connection: connectionsRef.current.get(userId) ?? null,
      })),
    );
  }, []);

  const sendSignal = useCallback((payload: SignalPayload) => {
    channelRef.current?.send({ type: 'broadcast', event: 'signal', payload });
  }, []);

  const closePeer = useCallback(
    (userId: string) => {
      connectionsRef.current.get(userId)?.close();
      connectionsRef.current.delete(userId);
      streamsRef.current.delete(userId);
      syncPeers();
    },
    [syncPeers],
  );

  // Both descriptions must be set before the two certificates are known.
  const refreshSafetyCode = useCallback(async (pc: RTCPeerConnection) => {
    const local = pc.localDescription?.sdp;
    const remote = pc.remoteDescription?.sdp;
    if (!local || !remote) return;
    const code = await computeCallSafetyCode(local, remote);
    if (code) setSafetyCode(code);
  }, []);

  const createPeer = useCallback(
    (peerId: string) => {
      const existing = connectionsRef.current.get(peerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers: iceServersRef.current });
      connectionsRef.current.set(peerId, pc);

      localStreamRef.current?.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current as MediaStream);
      });

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal({ kind: 'ice', from: user?.id ?? '', to: peerId, candidate: event.candidate.toJSON() });
        }
      };

      pc.ontrack = (event) => {
        const current = streamsRef.current.get(peerId);
        const target = current ?? event.streams[0] ?? new MediaStream();
        // Keep one stream object per peer so the <video> element retains its
        // srcObject and simply gains the new track.
        if (!target.getTracks().includes(event.track)) target.addTrack(event.track);
        streamsRef.current.set(peerId, target);
        syncPeers();
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setPhaseSafe('active');
        }
        if (pc.connectionState === 'failed') {
          // ICE restart keeps the call alive when the network path changes.
          pc.restartIce();
        }
        if (pc.connectionState === 'closed') closePeer(peerId);
      };

      syncPeers();
      return pc;
    },
    [closePeer, sendSignal, syncPeers, user?.id],
  );

  const handleSignal = useCallback(
    async (payload: SignalPayload) => {
      if (!user || payload.from === user.id) return;
      if (payload.to && payload.to !== user.id) return;

      if (payload.kind === 'join') {
        const pc = createPeer(payload.from);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sendSignal({ kind: 'offer', from: user.id, to: payload.from, sdp: offer });
        return;
      }

      if (payload.kind === 'offer' && payload.sdp) {
        const pc = createPeer(payload.from);
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        void refreshSafetyCode(pc);
        sendSignal({ kind: 'answer', from: user.id, to: payload.from, sdp: answer });
        return;
      }

      if (payload.kind === 'answer' && payload.sdp) {
        const pc = connectionsRef.current.get(payload.from);
        if (pc && pc.signalingState !== 'stable') {
          await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
          void refreshSafetyCode(pc);
        }
        return;
      }

      if (payload.kind === 'mode' && payload.mode) {
        setCallType(payload.mode);
        // The other side turned their camera on. Ask this device to do the same
        // so both live streams appear without a refresh.
        if (payload.mode === 'video') {
          // They just turned their camera on, so any stale "off" flag from an
          // earlier cycle must be cleared or the video stays hidden.
          setRemoteCameraOff(false);
          if (!localStreamRef.current?.getVideoTracks().length) setVideoRequested(true);
        }
        return;
      }

      if (payload.kind === 'ice' && payload.candidate) {
        const pc = connectionsRef.current.get(payload.from);
        if (pc) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
          } catch (err) {
            console.warn('ice candidate rejected', err);
          }
        }
        return;
      }

      if (payload.kind === 'leave') closePeer(payload.from);
    },
    [closePeer, createPeer, sendSignal, user],
  );

  // Keep one detached <audio> per remote peer, owned by the provider rather than
  // the call screen, so audio survives navigation and backgrounding.
  useEffect(() => {
    const live = new Set(peers.map((p) => p.userId));
    for (const peer of peers) {
      if (peer.stream) attachRemoteStream(peer.userId, peer.stream);
      else detachRemoteStream(peer.userId);
    }
    for (const id of sinksRef.current) {
      if (!live.has(id)) detachRemoteStream(id);
    }
    sinksRef.current = live;
  }, [peers]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      // Returning to the app restores the full call UI. Leaving the system PiP
      // window open would show the same video twice, once over the call screen.
      void exitPipIfActive();
      resumeRemoteAudio();
    };
    const onPageShow = () => resumeRemoteAudio();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('focus', onPageShow);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('focus', onPageShow);
    };
  }, []);

  // A MediaSession keeps the audio session alive when the app is backgrounded or
  // the screen locks, and gives the OS a call entry to resume from.
  useEffect(() => {
    if (phase !== 'active' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: callType === 'video' ? 'Video call' : 'Audio call',
        artist: 'Mesta Chat',
      });
      navigator.mediaSession.playbackState = 'playing';
    } catch {
      // MediaSession is optional; ignore unsupported metadata.
    }
    return () => {
      try {
        navigator.mediaSession.metadata = null;
        navigator.mediaSession.playbackState = 'none';
      } catch {
        // ignore
      }
    };
  }, [phase, callType]);

  // A sleeping display is what actually kills remote audio on Android: the page
  // goes hidden, Chrome suspends its media pipeline, and a WebRTC stream in a
  // detached <audio> is not a media-session source the OS will keep feeding.
  // Holding a screen wake lock keeps the page visible for the whole call.
  useEffect(() => {
    if (phase !== 'active' && phase !== 'connecting') return;
    void keepScreenAwake();
    return () => releaseScreenAwake();
  }, [phase]);

  const cleanup = useCallback(async () => {
    detachAll();
    connectionsRef.current.forEach((pc) => pc.close());
    connectionsRef.current.clear();
    streamsRef.current.clear();
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    setLocalStream(null);
    setPeers([]);
    setMuted(false);
    setCameraOff(false);
    setRemoteCameraOff(false);
    setRemoteSharing(false);
    setElapsed(0);
    screenTrackRef.current?.stop();
    screenTrackRef.current = null;
    setSharing(false);
    if (channelRef.current) {
      await supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }
  }, []);

  const joinChannel = useCallback(
    async (callId: string) => {
      if (channelRef.current) await supabase.removeChannel(channelRef.current);
      iceServersRef.current = await iceServersForCall(iceServersRef.current);
      // Private channel: Realtime checks realtime.messages RLS, so only the
      // participants of this call can read or write its signaling.
      await ensureRealtimeAuth();
      const channel = supabase.channel(`call:${callId}`, {
        config: { private: true, broadcast: { self: false } },
      });
      channel.on('broadcast', { event: 'signal' }, ({ payload }) => {
        void handleSignal(payload as SignalPayload);
      });
      // A disabled video track keeps sending black frames, so the receiver
      // cannot tell "camera off" from "camera on but dark" by inspecting the
      // stream. The sender has to say so explicitly.
      channel.on('broadcast', { event: 'camera' }, ({ payload }) => {
        setRemoteCameraOff(Boolean((payload as { off?: boolean })?.off));
      });
      // A shared screen travels as an ordinary video track. Without this the
      // receiver hides it in a voice call, or while the sender's camera is off.
      channel.on('broadcast', { event: 'screen' }, ({ payload }) => {
        setRemoteSharing(Boolean((payload as { on?: boolean })?.on));
      });
      channel.on('broadcast', { event: 'ended' }, () => {
        setPhaseSafe('ended');
        void cleanup();
        window.setTimeout(() => setPhaseSafe('idle'), 900);
      });
      await new Promise<void>((resolve) => {
        channel.subscribe((status) => {
          if (status === 'SUBSCRIBED') resolve();
        });
      });
      channelRef.current = channel;
    },
    [cleanup, handleSignal],
  );

  const acquireMedia = useCallback(async (type: CallType, startMuted = false) => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: type === 'video' ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false,
    });
    // Muting disables the track; it never stops it. A stopped track cannot be
    // re-enabled and would make the call look like it was declined.
    if (startMuted) {
      stream.getAudioTracks().forEach((track) => {
        track.enabled = false;
      });
    }
    localStreamRef.current = stream;
    setLocalStream(stream);
    setMuted(startMuted);
    return stream;
  }, []);

  const startCall = useCallback(
    async (conversationId: string, type: CallType, options?: { muted?: boolean }) => {
      if (!user) return;
      if (phaseRef.current !== 'idle') return;
      setError(null);
      try {
        const row = await startCallRpc(conversationId, type);
        callRef.current = row;
        setCall(row);
        setCallType(type);
        setPhaseSafe('outgoing');
        void notifyCategory('call', { conversationId, callId: row.id });
        await acquireMedia(type, options?.muted ?? preCallMuted);
        await joinChannel(row.id);
        sendSignal({ kind: 'join', from: user.id });
        window.setTimeout(() => {
          if (phaseRef.current === 'outgoing') setPhaseSafe('connecting');
        }, 1500);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not start the call.');
        setPhaseSafe('idle');
        await cleanup();
      }
    },
    [acquireMedia, cleanup, joinChannel, preCallMuted, sendSignal, user],
  );

  const acceptCall = useCallback(async () => {
    const active = callRef.current;
    if (!active || !user) return;
    setError(null);
    try {
      await acquireMedia(active.call_type, preCallMuted);
      await joinChannel(active.id);
      sendSignal({ kind: 'join', from: user.id });
      await answerCall(active.id);
      setPhaseSafe('connecting');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join the call.');
      await declineCallInternal();
    }
  }, [acquireMedia, joinChannel, sendSignal, user]);

  const declineCallInternal = async () => {
    const active = callRef.current;
    if (active) {
      const endedAt = new Date().toISOString();
      void finishOnServer(() => updateCall(active.id, { status: 'declined', ended_at: endedAt }));
    }
    callRef.current = null;
    setCall(null);
    setPhaseSafe('idle');
    await cleanup();
  };

  const declineCall = useCallback(async () => {
    await declineCallInternal();
  }, [cleanup]);

  const finishCall = useCallback(async (save: (id: string) => Promise<unknown>) => {
    const active = callRef.current;
    // The shared screen stops with the tap, whatever the network does.
    const screen = screenTrackRef.current;
    screenTrackRef.current = null;
    screen?.stop();
    setSharing(false);
    if (active && user) {
      sendSignal({ kind: 'leave', from: user.id });
      void channelRef.current?.send({
        type: 'broadcast',
        event: 'ended',
        payload: { callId: active.id },
      });
      void finishOnServer(() => save(active.id));
    }
    callRef.current = null;
    setCall(null);
    setPhaseSafe('ended');
    // Give the broadcast a moment to flush before the channel is torn down.
    await new Promise((resolve) => window.setTimeout(resolve, 250));
    await cleanup();
    window.setTimeout(() => setPhaseSafe('idle'), 900);
  }, [cleanup, sendSignal, user]);

  const endCall = useCallback(() => finishCall(endCallRpc), [finishCall]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !muted;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });
    setMuted(next);
  }, [muted]);


  const renegotiate = useCallback(async () => {
    for (const [peerId, pc] of connectionsRef.current) {
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sendSignal({ kind: 'offer', from: user?.id ?? '', to: peerId, sdp: offer });
      } catch {
        // A peer that is still connecting will pick the track up on its own offer.
      }
    }
  }, [sendSignal, user?.id]);

  const switchCamera = useCallback(async () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const current = stream.getVideoTracks()[0];
    if (!current) return;
    const facing = current.getSettings().facingMode;
    const nextFacing = facing === 'environment' ? 'user' : 'environment';
    try {
      const fresh = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: nextFacing } },
        audio: false,
      });
      const track = fresh.getVideoTracks()[0];
      if (!track) return;
      // While sharing, the video sender carries the screen. The new camera is
      // picked up from the local stream when sharing stops.
      if (!screenTrackRef.current) {
        connectionsRef.current.forEach((pc) => {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (sender) void sender.replaceTrack(track);
        });
      }
      stream.removeTrack(current);
      current.stop();
      stream.addTrack(track);
      const next = new MediaStream(stream.getTracks());
      localStreamRef.current = next;
      setLocalStream(next);
      setCameraOff(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not switch camera.');
    }
  }, []);

  const toggleVideoMode = useCallback(async () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const hasVideo = stream.getVideoTracks().length > 0;

    if (hasVideo) {
      // A shared screen keeps its sender; only the camera goes away.
      if (!screenTrackRef.current) {
        connectionsRef.current.forEach((pc) => {
          pc.getSenders().forEach((sender) => {
            if (sender.track?.kind === 'video') void pc.removeTrack(sender);
          });
        });
      }
      stream.getVideoTracks().forEach((track) => {
        stream.removeTrack(track);
        track.stop();
      });
      const next = new MediaStream(stream.getTracks());
      localStreamRef.current = next;
      setLocalStream(next);
      setCallType('audio');
      setCameraOff(false);
      sendSignal({ kind: 'mode', from: user?.id ?? '', mode: 'audio' });
      channelRef.current?.send({ type: 'broadcast', event: 'camera', payload: { off: true } });
      await renegotiate();
      return;
    }

    setCameraStarting(true);
    setCameraError(null);
    try {
      const fresh = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false,
      });
      const track = fresh.getVideoTracks()[0];
      // A track that is missing or already ended cannot carry frames, so it must
      // never be promoted to a video call.
      if (!track || track.readyState !== 'live') {
        track?.stop();
        throw new Error('no-usable-track');
      }
      stream.addTrack(track);
      connectionsRef.current.forEach((pc) => {
        if (screenTrackRef.current) return;
        const existing = pc
          .getTransceivers()
          .find((t) => t.receiver.track?.kind === 'video' || t.sender.track?.kind === 'video');
        if (existing) {
          existing.direction = 'sendrecv';
          void existing.sender.replaceTrack(track);
        } else {
          pc.addTrack(track, stream);
        }
      });
      const next = new MediaStream(stream.getTracks());
      localStreamRef.current = next;
      setLocalStream(next);
      await renegotiate();
      // Only after the track is live and negotiation has run is the call
      // genuinely a video call. The audio track was never touched.
      setCallType('video');
      setCameraOff(false);
      sendSignal({ kind: 'mode', from: user?.id ?? '', mode: 'video' });
      channelRef.current?.send({ type: 'broadcast', event: 'camera', payload: { off: false } });
    } catch (err) {
      setCameraError(describeCameraError(err));
    } finally {
      setCameraStarting(false);
    }
  }, [renegotiate, sendSignal, user?.id]);

  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    // In an audio call there is no video track to flip. The camera button has to
    // run the real upgrade, otherwise it only changes its own icon while the
    // remote participant never receives a video track.
    if (stream.getVideoTracks().length === 0) {
      void toggleVideoMode();
      return;
    }
    const next = !cameraOff;
    stream.getVideoTracks().forEach((track) => {
      track.enabled = !next;
    });
    setCameraOff(next);
    channelRef.current?.send({ type: 'broadcast', event: 'camera', payload: { off: next } });
  }, [cameraOff, toggleVideoMode]);

  const acceptVideoRequest = useCallback(async () => {
    if (localStreamRef.current?.getVideoTracks().length) {
      setVideoRequested(false);
      return;
    }
    await toggleVideoMode();
    // Only dismiss the banner if the video track was actually acquired
    if (localStreamRef.current?.getVideoTracks().length) {
      setVideoRequested(false);
    }
  }, [toggleVideoMode]);

  const dismissVideoRequest = useCallback(() => setVideoRequested(false), []);

  const stopScreenShare = useCallback(async () => {
    const track = screenTrackRef.current;
    if (!track) return;
    screenTrackRef.current = null;
    const camera = localStreamRef.current?.getVideoTracks()[0] ?? null;
    connectionsRef.current.forEach((pc) => {
      const sender = pc.getSenders().find((s) => s.track === track);
      if (!sender) return;
      if (camera) void sender.replaceTrack(camera);
      else void pc.removeTrack(sender);
    });
    track.stop();
    setSharing(false);
    channelRef.current?.send({ type: 'broadcast', event: 'screen', payload: { on: false } });
    if (!camera) await renegotiate();
  }, [renegotiate]);

  const toggleScreenShare = useCallback(async () => {
    if (screenTrackRef.current) {
      await stopScreenShare();
      return;
    }
    if (!canShareScreen()) {
      setError('Screen sharing is available on desktop browsers only.');
      return;
    }
    try {
      const display = await navigator.mediaDevices.getDisplayMedia(SCREEN_SHARE_CONSTRAINTS);
      const track = display.getVideoTracks()[0];
      if (!track) return;
      // The call can end while the system is still asking what to share.
      if (phaseRef.current !== 'active' && phaseRef.current !== 'connecting') {
        display.getTracks().forEach((item) => item.stop());
        return;
      }
      screenTrackRef.current = track;
      track.onended = () => {
        void stopScreenShare();
      };
      let replaced = false;
      connectionsRef.current.forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          void sender.replaceTrack(track);
          replaced = true;
        } else {
          pc.addTrack(track, display);
        }
      });
      setSharing(true);
      channelRef.current?.send({ type: 'broadcast', event: 'screen', payload: { on: true } });
      if (!replaced) await renegotiate();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Screen sharing was cancelled.');
    }
  }, [renegotiate, stopScreenShare]);

  useEffect(() => {
    reportCall('direct', phase === 'active' || phase === 'connecting' || phase === 'outgoing');
    return () => reportCall('direct', false);
  }, [phase]);

  // The end of the call normally arrives live. While the screen is shared, ask
  // for it as well: a missed event must not leave the screen on show.
  useEffect(() => {
    const id = call?.id;
    if (!sharing || !id) return;
    const timer = window.setInterval(() => {
      void supabase
        .from('calls')
        .select('status')
        .eq('id', id)
        .maybeSingle()
        .then(({ data }) => {
          if (!data || data.status === 'active' || data.status === 'ringing') return;
          if (callRef.current?.id !== id) return;
          callRef.current = null;
          setCall(null);
          setPhaseSafe('ended');
          void cleanup();
          window.setTimeout(() => setPhaseSafe('idle'), 900);
        });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [sharing, call?.id, cleanup]);

  // The network dropped, or the other phone died without hanging up.
  useEffect(() => {
    if (!sharing) return;
    return watchShare(
      () => Array.from(connectionsRef.current.values()).some((pc) => pc.connectionState === 'connected'),
      () => void stopScreenShare(),
      { wasConnected: true },
    );
  }, [sharing, stopScreenShare]);

  // Ringtone for the receiver, ringback for the caller. Both stop the moment
  // the call is answered, declined, cancelled or disconnected.
  const calling =
    (phase === 'outgoing' || phase === 'connecting') &&
    call?.initiator_id === user?.id &&
    call?.status === 'ringing';
  useEffect(() => {
    if (phase === 'incoming') playIncomingCall();
    else if (calling) playRingback();
    else stopSounds();
    return () => stopSounds();
  }, [phase === 'incoming', calling]);

  // Nobody answers: the call ends by itself and is listed as missed.
  const ringingId = phase === 'incoming' || calling ? call?.id : undefined;
  useEffect(() => {
    if (!ringingId) return;
    const timer = window.setTimeout(() => {
      void closeUnanswered(
        () => missCall(ringingId),
        () => fetchCallStatus(ringingId),
      ).then((result) => {
        if (result === 'answered' || callRef.current?.id !== ringingId) return;
        if (phaseRef.current === 'active') return;
        void finishCall(missCall);
      });
    }, calling ? RING_LIMIT_MS : INCOMING_LIMIT_MS);
    return () => window.clearTimeout(timer);
  }, [ringingId, calling, finishCall]);

  // One-shot cues on lifecycle transitions. The ref makes each transition fire
  // exactly once, so re-renders and duplicate Realtime events cannot repeat it.
  const prevPhaseRef = useRef<CallPhase>('idle');
  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = phase;
    if (prev === phase) return;
    if (phase === 'active' && (prev === 'connecting' || prev === 'outgoing' || prev === 'incoming')) {
      playCallEvent('accepted');
    } else if (phase === 'ended' && prev !== 'idle') {
      playCallEvent('ended');
    }
  }, [phase]);

  // Incoming call detection and session restore.
  //
  // Isolation is enforced twice: the realtime subscription is filtered to rows
  // whose callee_id is this account (direct calls) or null (group calls, which
  // RLS already limits to conversations this account belongs to). A direct call
  // can therefore never reach a third party, even if they share a conversation.
  useEffect(() => {
    if (!user) return;

    // Restore a call that was still live when this device was closed, refreshed
    // or backgrounded. my_active_call() is participant-scoped on the server.
    void (async () => {
      const staleBefore = new Date(Date.now() - 60_000).toISOString();
      await supabase
        .from('calls')
        .update({ status: 'missed' })
        .eq('status', 'ringing')
        .lt('started_at', staleBefore);

      const row = await fetchMyActiveCall();
      if (!row || phaseRef.current !== 'idle') return;
      callRef.current = row;
      setCall(row);
      setCallType(row.call_type);

      if (row.status === 'active') {
        // The call is still running. Rejoin signalling and renegotiate with
        // whoever is still connected instead of creating a second session.
        setPhaseSafe('connecting');
        try {
          await acquireMedia(row.call_type);
          await joinChannel(row.id);
          sendSignal({ kind: 'join', from: user.id });
        } catch {
          setPhaseSafe('active');
        }
      } else if (row.initiator_id === user.id) {
        setPhaseSafe('outgoing');
      } else {
        setPhaseSafe('incoming');
      }
    })();

    const ring = (row: Call) => {
      if (row.initiator_id === user.id) return;
      if (phaseRef.current !== 'idle') return;
      callRef.current = row;
      setCall(row);
      setCallType(row.call_type);
      setPhaseSafe('incoming');
    };

    const channel = supabase
      .channel('incoming-calls')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'calls',
          filter: `callee_id=eq.${user.id}`,
        },
        (payload) => ring(payload.new as Call),
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'calls', filter: 'callee_id=is.null' },
        (payload) => ring(payload.new as Call),
      )
      .on('broadcast', { event: 'ended' }, () => {
        setPhaseSafe('ended');
        void cleanup();
        window.setTimeout(() => setPhaseSafe('idle'), 900);
      })
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'calls' },
        (payload) => {
          const row = payload.new as Call;
          if (callRef.current?.id !== row.id) return;

          if (row.status === 'active') {
            // The other side answered: promote the caller out of ringing.
            if (phaseRef.current === 'outgoing' || phaseRef.current === 'connecting') {
              setPhaseSafe('active');
            }
            return;
          }

          if (row.status !== 'ended' && row.status !== 'declined' && row.status !== 'missed') return;
          callRef.current = null;
          setCall(null);
          setPhaseSafe('ended');
          void cleanup();
          window.setTimeout(() => setPhaseSafe('idle'), 900);
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user]);

  // Recover the media path when the tab returns to the foreground or the
  // network comes back. Existing PeerConnections are reused and ICE is
  // restarted; a second call session is never created.
  useEffect(() => {
    if (!user) return;
    const recover = () => {
      if (phaseRef.current !== 'active' && phaseRef.current !== 'connecting') return;
      if (!channelRef.current) return;
      const broken =
        connectionsRef.current.size === 0 ||
        Array.from(connectionsRef.current.values()).some((pc) => pc.connectionState !== 'connected');
      connectionsRef.current.forEach((pc) => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          pc.restartIce();
        }
      });
      if (broken) sendSignal({ kind: 'join', from: user.id });
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') recover();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', recover);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', recover);
    };
  }, [sendSignal, user]);

  useEffect(() => {
    return () => {
      void cleanup();
    };
  }, [cleanup]);

  return (
    <CallContext.Provider
      value={{
        phase,
        call,
        callType,
        localStream,
        peers,
        muted,
        cameraOff,
        remoteCameraOff,
        error,
        elapsed,
        startCall,
        preCallMuted,
        setPreCallMuted,
        acceptCall,
        declineCall,
        endCall,
        toggleMute,
        toggleCamera,
        switchCamera,
        toggleVideoMode,
        cameraStarting,
        cameraError,
        clearCameraError,
        sharing,
        remoteSharing,
        toggleScreenShare,
        videoRequested,
        acceptVideoRequest,
        dismissVideoRequest,
        safetyCode,
      }}
    >
      {children}
    </CallContext.Provider>
  );
}

export function useCall() {
  const context = useContext(CallContext);
  if (!context) throw new Error('useCall must be used within CallProvider');
  return context;
}
