import { useMemo, useState } from 'react';
import { BellOff, BellRing, Check, ChevronLeft } from 'lucide-react';
import { DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { setConversationMute } from '@/services/api';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "Always" is stored as a far-future timestamp rather than a separate flag. */
const ALWAYS_MS = 100 * 365 * DAY;

interface Preset {
  key: string;
  label: string;
  ms: number;
}

const PRESETS: Preset[] = [
  { key: '1h', label: '1 Hour', ms: HOUR },
  { key: '8h', label: '8 Hours', ms: 8 * HOUR },
  { key: '24h', label: '24 Hours', ms: DAY },
  { key: '7d', label: '7 Days', ms: 7 * DAY },
  { key: '30d', label: '30 Days', ms: 30 * DAY },
  { key: 'always', label: 'Always', ms: ALWAYS_MS },
];

interface Props {
  /** Controlled by the chat header — the menu must outlive the dropdown. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversationId: string;
  userId: string;
  mutedUntil: string | null;
  onChange: (until: string | null) => void;
  /** Element the desktop popover anchors to — the chat's three-dot button. */
  anchorRef?: React.RefObject<HTMLElement | null>;
}

/** Human-readable summary of the active mute window. */
export function describeMute(until: string | null): string {
  if (!until) return 'Muted off';
  const remaining = new Date(until).getTime() - Date.now();
  if (remaining <= 0) return 'Muted off';
  if (remaining > 50 * 365 * DAY) return 'Muted always';
  const hours = Math.ceil(remaining / HOUR);
  if (hours < 24) return `Muted ${hours}h`;
  return `Muted ${Math.ceil(hours / 24)}d`;
}

/**
 * Which preset the stored timestamp corresponds to. Timestamps drift by a few
 * milliseconds between the tap and the write, so match on the nearest window
 * rather than on equality.
 */
function activePresetKey(until: string | null): string | null {
  if (!until) return null;
  const remaining = new Date(until).getTime() - Date.now();
  if (remaining <= 0) return null;
  if (remaining > 50 * 365 * DAY) return 'always';
  let best: { key: string; delta: number } | null = null;
  for (const preset of PRESETS) {
    if (preset.key === 'always') continue;
    const delta = Math.abs(remaining - preset.ms);
    if (delta <= preset.ms * 0.05 && (!best || delta < best.delta)) {
      best = { key: preset.key, delta };
    }
  }
  return best?.key ?? null;
}

/**
 * Mute control for a single conversation.
 *
 * Deliberately rendered as a sibling of the three-dot dropdown, not inside it.
 * Radix unmounts the dropdown's content the moment an item is selected, which
 * took this menu down with it — it opened and vanished in the same frame. The
 * header now owns the open state and mounts this after the dropdown closes.
 *
 * Options appear in a bottom sheet on phones and tablets and in a popover
 * anchored to the menu button on desktop.
 */
export default function ConversationMuteMenu({
  open,
  onOpenChange,
  conversationId,
  userId,
  mutedUntil,
  onChange,
  anchorRef,
}: Props) {
  const isMobile = useIsMobile();
  const [custom, setCustom] = useState(false);
  const [amount, setAmount] = useState('2');
  const [unit, setUnit] = useState<'hours' | 'days'>('hours');
  const [saving, setSaving] = useState(false);

  const active = Boolean(mutedUntil) && new Date(mutedUntil as string).getTime() > Date.now();
  const selectedKey = useMemo(() => activePresetKey(mutedUntil), [mutedUntil]);

  const close = () => {
    onOpenChange(false);
    setCustom(false);
  };

  const apply = async (ms: number | null) => {
    const until = ms === null ? null : new Date(Date.now() + ms).toISOString();
    setSaving(true);
    try {
      await setConversationMute(conversationId, userId, until);
      onChange(until);
      close();
      toast.success(ms === null ? 'Notifications unmuted.' : `Muted — ${describeMute(until)}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The mute setting could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const applyCustom = () => {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      toast.error('Enter a duration greater than zero.');
      return;
    }
    const ms = unit === 'hours' ? value * HOUR : value * DAY;
    if (ms > ALWAYS_MS) {
      toast.error('That duration is longer than "Always".');
      return;
    }
    void apply(ms);
  };

  const rows = (
    <div className="flex flex-col">
      {custom ? (
        <div className="p-1">
          <button
            type="button"
            onClick={() => setCustom(false)}
            className="mb-2 flex min-h-10 items-center gap-1 rounded-md px-2 text-sm text-muted-foreground transition-colors hover:bg-muted"
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </button>
          <div className="flex items-center gap-2 px-1">
            <Input
              type="number"
              min={1}
              inputMode="numeric"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="h-11 w-20 text-base"
              aria-label="Custom mute duration"
            />
            <div className="flex flex-1 gap-1">
              {(['hours', 'days'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setUnit(option)}
                  className={cn(
                    'min-h-11 flex-1 rounded-md border text-sm capitalize transition-colors',
                    unit === option
                      ? 'border-primary bg-primary/10 font-medium text-primary'
                      : 'border-border text-muted-foreground hover:bg-muted',
                  )}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
          <Button
            type="button"
            onClick={applyCustom}
            disabled={saving}
            className="mt-3 h-11 w-full"
          >
            Mute for {amount || '0'} {unit}
          </Button>
        </div>
      ) : (
        <>
          {PRESETS.map((preset) => {
            const isSelected = selectedKey === preset.key;
            return (
              <button
                key={preset.key}
                type="button"
                onClick={() => void apply(preset.ms)}
                disabled={saving}
                className={cn(
                  'flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm transition-colors',
                  'hover:bg-muted focus-visible:bg-muted focus-visible:outline-none',
                  isSelected && 'font-medium text-primary',
                )}
              >
                <span className="flex-1">{preset.label}</span>
                {isSelected && <Check className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setCustom(true)}
            className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
          >
            <span className="flex-1">Custom Duration</span>
          </button>
          {active && (
            <>
              <div className="my-1 h-px bg-border" />
              <button
                type="button"
                onClick={() => void apply(null)}
                disabled={saving}
                className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm text-destructive transition-colors hover:bg-destructive/10 focus-visible:bg-destructive/10 focus-visible:outline-none"
              >
                <BellRing className="h-4 w-4 shrink-0" />
                <span className="flex-1">Unmute Notifications</span>
              </button>
            </>
          )}
        </>
      )}
    </div>
  );

  return isMobile ? (
    <Sheet open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <SheetContent side="bottom" className="max-h-[85dvh] rounded-t-2xl pb-6">
        <SheetHeader className="text-left">
          <SheetTitle>Mute notifications</SheetTitle>
          <SheetDescription>
            {active ? describeMute(mutedUntil) : 'Choose how long to silence this chat.'}
          </SheetDescription>
        </SheetHeader>
        <div className="mt-2 overflow-y-auto">{rows}</div>
      </SheetContent>
    </Sheet>
  ) : (
    <Popover open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <PopoverAnchor virtualRef={anchorRef} />
      <PopoverContent align="end" sideOffset={8} collisionPadding={16} className="w-60 p-1">
        <DropdownMenuLabel className="px-2 text-xs font-normal text-muted-foreground">
          Mute notifications
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {rows}
      </PopoverContent>
    </Popover>
  );
}
