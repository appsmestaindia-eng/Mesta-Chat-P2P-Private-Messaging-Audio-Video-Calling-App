import { Phone, Users, Video } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { OngoingGroupCall } from '@/hooks/useOngoingGroupCall';

function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const mm = minutes.toString().padStart(2, '0');
  const ss = seconds.toString().padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

/**
 * Persistent "ongoing group call" strip inside the group chat itself.
 *
 * This replaces the floating overlay that used to sit on top of every screen:
 * the call is only relevant to the conversation it belongs to, so it lives in
 * that conversation and nowhere else.
 */
export function OngoingGroupCallBar({
  call,
  onJoin,
  joining = false,
}: {
  call: OngoingGroupCall;
  onJoin: () => void;
  joining?: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const elapsed = now - new Date(call.startedAt).getTime();
  const Icon = call.callType === 'video' ? Video : Phone;

  return (
    <div className="mx-3 mb-2 flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2 shadow-sm">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground">
          Ongoing group {call.callType} call
        </p>
        <p className="flex items-center gap-2 truncate text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <Users className="h-3 w-3 shrink-0" aria-hidden="true" />
            {call.participantCount} {call.participantCount === 1 ? 'participant' : 'participants'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatDuration(elapsed)}</span>
        </p>
      </div>

      <Button
        type="button"
        size="sm"
        className="shrink-0"
        disabled={joining}
        onClick={onJoin}
      >
        Join
      </Button>
    </div>
  );
}
