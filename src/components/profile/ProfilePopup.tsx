import { holdSecureScreen } from '@/lib/mestaSecure';
import { useEffect, useState } from 'react';
import { Loader2, MessageSquare } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { fetchProfileCard } from '@/services/api';
import { avatarUrl } from '@/services/storage';
import type { PublicProfile } from '@/types/types';

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

interface Props {
  userId: string | null;
  onOpenChange: (open: boolean) => void;
  onMessage?: (userId: string) => void;
}

/**
 * Read-only profile card. Reads through `public_profiles`, so every field the
 * owner restricted arrives already nulled by the database — a null here means
 * "not permitted", never "not set". A hidden field renders nothing at all
 * rather than a placeholder that would imply a value exists.
 *
 * Presence is deliberately absent: last seen and online status belong in the
 * chat header, where they are live. Repeating them here only duplicated the
 * header and went stale the moment the popup stayed open.
 */
export function ProfilePopup({ userId, onOpenChange, onMessage }: Props) {
  // Profile photos cannot be screenshotted while the profile is open.
  useEffect(() => (userId ? holdSecureScreen() : undefined), [userId]);
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchProfileCard(userId)
      .then((row) => {
        if (!cancelled) setProfile(row);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setProfile(null);
          setError(err instanceof Error ? err.message : 'Could not load this profile.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const name = profile?.display_name ?? 'Profile';

  return (
    <Dialog open={Boolean(userId)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-balance">{name}</DialogTitle>
          <DialogDescription className="text-pretty">
            {profile?.username ? `@${profile.username}` : 'Profile information'}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : error ? (
          <p className="py-6 text-sm text-destructive">{error}</p>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-col items-center gap-3">
              <Avatar className="h-28 w-28">
                {profile?.avatar_url ? (
                  <AvatarImage src={avatarUrl(profile.avatar_url, 256) ?? undefined} alt="" />
                ) : null}
                <AvatarFallback className="text-2xl">{initials(name)}</AvatarFallback>
              </Avatar>
            </div>

            {profile?.about_me ? (
              <section className="space-y-1">
                <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  About me
                </h3>
                <p className="text-sm text-pretty break-words">{profile.about_me}</p>
              </section>
            ) : null}

            {profile?.bio ? (
              <section className="space-y-1">
                <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Bio
                </h3>
                <p className="text-sm text-pretty break-words">{profile.bio}</p>
              </section>
            ) : null}

            {onMessage && userId ? (
              <Button
                type="button"
                className="w-full"
                onClick={() => {
                  onOpenChange(false);
                  onMessage(userId);
                }}
              >
                <MessageSquare className="mr-2 h-4 w-4" />
                Message
              </Button>
            ) : null}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
