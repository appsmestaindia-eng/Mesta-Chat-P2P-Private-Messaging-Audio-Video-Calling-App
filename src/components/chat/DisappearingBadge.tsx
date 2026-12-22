import { useEffect, useRef } from 'react';
import { formatRemaining, useExpiryNow } from '@/lib/expiryClock';
import { cn } from '@/lib/utils';

const SIZE = 12;
const STROKE = 1.75;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

interface Props {
  expiresAt: string;
  createdAt: string;
  isOwn: boolean;
  onExpired?: () => void;
}

/**
 * Live countdown for a message that is still inside its disappearing window.
 * The ring depletes over the message's own lifetime and the label counts down
 * in m:ss, so the remaining time is readable at a glance.
 */
export default function DisappearingBadge({ expiresAt, createdAt, isOwn, onExpired }: Props) {
  const now = useExpiryNow();
  const end = new Date(expiresAt).getTime();
  const start = new Date(createdAt).getTime();
  const remaining = end - now;
  const lifetime = Math.max(1, end - start);
  const ratio = Math.max(0, Math.min(1, remaining / lifetime));
  const expired = remaining <= 0;

  const expiredRef = useRef(onExpired);
  expiredRef.current = onExpired;

  useEffect(() => {
    if (expired) expiredRef.current?.();
  }, [expired]);

  if (expired) return null;

  const urgent = remaining <= 60_000;
  const label = formatRemaining(remaining);

  return (
    <span
      role="img"
      aria-label={`Disappears in ${label}`}
      title={`Disappears in ${label}`}
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-1.5 py-px text-[10px] font-medium tabular-nums',
        isOwn
          ? urgent
            ? 'bg-primary-foreground/25 text-primary-foreground'
            : 'bg-primary-foreground/15 text-primary-foreground'
          : urgent
            ? 'bg-destructive/10 text-destructive'
            : 'bg-muted text-muted-foreground',
        urgent && 'font-semibold',
      )}
    >
      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="-rotate-90 shrink-0"
        aria-hidden="true"
      >
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth={STROKE}
          className="opacity-25"
        />
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - ratio)}
          className="transition-[stroke-dashoffset] duration-1000 ease-linear"
        />
      </svg>
      {label}
    </span>
  );
}
