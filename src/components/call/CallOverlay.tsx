import { useBackCloses } from '@/hooks/useBackCloses';
import { useAndroidCallWindow } from '@/hooks/useAndroidCallWindow';
import {
  AlertCircle,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneOff,
  ScreenShare,
  ScreenShareOff,
  SwitchCamera,
  Video,
  VideoOff,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CallStage } from '@/components/call/CallStage';
import { FloatingCall } from '@/components/call/FloatingCall';
import { PipCallView } from '@/components/call/PipCallView';
import type { StageVideoItem } from '@/components/call/StageVideoSurface';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useCall } from '@/contexts/CallContext';
import { callRoomPath, shouldAutoFloat, useIsOnCallScreen } from '@/hooks/useCallScreenPresence';
import { initRouteForCall } from '@/lib/callAudio';
import { canShareScreen } from '@/lib/capabilities';
import { cn } from '@/lib/utils';
import { fetchMembers } from '@/services/api';

const MESTA_MARK = '/brand/mesta-mark.png';

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export function CallOverlay() {
  const {
    cameraError,
    clearCameraError,
    cameraStarting,
    phase,
    call,
    callType,
    localStream,
    peers,
    muted,
    cameraOff,
    remoteCameraOff: signalledCameraOff,
    error,
    elapsed,
    acceptCall,
    declineCall,
    endCall,
    toggleMute,
    toggleCamera,
    switchCamera,
    toggleVideoMode,
    sharing,
    remoteSharing,
    toggleScreenShare,
    videoRequested,
    acceptVideoRequest,
    dismissVideoRequest,
    safetyCode,
  } = useCall();
  const [manualMinimized, setManualMinimized] = useState(false);
  const navigate = useNavigate();
  const [stagePrimaryId, setStagePrimaryId] = useState<string | null>(null);

  // Navigating away from the call's chat room floats the call automatically;
  // coming back restores the full interface. No Minimize press required.
  const onCallScreen = useIsOnCallScreen(call?.conversation_id);
  useEffect(() => {
    if (onCallScreen) setManualMinimized(false);
  }, [onCallScreen]);
  const inSmallWindow = useAndroidCallWindow(phase === 'active' || phase === 'connecting' || phase === 'outgoing');
  const minimized = !inSmallWindow && (manualMinimized || shouldAutoFloat(phase, onCallScreen));
  // Back shrinks a running call. A ringing one stays until it is answered.
  useBackCloses(phase !== 'idle' && !minimized && !inSmallWindow, () => {
    if (phase !== 'incoming' && phase !== 'ended') setManualMinimized(true);
  });


  const callId = call?.id;
  useEffect(() => {
    if (!callId) return;
    let active = true;
    // Output routing is automatic: video calls use the loudspeaker, voice calls
    // the earpiece. There is no manual speaker toggle in the call UI.
    void initRouteForCall(callType === 'video');
    return () => {
      active = false;
    };
  }, [callId, callType]);

  const { user, profile } = useAuth();
  const [peer, setPeer] = useState<{ name: string; avatar: string | null } | null>(null);

  useEffect(() => {
    const conversationId = call?.conversation_id;
    if (!conversationId || !user) return;
    let active = true;
    fetchMembers(conversationId)
      .then((rows) => {
        if (!active) return;
        const other = rows.find((row) => row.user_id !== user.id);
        const person = other?.profile;
        if (!person) return;
        setPeer({
          name: person.display_name || person.username || 'MestaChat user',
          avatar: person.avatar_url ?? null,
        });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [call?.conversation_id, user]);

  const isVideo = callType === 'video';

  if (phase === 'idle') return null;
  const remoteStream = peers.find((p) => p.stream)?.stream ?? null;
  const peerName = peer?.name ?? 'MestaChat user';
  const peerAvatar = peer?.avatar ?? null;
  const peerInitials = peerName
    .split(' ')
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const myName = profile?.display_name || profile?.username || 'You';
  const myAvatar = profile?.avatar_url ?? null;
  // The peer's camera state arrives over the call channel. Inspecting the
  // stream cannot work: a disabled track keeps delivering black frames, so
  // `enabled`/`muted` stay true and the tile renders as an unexplained void.
  const remoteCameraOff =
    !remoteStream ||
    remoteStream.getVideoTracks().length === 0 ||
    (signalledCameraOff && !remoteSharing);
  // A shared screen needs the video stage in a voice call too.
  const showStage = isVideo || remoteSharing;

  // Both participants stay mounted for the whole call. Swapping only changes
  // which one occupies the primary region, so no stream is ever re-created.
  const stageParticipants: StageVideoItem[] = [
    {
      id: 'remote',
      name: peerName,
      avatarUrl: peerAvatar,
      stream: remoteStream,
      cameraOff: remoteCameraOff,
      isScreen: remoteSharing,
    },
    {
      id: 'self',
      name: myName,
      avatarUrl: myAvatar,
      stream: localStream,
      cameraOff: cameraOff || !isVideo,
      isSelf: true,
    },
  ];

  if (inSmallWindow) {
    return <PipCallView item={stageParticipants[0]} status={phase === 'active' ? formatElapsed(elapsed) : 'Connecting…'} />;
  }

  if (minimized && (phase === 'active' || phase === 'connecting' || phase === 'outgoing')) {
    return (
      <FloatingCall
        isVideo={showStage}
        stream={remoteStream}
        muted={muted}
        remoteCameraOn={!remoteCameraOff}
        localCameraOn={!cameraOff}
        elapsed={elapsed}
        title={peerName}
        onExpand={() => {
          // Clearing the flag is not enough: the call also auto-floats whenever
          // the route is not its chat room, so Expand has to navigate there.
          setManualMinimized(false);
          const target = callRoomPath(call?.conversation_id);
          if (target) navigate(target);
        }}
        onToggleMute={toggleMute}
        onToggleCamera={toggleCamera}
        onEnd={endCall}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-[110] h-[100dvh] w-full overflow-hidden bg-call text-call-foreground">
      {/* Background video stage layer */}
      <div className="absolute inset-0 z-0">
        {showStage ? (
          <CallStage
            participants={stageParticipants}
            primaryId={stagePrimaryId}
            onPrimaryChange={setStagePrimaryId}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-4">
            <div className="flex h-28 w-28 items-center justify-center rounded-full border border-call-foreground/20 bg-call-foreground/5">
              <Phone className="h-10 w-10 text-call-foreground/70" />
            </div>
            <p className="text-sm text-call-foreground/70">
              {phase === 'active' ? 'Connected' : 'Connecting…'}
            </p>
          </div>
        )}
      </div>

      {/* Foreground UI controls and header layer */}
      <div
        className={cn(
          'pointer-events-none absolute inset-0 z-40 flex flex-col justify-between',
        )}
      >
      <div
        className={cn(
          'pointer-events-auto flex items-start justify-between gap-3 px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))] md:px-8',
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          {peerAvatar ? (
            <img
              src={peerAvatar}
              alt={peerName}
              className="h-14 w-14 shrink-0 rounded-full border-2 border-call-foreground/20 object-cover ring-1 ring-call-foreground/10"
            />
          ) : (
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-call-foreground/20 bg-call-foreground/15 text-lg font-bold text-call-foreground ring-1 ring-call-foreground/10">
              {peerInitials || 'M'}
            </span>
          )}
          <div className="min-w-0">
          <p className="ed-meta text-call-foreground/60">
            {phase === 'incoming'
              ? 'Incoming call'
              : phase === 'outgoing'
                ? 'Calling'
                : phase === 'connecting'
                  ? 'Connecting'
                  : phase === 'ended'
                    ? 'Call ended'
                    : 'In call'}
          </p>
          <p className="truncate font-serif text-2xl font-extrabold tracking-tight">{peerName}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-call-foreground/80">
              {isVideo ? 'Video call' : 'Voice call'}
            </span>
            <span className="text-call-foreground/40" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-semibold text-call-foreground/90">
              <Lock className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
              End-to-End Encrypted
            </span>
          </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {phase === 'active' && (
            <span className="rounded-full border-2 border-call-foreground/40 bg-call/60 px-3.5 py-1 text-xs font-bold tabular-nums text-call-foreground backdrop-blur-sm">
              {formatElapsed(elapsed)}
            </span>
          )}
          <img
            src={MESTA_MARK}
            alt="MestaChat"
            className="h-9 w-9 object-contain md:h-10 md:w-10"
          />
        </div>
      </div>

      <div className="flex-1" />

      {error && (
        <p className="mx-auto mb-2 max-w-md px-4 text-center text-sm text-call-foreground/80">{error}</p>
      )}

      {cameraError && (
        <div className="pointer-events-auto mx-4 mb-3 flex items-center justify-between gap-3 rounded-lg border border-destructive/50 bg-destructive/15 p-3 text-sm text-call-foreground">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 shrink-0 text-destructive" />
            <span>{cameraError}</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={clearCameraError}
            className="h-8 shrink-0 border border-call-foreground/30 text-xs text-call-foreground hover:bg-call-foreground/10"
          >
            Dismiss
          </Button>
        </div>
      )}

      {videoRequested && phase === 'active' && (
        <div className="pointer-events-auto mx-4 mb-3 flex flex-col gap-3 rounded-xl border-2 border-call-foreground/30 bg-call p-4 shadow-none md:flex-row md:items-center md:justify-between">
          <p className="text-sm font-medium text-call-foreground">
            {peerName} turned on their camera. Turn yours on to see each other.
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="ghost"
              disabled={cameraStarting}
              className="h-10 border-2 border-call-foreground/40 text-call-foreground hover:bg-call-foreground/10"
              onClick={dismissVideoRequest}
            >
              Not now
            </Button>
            <Button
              className="h-10 border-2 border-transparent font-medium"
              disabled={cameraStarting}
              onClick={() => void acceptVideoRequest()}
            >
              {cameraStarting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Starting camera…
                </>
              ) : (
                'Turn on camera'
              )}
            </Button>
          </div>
        </div>
      )}

      <div
        className={cn(
          'pointer-events-auto flex flex-wrap items-center justify-center gap-2 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3 md:gap-3',
        )}
      >
        {phase === 'incoming' ? (
          <>
            <Button
              onClick={declineCall}
              className="h-16 w-16 rounded-full border-2 border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/90"
              aria-label="Decline"
            >
              <PhoneOff className="h-7 w-7" strokeWidth={2.5} />
            </Button>
            <Button
              onClick={acceptCall}
              className="h-14 w-14 rounded-full border-2 border-accent bg-accent text-accent-foreground hover:bg-accent/90"
              aria-label="Accept"
            >
              <Phone className="h-6 w-6" strokeWidth={2.5} />
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="ghost"
              onClick={toggleMute}
              className={cn(
                'h-14 w-14 rounded-full border-2 border-call-foreground/50 bg-call text-call-foreground hover:bg-call-foreground/10',
                muted && 'bg-call-foreground/20 border-call-foreground/70',
              )}
              aria-label={muted ? 'Unmute' : 'Mute'}
            >
              {muted ? <MicOff className="h-6 w-6" strokeWidth={2.5} /> : <Mic className="h-6 w-6" strokeWidth={2.5} />}
            </Button>
            {isVideo && (
              <Button
                variant="ghost"
                onClick={toggleCamera}
                className={cn(
                  'h-14 w-14 rounded-full border-2 border-call-foreground/50 bg-call text-call-foreground hover:bg-call-foreground/10',
                  cameraOff && 'bg-call-foreground/20 border-call-foreground/70',
                )}
                aria-label={cameraOff ? 'Turn camera on' : 'Turn camera off'}
              >
                {cameraOff ? <VideoOff className="h-6 w-6" strokeWidth={2.5} /> : <Video className="h-6 w-6" strokeWidth={2.5} />}
              </Button>
            )}
            {phase === 'active' && isVideo && (
              <Button
                variant="ghost"
                onClick={() => void switchCamera()}
                className="h-12 w-12 rounded-full border-2 border-call-foreground/50 bg-call text-call-foreground hover:bg-call-foreground/10"
                aria-label="Switch camera"
              >
                <SwitchCamera className="h-6 w-6" strokeWidth={2.5} />
              </Button>
            )}
            {phase === 'active' && (
              <Button
                variant="ghost"
                onClick={() => void toggleVideoMode()}
                className="h-12 w-12 rounded-full border-2 border-call-foreground/50 bg-call text-call-foreground hover:bg-call-foreground/10"
                aria-label={isVideo ? 'Switch to voice call' : 'Switch to video call'}
              >
                {isVideo ? <Phone className="h-6 w-6" strokeWidth={2.5} /> : <Video className="h-6 w-6" strokeWidth={2.5} />}
              </Button>
            )}
            {phase === 'active' && canShareScreen() && (
              <Button
                variant="ghost"
                onClick={() => void toggleScreenShare()}
                className={cn(
                  'h-14 w-14 rounded-full border-2 border-call-foreground/50 bg-call text-call-foreground hover:bg-call-foreground/10',
                  sharing && 'bg-call-foreground/20 border-call-foreground/70',
                )}
                aria-label={sharing ? 'Stop sharing screen' : 'Share screen'}
              >
                {sharing ? (
                  <ScreenShareOff className="h-6 w-6" strokeWidth={2.5} />
                ) : (
                  <ScreenShare className="h-6 w-6" strokeWidth={2.5} />
                )}
              </Button>
            )}
            {phase === 'active' && (
              <Button
                variant="ghost"
                onClick={() => setManualMinimized(true)}
                className="h-12 w-12 rounded-full border-2 border-call-foreground/50 bg-call text-call-foreground hover:bg-call-foreground/10"
                aria-label="Minimize call"
              >
                <Minimize2 className="h-6 w-6" strokeWidth={2.5} />
              </Button>
            )}
            <Button
              onClick={endCall}
              className="h-16 w-16 rounded-full border-2 border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/90"
              aria-label="End call"
            >
              <PhoneOff className="h-7 w-7" strokeWidth={2.5} />
            </Button>
          </>
        )}
      </div>

      {call && (
        <div className="space-y-1 pb-4 text-center">
          {safetyCode && (
            <p className="text-[11px] text-call-foreground/60">
              Security code{' '}
              <span className="font-mono tracking-[0.2em] text-call-foreground/90">{safetyCode}</span>
            </p>
          )}
          <p className="text-[11px] text-call-foreground/40">
            Media is protected by WebRTC DTLS-SRTP encryption
          </p>
        </div>
      )}
      </div>
    </div>
  );
}
