import { useBackCloses } from '@/hooks/useBackCloses';
import { useAndroidCallWindow } from '@/hooks/useAndroidCallWindow';
import { BellRing, Mic, MicOff, Minimize2, PhoneOff, Pin, ScreenShare, ScreenShareOff, Users, Video, VideoOff, Volume2, VolumeX, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CallStage } from '@/components/call/CallStage';
import { FloatingCall } from '@/components/call/FloatingCall';
import { PipCallView } from '@/components/call/PipCallView';
import { GroupDesktopStage } from '@/components/call/GroupDesktopStage';
import { GroupVideoGrid, type GridParticipant } from '@/components/call/GroupVideoGrid';
import { SpeakerRing, SpeakingBars } from '@/components/call/SpeakerRing';
import type { StageVideoItem } from '@/components/call/StageVideoSurface';
import { Button } from '@/components/ui/button';
import { useGroupCall } from '@/contexts/GroupCallContext';
import { supabase } from '@/db/supabase';
import { callRoomPath, shouldAutoFloat, useIsOnCallScreen } from '@/hooks/useCallScreenPresence';
import { attachRemoteStream, detachRemoteStream, setRemoteMuted } from '@/lib/callAudio';
import { gridColumns, layoutMode, shouldScroll } from '@/lib/callLayout';
import { DESKTOP_MIN_WIDTH } from '@/lib/callStage';
import type { GroupParticipant } from '@/lib/groupCall';
import { pingMember } from '@/lib/push';
import { cn } from '@/lib/utils';
import { avatarUrl } from '@/services/storage';

function useViewportWidth(): number {
  const [width, setWidth] = useState(() =>
    typeof window === 'undefined' ? 1024 : window.innerWidth,
  );
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);
  return width;
}

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function initials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

/**
 * The media surface for one participant.
 *
 * The <video> element is mounted whenever a stream exists — even when the
 * camera is off — because that element is also the only audio sink for a remote
 * peer. Rendering it conditionally on `videoEnabled` silently muted every
 * audio-only call. When video is off the element is covered by the avatar layer
 * instead of being unmounted.
 */
function TileMedia({
  participant,
  compact,
}: {
  participant: GroupParticipant;
  compact: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hasStream = Boolean(participant.stream);
  const showVideo = participant.videoEnabled && hasStream;

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;
    if (participant.stream) {
      element.srcObject = participant.stream;
      element.play().catch(() => {});
    }
    return () => {
      if (element) element.srcObject = null;
    };
  }, [participant.stream]);

  const avatar = avatarUrl(participant.avatarUrl, compact ? 96 : 240);

  return (
    <div className="absolute inset-0 bg-muted">
      {hasStream && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={cn(
            'h-full w-full object-cover transition-opacity duration-200',
            showVideo ? 'opacity-100' : 'opacity-0',
          )}
        />
      )}

      {!showVideo && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
          {avatar ? (
            <img
              src={avatar}
              alt=""
              className={cn(
                'rounded-full border border-border object-cover',
                compact ? 'h-10 w-10' : 'h-20 w-20 md:h-24 md:w-24',
              )}
            />
          ) : (
            <span
              className={cn(
                'flex items-center justify-center rounded-full bg-secondary font-semibold text-secondary-foreground',
                compact ? 'h-10 w-10 text-xs' : 'h-20 w-20 text-xl md:h-24 md:w-24 md:text-2xl',
              )}
            >
              {initials(participant.displayName)}
            </span>
          )}
          {!compact && (
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              {participant.videoEnabled ? (
                'Connecting video…'
              ) : (
                <>
                  <VideoOff className="h-3 w-3 shrink-0" aria-hidden="true" />
                  Camera is off
                </>
              )}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function StatusBadges({ participant }: { participant: GroupParticipant }) {
  return (
    <>
      {participant.status === 'reconnecting' && (
        <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-background/90 px-2 py-0.5 text-[10px] font-medium text-foreground">
          <WifiOff className="h-3 w-3" />
          Reconnecting
        </span>
      )}
    </>
  );
}

/** The large "teacher" tile: whoever is talking, else the first remote peer. */
function StageTile({
  participant,
  muted,
  onToggleMute,
  onPromote,
  pinned,
}: {
  participant: GroupParticipant;
  muted: boolean;
  onToggleMute: () => void;
  onPromote?: () => void;
  pinned?: boolean;
}) {
  return (
    <div
      className={cn(
        'relative h-full w-full overflow-hidden rounded-2xl border bg-card transition-colors duration-300',
        participant.speaking ? 'border-primary' : 'border-border',
      )}
    >
      <TileMedia participant={participant} compact={false} />
      <SpeakerRing active={participant.speaking} />
      <StatusBadges participant={participant} />

      {onPromote && !pinned && (
        <button
          type="button"
          onClick={onPromote}
          aria-label={`Pin ${participant.displayName}`}
          className="absolute left-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70"
        >
          <Pin className="h-3.5 w-3.5" />
        </button>
      )}
      {pinned && (
        <span className="absolute left-2 top-2 flex h-7 items-center gap-1 rounded-full bg-black/50 px-2 text-[10px] font-medium text-white">
          <Pin className="h-3 w-3" />
          Pinned
        </span>
      )}

      <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/70 to-transparent px-3 pb-2 pt-8">
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-white">
          {participant.displayName}
          {participant.isSelf && <span className="text-white/70"> (you)</span>}
        </span>
        <SpeakingBars active={participant.speaking} />
        {!participant.audioEnabled && (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/50">
            <MicOff className="h-3.5 w-3.5 text-white" />
          </span>
        )}
        {!participant.isSelf && (
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? `Unmute ${participant.displayName}` : `Mute ${participant.displayName}`}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>
    </div>
  );
}

/** Small tile in the student strip. */
function StripTile({
  participant,
  muted,
  onToggleMute,
  onPromote,
}: {
  participant: GroupParticipant;
  muted: boolean;
  onToggleMute: () => void;
  onPromote: () => void;
}) {
  return (
    <div
      className={cn(
        'relative h-20 w-28 shrink-0 overflow-hidden rounded-xl border bg-card transition-colors duration-300 md:h-24 md:w-36',
        participant.speaking ? 'border-primary' : 'border-border',
      )}
    >
      <button
        type="button"
        onClick={onPromote}
        aria-label={`Show ${participant.displayName} on the stage`}
        className="absolute inset-0 h-full w-full"
      >
        <TileMedia participant={participant} compact />
      </button>
      <SpeakerRing active={participant.speaking} />
      <StatusBadges participant={participant} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/70 to-transparent px-1.5 pb-1 pt-4">
        <span className="min-w-0 flex-1 truncate text-[10px] font-medium text-white">
          {participant.displayName}
        </span>
        <SpeakingBars active={participant.speaking} />
        {!participant.audioEnabled && <MicOff className="h-2.5 w-2.5 shrink-0 text-white" />}
      </div>
      {!participant.isSelf && (
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? `Unmute ${participant.displayName}` : `Mute ${participant.displayName}`}
          className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70"
        >
          {muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
        </button>
      )}
    </div>
  );
}

/**
 * Classroom-style group call surface.
 *
 * One large stage tile carries the active speaker (falling back to the first
 * remote participant, then to yourself), and everyone else sits in a
 * horizontally scrollable strip underneath. Audio-only calls use the same
 * layout with avatar tiles, so the screen never changes shape between call
 * types.
 */
export default function GroupCallOverlay() {
  const {
    phase,
    call,
    participants,
    members,
    endedReason,
    audioMuted,
    videoMuted,
    error,
    elapsed,
    isHost,
    leave,
    endForAll,
    toggleAudio,
    toggleVideo,
    toggleScreenShare,
    screenSharing,
    dismissEnded,
  } = useGroupCall();

  const [mutedPeers, setMutedPeers] = useState<Set<string>>(new Set());
  const [pinnedStage, setPinnedStage] = useState<string | null>(null);
  const [duoPrimaryId, setDuoPrimaryId] = useState<string | null>(null);
  const [pinged, setPinged] = useState<Record<string, number>>({});
  const [pingError, setPingError] = useState<string | null>(null);
  const [manualMinimized, setManualMinimized] = useState(false);
  const navigate = useNavigate();
  const [groupTitle, setGroupTitle] = useState<string>('');
  const viewportWidth = useViewportWidth();
  // Same rule as 1:1 calls: leaving the group's chat room floats the call,
  // returning restores the full grid with its pinned participant intact.
  const onCallScreen = useIsOnCallScreen(call?.conversation_id);
  useEffect(() => {
    if (onCallScreen) setManualMinimized(false);
  }, [onCallScreen]);
  const inSmallWindow = useAndroidCallWindow(phase === 'active' || phase === 'connecting');
  const minimized = !inSmallWindow && (manualMinimized || shouldAutoFloat(phase, onCallScreen));
  useBackCloses(phase !== 'idle' && !minimized && !inSmallWindow, () => {
    if (phase === 'active' || phase === 'connecting') setManualMinimized(true);
  });
  const groupSinkIdsRef = useRef<Set<string>>(new Set());

  // The call row carries no title, so the group name is read once per call.
  const callConversationId = call?.conversation_id;
  useEffect(() => {
    if (!callConversationId) {
      setGroupTitle('');
      return;
    }
    let active = true;
    void supabase
      .from('conversations')
      .select('title')
      .eq('id', callConversationId)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setGroupTitle(data?.title?.trim() ?? '');
      });
    return () => {
      active = false;
    };
  }, [callConversationId]);

  // Remote audio is owned by callAudio, not by this component. The overlay
  // unmounts when minimized and the whole tree unmounts when the app is
  // backgrounded; a React-rendered <audio> dies with it, which is why group
  // calls went silent on screen lock while 1:1 calls did not.
  useEffect(() => {
    const live = new Set<string>();
    for (const participant of participants) {
      if (participant.isSelf || !participant.stream) continue;
      live.add(participant.userId);
      attachRemoteStream(participant.userId, participant.stream);
      setRemoteMuted(participant.userId, mutedPeers.has(participant.userId));
    }
    for (const id of groupSinkIdsRef.current) {
      if (!live.has(id)) detachRemoteStream(id);
    }
    groupSinkIdsRef.current = live;
  }, [participants, mutedPeers]);

  useEffect(() => {
    const owned = groupSinkIdsRef.current;
    return () => {
      for (const id of owned) detachRemoteStream(id);
      owned.clear();
    };
  }, []);

  if (phase === 'idle' || !call) return null;

  if (phase === 'ended') {
    return (
      <div className="fixed inset-0 z-[110] flex items-center justify-center bg-background p-6">
        <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-lg">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <PhoneOff className="h-6 w-6 text-muted-foreground" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-balance">
            {endedReason ?? 'Conversation Ended'}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground text-pretty">
            {endedReason === 'You left the call.'
              ? 'You can rejoin from the group chat while the call is still running.'
              : 'The group call has finished for everyone.'}
          </p>
          <Button type="button" className="mt-5 w-full" onClick={dismissEnded}>
            Close
          </Button>
        </div>
      </div>
    );
  }

  // Minimizing only changes what is rendered. The overlay stays mounted, so the
  // peer connections, the local tracks and the remote audio sinks are untouched.
  if (inSmallWindow) {
    const live = (p: GroupParticipant) =>
      Boolean(p.stream?.getVideoTracks().some((track) => track.readyState === 'live' && !track.muted));
    const others = participants.filter((p) => !p.isSelf);
    const focus =
      others.find((p) => p.userId === pinnedStage) ?? others.find(live) ?? others[0] ?? participants[0];
    return (
      <PipCallView
        item={{
          id: focus?.userId ?? 'group',
          name: focus?.displayName ?? (groupTitle || 'Group call'),
          avatarUrl: avatarUrl(focus?.avatarUrl ?? null, 160),
          stream: focus?.stream ?? null,
          cameraOff: !focus || !live(focus),
          isSelf: focus?.isSelf,
        }}
        status={formatElapsed(elapsed)}
      />
    );
  }

  if (minimized) {
    const focus =
      (pinnedStage ? participants.find((p) => p.userId === pinnedStage) : undefined) ??
      participants.find((p) => !p.isSelf && p.stream) ??
      null;
    return (
      <FloatingCall
        isVideo={call.call_type === 'video'}
        stream={focus?.stream ?? null}
        muted={audioMuted}
        remoteCameraOn={focus?.videoEnabled ?? false}
        localCameraOn={!videoMuted}
        elapsed={elapsed}
        title={groupTitle || 'Group call'}
        onExpand={() => {
          setManualMinimized(false);
          const target = callRoomPath(call?.conversation_id);
          if (target) navigate(target);
        }}
        onToggleMute={toggleAudio}
        onToggleCamera={toggleVideo}
        onEnd={() => void leave()}
      />
    );
  }

  const togglePeerMute = (userId: string) => {
    setMutedPeers((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  const sendPing = async (userId: string) => {
    if (!call) return;
    setPingError(null);
    setPinged((prev) => ({ ...prev, [userId]: Date.now() }));
    const result = await pingMember(call.conversation_id, userId);
    if (!result.ok) {
      setPinged((prev) => {
        const next = { ...prev };
        delete next[userId];
        return next;
      });
      setPingError(result.error ?? 'The reminder could not be sent.');
    }
  };

  const count = participants.length;
  const pinned = pinnedStage ? participants.find((p) => p.userId === pinnedStage) : undefined;
  // The grid is deliberately not speaker-driven: promoting whoever talks would
  // reflow every tile each time someone clears their throat. The ring shows who
  // is speaking; only a manual pin changes the grid order. The desktop stage is
  // the exception — it has room for one face, so it follows the speaker there.
  const stage = pinned ?? participants.find((p) => !p.isSelf) ?? participants[0];
  const strip = participants.filter((p) => p.userId !== stage?.userId);
  const joinedIds = new Set(participants.map((p) => p.userId));
  const notJoined = members.filter((m) => !joinedIds.has(m.userId));

  // Stage first so the pinned or speaking tile leads the grid, then everyone
  // else in join order. The grid itself adapts to the participant count.
  const ordered = stage ? [stage, ...strip] : participants;
  const mode = layoutMode(count);
  const columns = gridColumns(count, viewportWidth);
  // Desktop gets the featured-stage layout. Tablet and mobile keep the grid
  // exactly as it is, which is why this is a width check and not a CSS class.
  const isDesktop = viewportWidth >= DESKTOP_MIN_WIDTH;
  // Inline template rather than a built class name: Tailwind cannot see
  // `grid-cols-${n}` and would purge it.
  const gridStyle: React.CSSProperties = {
    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
    // Without a floor, ten tiles in a fixed-height container shrink to stamps.
    // With it, the container scrolls instead.
    ...(shouldScroll(count, viewportWidth) ? { gridAutoRows: 'minmax(120px, 1fr)' } : {}),
  };
  // Two-person calls reuse the same stage as 1:1 calls: one primary video and
  // one floating preview that swaps on tap. Larger groups keep the grid.
  // Every participant as a grid tile. The local self is included: in a grid it
  // is a normal cell, which is what stops it appearing twice.
  const hasLiveVideo = (stream: MediaStream | null | undefined): boolean =>
    Boolean(stream?.getVideoTracks().some((track) => track.readyState === 'live'));

  const gridParticipants: GridParticipant[] = participants.map((p) => ({
    id: p.userId,
    name: p.displayName,
    avatarUrl: avatarUrl(p.avatarUrl, 240),
    stream: p.stream,
    cameraOn: p.videoEnabled || hasLiveVideo(p.stream),
    micOn: p.audioEnabled,
    speaking: p.speaking,
    reconnecting: p.status === 'reconnecting',
    isSelf: p.isSelf,
  }));

  const duoItems: StageVideoItem[] =
    mode === 'duo'
      ? participants.map((p) => ({
          id: p.userId,
          name: p.displayName,
          avatarUrl: avatarUrl(p.avatarUrl, 160),
          stream: p.stream,
          cameraOff: !p.videoEnabled && !hasLiveVideo(p.stream),
          muted: mutedPeers.has(p.userId),
          speaking: p.speaking,
          reconnecting: p.status === 'reconnecting',
          isSelf: p.isSelf,
        }))
      : [];

  return (
    <div className="fixed inset-0 z-[110] flex h-[100dvh] w-full flex-col bg-background">
      <header className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2.5 md:px-5 md:py-3">
        <Users className="h-4 w-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold md:text-base">
            {groupTitle || `Group ${call.call_type === 'video' ? 'video' : 'audio'} call`}
          </p>
          <p className="truncate text-[11px] text-muted-foreground">
            {count} {count === 1 ? 'participant' : 'participants'} · {formatElapsed(elapsed)}
          </p>
        </div>
        {isHost && (
          <span className="hidden shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-secondary-foreground md:inline">
            Host
          </span>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9 shrink-0"
          onClick={() => setManualMinimized(true)}
          aria-label="Minimize call"
        >
          <Minimize2 className="h-4 w-4" />
        </Button>
        {/* Brand mark, top-right. Square source, so a fixed square box keeps the
            original proportions at every breakpoint. */}
        <img
          src="/brand/mesta-logo.png"
          alt="Mesta"
          width={28}
          height={28}
          className="h-6 w-6 shrink-0 select-none md:h-7 md:w-7"
        />
      </header>

      {error && (
        <p className="shrink-0 border-b border-border bg-muted px-4 py-2 text-xs text-foreground">
          {error}
        </p>
      )}

      <div className="min-h-0 flex-1 overflow-hidden">
        <div className="flex h-full min-h-full flex-col gap-2 p-2 md:gap-3 md:p-4">
          {(call.call_type === 'video' || gridParticipants.some((p) => p.cameraOn)) &&
          count >= 3 ? (
            isDesktop ? (
              <div
                key="desktop-stage"
                className="mesta-layout-fade relative min-h-0 flex-1 h-full w-full"
              >
                <GroupDesktopStage
                  participants={gridParticipants}
                  pinnedId={pinnedStage ?? null}
                />
              </div>
            ) : (
              <div key="grid-video" className="mesta-layout-fade relative min-h-0 flex-1 h-full w-full">
                <GroupVideoGrid participants={gridParticipants} width={viewportWidth} />
              </div>
            )
          ) : mode === 'duo' ? (
            <div key="duo" className="mesta-layout-fade relative min-h-0 flex-1 h-full w-full">
              <CallStage
                participants={duoItems}
                primaryId={duoPrimaryId}
                onPrimaryChange={setDuoPrimaryId}
                reserveChrome={false}
              />
            </div>
          ) : (
            <div
              key="grid"
              className="mesta-layout-fade grid flex-1 auto-rows-fr gap-2 md:gap-3"
              style={gridStyle}
            >
              {ordered.map((participant) => {
                const isStage = participant.userId === stage?.userId;
                return (
                  <div
                    key={participant.userId}
                    className={cn(
                      'min-h-32 md:min-h-40',
                      // Featured tile for a manual pin at any size, and for the
                      // lead tile in small calls. Never driven by the speaker.
                      isStage && (Boolean(pinnedStage) || (count >= 3 && count <= 4)) && 'col-span-2',
                    )}
                  >
                    <StageTile
                      participant={participant}
                      muted={mutedPeers.has(participant.userId)}
                      onToggleMute={() => togglePeerMute(participant.userId)}
                      onPromote={() => setPinnedStage(participant.userId)}
                      pinned={Boolean(pinnedStage) && isStage}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {notJoined.length > 0 && (
            <div className="shrink-0 rounded-xl border border-border bg-card px-3 py-2">
              <p className="text-[11px] font-medium text-muted-foreground">
                Not joined · {notJoined.length}
              </p>
              {pingError && (
                <p className="mt-1 text-[10px] text-muted-foreground">{pingError}</p>
              )}
              <div className="mt-1.5 flex gap-2 overflow-x-auto pb-0.5">
                {notJoined.map((member) => {
                  const avatar = avatarUrl(member.avatarUrl, 64);
                  return (
                    <div
                      key={member.userId}
                      className="flex shrink-0 items-center gap-1.5 rounded-full bg-muted px-2 py-1"
                    >
                      {avatar ? (
                        <img src={avatar} alt="" className="h-5 w-5 rounded-full object-cover" />
                      ) : (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-secondary text-[9px] font-semibold text-secondary-foreground">
                          {initials(member.displayName)}
                        </span>
                      )}
                      <span className="max-w-24 truncate text-[11px] text-foreground">
                        {member.displayName}
                      </span>
                      {(() => {
                        const sentAt = pinged[member.userId];
                        const cooling = Boolean(sentAt && Date.now() - sentAt < 60_000);
                        return (
                          <button
                            type="button"
                            onClick={() => void sendPing(member.userId)}
                            disabled={cooling}
                            aria-label={
                              cooling
                                ? `Reminder already sent to ${member.displayName}`
                                : `Send join reminder to ${member.displayName}`
                            }
                            className={cn(
                              'flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors',
                              cooling
                                ? 'text-muted-foreground'
                                : 'text-primary hover:bg-primary/10',
                            )}
                          >
                            <BellRing className="h-3 w-3" />
                          </button>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      <footer className="shrink-0 border-t border-border px-3 py-2.5 md:px-5 md:py-3">
        <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-center gap-2">
          <Button
            type="button"
            variant={audioMuted ? 'default' : 'secondary'}
            size="icon"
            className="h-12 w-12 shrink-0 rounded-full"
            onClick={toggleAudio}
            aria-label={audioMuted ? 'Unmute microphone' : 'Mute microphone'}
          >
            {audioMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </Button>

          <Button
            type="button"
            variant={videoMuted ? 'default' : 'secondary'}
            size="icon"
            className="h-12 w-12 shrink-0 rounded-full"
            onClick={() => void toggleVideo()}
            aria-label={videoMuted ? 'Turn camera on' : 'Turn camera off'}
          >
            {videoMuted ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
          </Button>

          <Button
            type="button"
            variant={screenSharing ? 'default' : 'secondary'}
            size="icon"
            className="h-12 w-12 shrink-0 rounded-full"
            onClick={() => void toggleScreenShare()}
            aria-label={screenSharing ? 'Stop sharing your screen' : 'Share your screen'}
          >
            {screenSharing ? (
              <ScreenShareOff className="h-5 w-5" />
            ) : (
              <ScreenShare className="h-5 w-5" />
            )}
          </Button>

          <Button
            type="button"
            variant="destructive"
            className="h-12 shrink-0 gap-2 rounded-full px-5"
            onClick={() => void leave()}
          >
            <PhoneOff className="h-5 w-5" />
            Leave
          </Button>

          {isHost && (
            <Button
              type="button"
              variant="outline"
              className="h-12 shrink-0 rounded-full px-4"
              onClick={() => void endForAll()}
            >
              End for all
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}
