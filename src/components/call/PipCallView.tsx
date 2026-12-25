import { type StageVideoItem, StageVideoSurface } from '@/components/call/StageVideoSurface';

/**
 * The call inside Android's small floating window. The window takes no taps,
 * so it shows only the other person and the call time.
 */
export function PipCallView({ item, status }: { item: StageVideoItem; status: string }) {
  return (
    <div data-testid="pip-call" className="fixed inset-0 z-[110] bg-call text-call-foreground">
      <StageVideoSurface item={item} compact fit="cover" />
      <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium tabular-nums text-white">
        {status}
      </span>
    </div>
  );
}
