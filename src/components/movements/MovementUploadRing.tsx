import { CircleDot } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  /** 0–100. Never shown as complete until publication is confirmed. */
  progress: number;
  label?: string;
  className?: string;
  onCancel?: () => void;
}

const SIZE = 104;
const STROKE = 6;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function movementStageLabel(progress: number): string {
  if (progress >= 100) return 'Publishing';
  if (progress >= 30) return 'Uploading';
  if (progress >= 15) return 'Encrypting';
  if (progress >= 5) return 'Compressing';
  return 'Preparing';
}

export default function MovementUploadRing({ progress, label, className, onCancel }: Props) {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  const offset = CIRCUMFERENCE * (1 - clamped / 100);

  return (
    <div className={cn('flex flex-col items-center gap-2 py-2', className)}>
      <div className="relative" style={{ width: SIZE, height: SIZE }}>
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="-rotate-90"
          aria-hidden="true"
        >
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            className="stroke-muted"
          />
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={offset}
            className="stroke-primary transition-[stroke-dashoffset] duration-500 ease-out"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5">
          <CircleDot className="h-6 w-6 text-primary" strokeWidth={2.2} />
          <span className="text-sm font-semibold tabular-nums text-foreground">{clamped}%</span>
          {clamped < 100 && (
            <span className="mt-0.5 h-1 w-1 animate-pulse rounded-full bg-primary" aria-hidden="true" />
          )}
        </div>
      </div>

      <p className="text-xs text-muted-foreground">{label ?? movementStageLabel(clamped)}</p>
      {onCancel && clamped < 100 && (
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Cancel upload
        </button>
      )}
    </div>
  );
}
