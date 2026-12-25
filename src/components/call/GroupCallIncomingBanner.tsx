import { Phone, PhoneOff, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useGroupCall } from '@/contexts/GroupCallContext';

/** Prompt shown when a group call starts in one of this account's groups. */
export default function GroupCallIncomingBanner() {
  const { incoming, joinIncoming, dismissIncoming, phase } = useGroupCall();

  if (!incoming || phase !== 'idle') return null;

  return (
    <div className="fixed inset-x-3 top-3 z-[110] mx-auto flex max-w-md items-center gap-3 rounded-xl border border-border bg-card p-3 shadow-lg">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <Users className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">
          Group {incoming.call_type === 'video' ? 'video' : 'audio'} call in progress
        </p>
        <p className="truncate text-[11px] text-muted-foreground">
          You have not joined yet — tap Join to enter
        </p>
      </div>
      <Button type="button" size="sm" className="shrink-0 gap-1" onClick={() => void joinIncoming()}>
        <Phone className="h-4 w-4" />
        Join
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="shrink-0"
        aria-label="Dismiss"
        onClick={dismissIncoming}
      >
        <PhoneOff className="h-4 w-4" />
      </Button>
    </div>
  );
}
