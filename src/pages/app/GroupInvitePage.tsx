import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Copy, Link2, Loader2, Plus, Share2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import QRCodeDataUrl from '@/components/ui/qrcodedataurl';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import {
  createGroupInvite,
  fetchConversation,
  fetchGroupInvites,
  revokeGroupInvite,
  type GroupInvite,
} from '@/services/api';
import { shareItems } from '@/lib/shareItems';
import { cn } from '@/lib/utils';

const EXPIRY_OPTIONS = [
  { label: '1 hour', hours: 1 },
  { label: '24 hours', hours: 24 },
  { label: '7 days', hours: 168 },
  { label: 'Never', hours: 0 },
];

function inviteState(invite: GroupInvite): { label: string; tone: string } {
  if (invite.revoked_at) return { label: 'Revoked', tone: 'text-destructive' };
  if (invite.expires_at && new Date(invite.expires_at) < new Date()) {
    return { label: 'Expired', tone: 'text-destructive' };
  }
  if (invite.max_uses !== null && invite.uses >= invite.max_uses) {
    return { label: 'Used up', tone: 'text-muted-foreground' };
  }
  return { label: 'Active', tone: 'text-accent' };
}

export default function GroupInvitePage() {
  const { conversationId = '' } = useParams();
  const navigate = useNavigate();
  const [title, setTitle] = useState('Group');
  const [invites, setInvites] = useState<GroupInvite[]>([]);
  const [expiry, setExpiry] = useState(24);
  const [maxUses, setMaxUses] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [conversation, rows] = await Promise.all([
        fetchConversation(conversationId),
        fetchGroupInvites(conversationId),
      ]);
      if (conversation?.title) setTitle(conversation.title);
      setInvites(rows);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invites could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    void load();
  }, [load]);

  const linkFor = (token: string) => `${window.location.origin}/join/${token}`;

  const copy = async (token: string) => {
    try {
      await navigator.clipboard.writeText(linkFor(token));
      setCopied(token);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      toast.error('Copying is blocked in this browser.');
    }
  };

  const share = async (token: string) => {
    const url = linkFor(token);
    if (await shareItems([{ url }], `Join our group on Mesta Chat: ${url}`)) return;
    await copy(token);
  };

  const generate = async () => {
    setCreating(true);
    try {
      const parsed = maxUses.trim() ? Number(maxUses.trim()) : null;
      const invite = await createGroupInvite(
        conversationId,
        expiry === 0 ? null : expiry,
        parsed && Number.isFinite(parsed) && parsed > 0 ? parsed : null,
      );
      setInvites((prev) => [invite, ...prev]);
      await copy(invite.token);
      toast.success('Invite link created and copied.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The invite could not be created.');
    } finally {
      setCreating(false);
    }
  };

  const revoke = async (invite: GroupInvite) => {
    try {
      await revokeGroupInvite(invite.id);
      setInvites((prev) =>
        prev.map((row) =>
          row.id === invite.id ? { ...row, revoked_at: new Date().toISOString() } : row,
        ),
      );
      toast.success('Invite link revoked.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The invite could not be revoked.');
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 md:px-6">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          onClick={() => navigate(`/app/chats/${conversationId}`)}
          className="h-9 w-9 rounded-full p-0"
          aria-label="Back to conversation"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="min-w-0">
          <p className="ed-meta">Invite links</p>
          <h1 className="truncate font-serif text-2xl font-bold">{title}</h1>
        </div>
      </div>

      <div className="mt-5 rounded-lg border border-border bg-card p-4">
        <p className="font-serif text-base font-bold">Create a link</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Anyone with the link can join this group until it expires or you revoke it.
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          {EXPIRY_OPTIONS.map((option) => (
            <button
              key={option.label}
              type="button"
              onClick={() => setExpiry(option.hours)}
              className={cn(
                'h-10 rounded-full border px-4 text-sm transition-colors',
                expiry === option.hours
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-foreground hover:bg-muted',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <Input
            value={maxUses}
            onChange={(event) => setMaxUses(event.target.value.replace(/[^0-9]/g, ''))}
            placeholder="Max uses (optional)"
            inputMode="numeric"
            className="h-11"
          />
          <Button onClick={() => void generate()} disabled={creating} className="h-11 shrink-0 gap-2">
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Create
          </Button>
        </div>
      </div>

      <div className="mt-6">
        <p className="ed-meta">Existing links</p>
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : invites.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
            No invite links yet.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {invites.map((invite) => {
              const state = inviteState(invite);
              const dead = Boolean(invite.revoked_at);
              return (
                <li key={invite.id} className="rounded-lg border border-border bg-card p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-mono text-xs text-muted-foreground">
                        {linkFor(invite.token)}
                      </p>
                      <p className="mt-1 text-xs">
                        <span className={state.tone}>{state.label}</span>
                        <span className="text-muted-foreground">
                          {' · '}
                          {invite.uses} {invite.uses === 1 ? 'join' : 'joins'}
                          {invite.max_uses !== null ? ` of ${invite.max_uses}` : ''}
                          {invite.expires_at
                            ? ` · expires ${new Date(invite.expires_at).toLocaleString()}`
                            : ' · never expires'}
                        </span>
                      </p>
                    </div>
                    <div className="hidden shrink-0 rounded-md border border-border bg-white p-1.5 md:block">
                      <QRCodeDataUrl text={linkFor(invite.token)} width={88} />
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        variant="ghost"
                        onClick={() => void copy(invite.token)}
                        className="h-9 w-9 rounded-full p-0"
                        aria-label="Copy invite link"
                      >
                        {copied === invite.token ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                      {!dead && (
                        <Button
                          variant="ghost"
                          onClick={() => void share(invite.token)}
                          className="h-9 w-9 rounded-full p-0"
                          aria-label="Share invite link"
                        >
                          <Share2 className="h-4 w-4" />
                        </Button>
                      )}
                      {!dead && (
                        <Button
                          variant="ghost"
                          onClick={() => void revoke(invite)}
                          className="h-9 w-9 rounded-full p-0 text-destructive hover:bg-destructive/10"
                          aria-label="Revoke invite link"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="mt-6 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Link2 className="h-3.5 w-3.5" />
        Links never expose message content. New members receive the group key on their own device.
      </p>
    </div>
  );
}
