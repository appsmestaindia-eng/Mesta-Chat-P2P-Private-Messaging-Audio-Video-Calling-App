import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Loader2, Share2, UserPlus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { buildInvite, copyInvite, shareInvite } from '@/lib/inviteMessage';
import {
  ensureReferralCode,
  getReferralStats,
  listReferrals,
  referralUrl,
  type ReferralRow,
  type ReferralStats,
} from '@/services/referrals';

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function ReferralsPage() {
  const { profile } = useAuth();
  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [rows, setRows] = useState<ReferralRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getReferralStats(), listReferrals()])
      .then(([nextStats, nextRows]) => {
        if (cancelled) return;
        setStats(nextStats);
        setRows(nextRows);
      })
      .catch(() => {
        if (!cancelled) toast.error('Could not load your referrals');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const link = useMemo(() => (stats ? referralUrl(stats.code) : ''), [stats]);
  const invite = useMemo(
    () => buildInvite(profile?.display_name ?? '', link),
    [profile?.display_name, link],
  );

  const handleCopy = async () => {
    if (!link) return;
    const ok = await copyInvite(invite);
    if (ok) {
      setCopied(true);
      toast.success('Invite copied');
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error('Could not copy the invite');
    }
  };

  const handleShare = async () => {
    if (!link) return;
    const result = await shareInvite(invite);
    if (result === 'copied') toast.success('Invite copied — paste it anywhere');
    if (result === 'failed') toast.error('Could not share the invite');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-balance md:text-2xl">My referrals</h1>
        <p className="text-sm text-muted-foreground text-pretty">
          Invite people to Mesta Chat and track who joined.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Your invite link</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2">
            <code className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{link}</code>
            <Button variant="ghost" size="sm" onClick={() => void handleCopy()} className="shrink-0">
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              <span className="sr-only md:not-sr-only md:ml-2">Copy</span>
            </Button>
          </div>
          <div className="flex flex-col gap-2 md:flex-row">
            <Button onClick={() => void handleShare()} className="w-full md:w-auto">
              <Share2 className="mr-2 size-4" />
              Share invite
            </Button>
            <Button variant="outline" onClick={() => void handleCopy()} className="w-full md:w-auto">
              <Copy className="mr-2 size-4" />
              Copy link
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Invited</p>
            <p className="text-xl font-semibold">{stats?.totalInvited ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Registered</p>
            <p className="text-xl font-semibold">{stats?.registered ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Active</p>
            <p className="text-xl font-semibold">{stats?.active ?? 0}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">People you invited</CardTitle>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <Users className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground text-pretty">
                Nobody yet. Share your link and your first invite will show up here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {rows.map((row) => (
                <li key={row.id} className="flex items-center gap-3 py-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10">
                    <UserPlus className="size-4 text-primary" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      Joined {formatDate(row.created_at)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {row.status === 'active' ? 'Active' : 'Registered'}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
