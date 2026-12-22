import { Maximize2, Mic, MicOff, PhoneOff, Video, VideoOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { enableAutoPip } from '@/lib/callPip';
import { cn } from '@/lib/utils';

interface FloatingCallProps {
  isVideo: boolean;
  stream: MediaStream | null;
  muted: boolean;
  /** Remote participant's camera state. Never the local one. */
  remoteCameraOn: boolean;
  /** Local camera state, used only by the camera toggle button. */
  localCameraOn: boolean;
  elapsed: number;
  /** Shown in the audio layout. Group calls pass the group name. */
  title?: string;
  onExpand: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onEnd: () => void;
}

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

const MARGIN = 8;

/**
 * Compact call window that stays on screen while the user keeps chatting.
 * Draggable, clamped to the viewport, and never unmounts the call — it only
 * changes what is rendered.
 */
export function FloatingCall({
  isVideo,
  stream,
  muted,
  remoteCameraOn,
  localCameraOn,
  elapsed,
  title,
  onExpand,
  onToggleMute,
  onToggleCamera,
  onEnd,
}: FloatingCallProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  // Only the remote camera state and the presence of their stream decide
  // whether video renders. The local camera is irrelevant here.
  const showRemoteVideo = remoteCameraOn && Boolean(stream);
  const shellRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (stream) el.srcObject = stream;
    // Leaving the app promotes this video into the system PiP window where the
    // browser supports it. No button, no user gesture required.
    enableAutoPip(el);
  }, [stream]);

  /** Keeps the window fully inside the visible screen after any drag or resize. */
  const clamp = useCallback(() => {
    const el = shellRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const maxX = window.innerWidth - rect.width - MARGIN;
    const maxY = window.innerHeight - rect.height - MARGIN;
    setOffset((prev) => {
      const baseLeft = rect.left - prev.x;
      const baseTop = rect.top - prev.y;
      const nextX = Math.min(Math.max(prev.x, MARGIN - baseLeft), maxX - baseLeft);
      const nextY = Math.min(Math.max(prev.y, MARGIN - baseTop), maxY - baseTop);
      if (nextX === prev.x && nextY === prev.y) return prev;
      return { x: nextX, y: nextY };
    });
  }, []);

  useEffect(() => {
    const onResize = () => clamp();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [clamp]);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = { dx: event.clientX - offset.x, dy: event.clientY - offset.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const el = shellRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const baseLeft = rect.left - offset.x;
    const baseTop = rect.top - offset.y;
    const maxX = window.innerWidth - rect.width - MARGIN - baseLeft;
    const maxY = window.innerHeight - rect.height - MARGIN - baseTop;
    setOffset({
      x: Math.min(Math.max(event.clientX - dragRef.current.dx, MARGIN - baseLeft), maxX),
      y: Math.min(Math.max(event.clientY - dragRef.current.dy, MARGIN - baseTop), maxY),
    });
  };

  /** Docks the window to the nearest screen corner with a short ease-out. */
  const snapToCorner = useCallback(() => {
    const el = shellRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const baseLeft = rect.left - offset.x;
    const baseTop = rect.top - offset.y;
    const centreX = rect.left + rect.width / 2;
    const centreY = rect.top + rect.height / 2;
    const dockRight = centreX > window.innerWidth / 2;
    const dockBottom = centreY > window.innerHeight / 2;
    const targetLeft = dockRight
      ? window.innerWidth - rect.width - MARGIN
      : MARGIN;
    const targetTop = dockBottom
      ? window.innerHeight - rect.height - MARGIN
      : MARGIN;
    setOffset({ x: targetLeft - baseLeft, y: targetTop - baseTop });
  }, [offset.x, offset.y]);

  const handlePointerUp = () => {
    dragRef.current = null;
    snapToCorner();
  };

  return (
    <div
      ref={shellRef}
      className="fixed bottom-20 right-3 z-50 md:bottom-6 md:right-6"
      style={{
        transform: `translate(${offset.x}px, ${offset.y}px)`,
        transition: dragRef.current ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={cn(
          'touch-none select-none overflow-hidden rounded-xl border border-border bg-card shadow-lg',
          isVideo ? 'w-36 md:w-48' : 'w-64',
        )}
      >
        {isVideo ? (
          <div className="relative aspect-[3/4] w-full bg-call">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={cn('h-full w-full object-cover', !showRemoteVideo && 'opacity-0')}
            />
            {!showRemoteVideo && (
              <span className="absolute inset-0 flex items-center justify-center text-call-foreground">
                <VideoOff className="h-6 w-6" />
              </span>
            )}
            <span className="absolute left-2 top-2 rounded-full bg-call-foreground/70 px-2 py-0.5 text-[10px] font-medium text-call">
              {formatElapsed(elapsed)}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 px-3 py-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Mic className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">{title ?? 'Voice call'}</p>
              <p className="text-[11px] text-muted-foreground">{formatElapsed(elapsed)}</p>
            </div>
          </div>
        )}

        <div className="flex items-center justify-center gap-1 border-t border-border bg-card px-1.5 py-1.5">
          <Button
            variant="ghost"
            onClick={onExpand}
            className="h-9 w-9 rounded-full p-0"
            aria-label="Expand call"
          >
            <Maximize2 className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            onClick={onToggleMute}
            className={cn('h-9 w-9 rounded-full p-0', muted && 'bg-muted')}
            aria-label={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </Button>
          {isVideo && (
            <Button
              variant="ghost"
              onClick={onToggleCamera}
              className={cn('h-9 w-9 rounded-full p-0', !localCameraOn && 'bg-muted')}
              aria-label={localCameraOn ? 'Turn camera off' : 'Turn camera on'}
            >
              {localCameraOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
            </Button>
          )}
          <Button
            variant="ghost"
            onClick={onEnd}
            className="h-9 w-9 rounded-full p-0 text-destructive hover:bg-destructive/10"
            aria-label="End call"
          >
            <PhoneOff className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
