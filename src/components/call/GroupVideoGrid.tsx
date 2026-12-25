import { MicOff, VideoOff, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { gridColumns, layoutMode, shouldScroll } from '@/lib/callLayout';
import { cn } from '@/lib/utils';

export interface GridParticipant {
  id: string;
  name: string;
  avatarUrl: string | null;
  stream: MediaStream | null;
  cameraOn: boolean;
  micOn: boolean;
  speaking: boolean;
  reconnecting: boolean;
  isSelf: boolean;
}

function initials(name: string): string {
  return (name ?? '')
    .split(' ')
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

/**
 * One participant tile.
 *
 * The <video> element is created once per participant and only ever has its
 * srcObject swapped, so a re-render, a reorder or a reconnect cannot leave a
 * black frame behind. Readiness is polled from videoWidth rather than trusted
 * from loadeddata: on Android WebView that event routinely fires before the
 * listener is attached, which used to hide every remote tile behind an avatar
 * forever.
 */
export function GridTile({
  participant,
  featured = false,
}: {
  participant: GridParticipant;
  /**
   * Larger type and a heavier frame for the desktop featured stage. Defaults to
   * false, so the tablet and mobile grid renders exactly as it always has.
   */
  featured?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.srcObject !== participant.stream) {
      el.srcObject = participant.stream;
    }
    if (participant.stream) {
      el.play().catch(() => {});
    }
    setReady(false);
    if (!participant.stream) return;

    const check = () => {
      if (el.videoWidth > 0 && el.videoHeight > 0) {
        setReady(true);
      } else {
        el.play().catch(() => {});
      }
    };
    check();
    const timer = window.setInterval(check, 400);
    return () => window.clearInterval(timer);
  }, [participant.stream]);

  const showVideo = participant.cameraOn && Boolean(participant.stream) && ready;

  return (
    <div
      className={cn(
        'relative h-full w-full overflow-hidden rounded-xl bg-call transition-colors duration-200',
        featured ? 'border-2' : 'border',
        participant.speaking ? 'border-primary' : 'border-border',
      )}
    >
      <video
        ref={ref}
        autoPlay
        playsInline
        // Always muted. Remote audio is played by the callAudio sinks, and an
        // unmuted <video> is blocked by the autoplay policy on Android WebView:
        // it never plays, videoWidth stays 0, and the tile falls back to an
        // avatar. That is why the muted floating window worked while the
        // expanded grid showed nothing.
        muted
        className={cn(
          // contain, not cover: a portrait phone camera in a landscape tile must
          // not lose the top of someone's head to cropping.
          'h-full w-full object-contain transition-opacity duration-200',
          showVideo ? 'opacity-100' : 'opacity-0',
          participant.isSelf && 'scale-x-[-1]',
        )}
      />

      {!showVideo && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-call p-2 text-center">
          {participant.avatarUrl ? (
            <img
              src={participant.avatarUrl}
              alt=""
              className={cn(
                'rounded-full border border-call-foreground/20 object-cover',
                featured ? 'h-24 w-24 md:h-32 md:w-32' : 'h-14 w-14 md:h-20 md:w-20',
              )}
            />
          ) : (
            <span
              className={cn(
                'flex items-center justify-center rounded-full bg-call-foreground/15 font-bold text-call-foreground',
                featured
                  ? 'h-24 w-24 text-2xl md:h-32 md:w-32 md:text-4xl'
                  : 'h-14 w-14 text-lg md:h-20 md:w-20 md:text-2xl',
              )}
            >
              {initials(participant.name) || 'M'}
            </span>
          )}
          {!participant.cameraOn && (
            <span className="flex items-center gap-1 text-[11px] text-call-foreground/70">
              <VideoOff className="h-3 w-3 shrink-0" aria-hidden="true" />
              Camera off
            </span>
          )}
        </div>
      )}

      {participant.reconnecting && (
        <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white">
          <WifiOff className="h-3 w-3" aria-hidden="true" />
          Reconnecting
        </span>
      )}

      <div
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-gradient-to-t from-black/70 to-transparent',
          featured ? 'px-3 pb-2.5 pt-10' : 'px-2 pb-1.5 pt-6',
        )}
      >
        <span
          className={cn(
            'min-w-0 flex-1 truncate font-medium text-white',
            featured ? 'text-sm md:text-base' : 'text-[11px] md:text-xs',
          )}
        >
          {participant.name}
          {participant.isSelf && <span className="text-white/70"> (you)</span>}
        </span>
        {!participant.micOn && (
          <span
            className={cn(
              'flex shrink-0 items-center justify-center rounded-full bg-black/50',
              featured ? 'h-7 w-7' : 'h-5 w-5',
            )}
          >
            <MicOff
              className={cn('text-white', featured ? 'h-4 w-4' : 'h-3 w-3')}
              aria-hidden="true"
            />
          </span>
        )}
        {!participant.cameraOn && (
          <span
            className={cn(
              'flex shrink-0 items-center justify-center rounded-full bg-black/50',
              featured ? 'h-7 w-7' : 'h-5 w-5',
            )}
          >
            <VideoOff
              className={cn('text-white', featured ? 'h-4 w-4' : 'h-3 w-3')}
              aria-hidden="true"
            />
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Responsive group video grid.
 *
 * Two people get a split screen, three or four get two columns, and larger
 * rooms scroll instead of shrinking every tile to a stamp. Every participant
 * owns a tile — nobody is demoted to a thumbnail strip.
 */
export function GroupVideoGrid({
  participants,
  width,
}: {
  participants: GridParticipant[];
  width: number;
}) {
  const count = participants.length;
  const mode = layoutMode(count);
  const columns = mode === 'duo' ? 1 : gridColumns(count, width);
  const scroll = shouldScroll(count, width);

  const style: React.CSSProperties = {
    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
    ...(scroll ? { gridAutoRows: 'minmax(140px, 1fr)' } : {}),
  };

  return (
    <div
      className={cn(
        'grid h-full w-full gap-2 md:gap-3',
        mode === 'duo' ? 'grid-rows-2' : 'auto-rows-fr',
        scroll && 'overflow-y-auto',
      )}
      style={style}
    >
      {participants.map((participant) => (
        <div key={participant.id} className="min-h-0 min-w-0">
          <GridTile participant={participant} />
        </div>
      ))}
    </div>
  );
}
