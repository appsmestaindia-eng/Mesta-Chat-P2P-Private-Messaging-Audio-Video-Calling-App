import { useEffect, useState } from 'react';
import { Crown, Loader2, Settings, Shield, Users } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { fetchMembers, type MemberRow } from '@/services/api';

interface GroupInfoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversationId: string;
  name: string;
  description?: string | null;
  avatarUrl?: string | null;
  /** Role of the current user in this group. */
  myRole: 'member' | 'admin' | 'owner';
  onManage?: () => void;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function GroupInfoDialog({
  open,
  onOpenChange,
  conversationId,
  name,
  description,
  avatarUrl,
  myRole,
  onManage,
}: GroupInfoDialogProps) {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchMembers(conversationId)
      .then((rows) => {
        if (!cancelled) setMembers(rows);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load members.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, conversationId]);

  const canManage = myRole === 'owner' || myRole === 'admin';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-balance">Group info</DialogTitle>
          <DialogDescription className="text-pretty">
            {members.length} {members.length === 1 ? 'member' : 'members'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-3">
          <Avatar className="h-24 w-24">
            {avatarUrl ? <AvatarImage src={avatarUrl} alt={name} /> : null}
            <AvatarFallback className="text-2xl">{initials(name)}</AvatarFallback>
          </Avatar>
          <div className="text-center">
            <p className="text-lg font-semibold text-balance">{name}</p>
            {description ? (
              <p className="mt-1 text-sm text-muted-foreground text-pretty break-words">{description}</p>
            ) : null}
          </div>
        </div>

        {canManage && onManage ? (
          <Button type="button" variant="secondary" className="w-full" onClick={onManage}>
            <Settings className="mr-2 h-4 w-4" />
            Edit group info and members
          </Button>
        ) : null}

        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <Users className="h-3.5 w-3.5" />
            Members
          </h3>
          {loading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : (
            <ScrollArea className="max-h-64">
              <ul className="space-y-1 pr-2">
                {members.map((member) => {
                  const display = member.profile?.display_name ?? 'Member';
                  return (
                    <li key={member.user_id} className="flex items-center gap-3 rounded-md px-1 py-2">
                      <Avatar className="h-9 w-9 shrink-0">
                        {member.profile?.avatar_url ? (
                          <AvatarImage src={member.profile.avatar_url} alt={display} />
                        ) : null}
                        <AvatarFallback>{initials(display)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{display}</p>
                        {member.profile?.username ? (
                          <p className="truncate text-xs text-muted-foreground">
                            @{member.profile.username}
                          </p>
                        ) : null}
                      </div>
                      {member.role === 'owner' ? (
                        <Badge variant="default" className="shrink-0 gap-1">
                          <Crown className="h-3 w-3" />
                          Owner
                        </Badge>
                      ) : member.role === 'admin' ? (
                        <Badge variant="secondary" className="shrink-0 gap-1">
                          <Shield className="h-3 w-3" />
                          Admin
                        </Badge>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </ScrollArea>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}
