import { useCallback, useEffect, useState } from 'react';
import { Activity, Ban, CheckCheck, Clock, Globe, ImageIcon, Keyboard, MessageSquare, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/contexts/AuthContext';
import { ContactPickerDialog } from '@/components/settings/ContactPickerDialog';
import { fetchSettings } from '@/services/api';
import { db } from '@/services/db';
import { avatarUrl } from '@/services/storage';
import {
  blockUser,
  fetchBlockedUsers,
  fetchPrivacySettings,
  lookupUsername,
  savePrivacySettings,
  unblockUser,
  VISIBILITY_OPTIONS,
  type UsernameMatch,
} from '@/services/privacy';
import { fetchMessagingPrivacy, saveMessagingPrivacy } from '@/services/messagingPrivacy';
import type { PrivacySettings, VisibilityLevel } from '@/types/privacy.types';

/**
 * Privacy controls rendered directly inside Settings.
 *
 * Every control reads and writes the same tables the Privacy Center uses, so the
 * two surfaces can never disagree. Nothing here is a local-only preference.
 */

interface BlockedPerson {
  id: string;
  name: string;
}

function Row({
  icon: Icon,
  label,
  description,
  children,
}: {
  icon: typeof MessageSquare;
  label: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border py-3 last:border-b-0">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0">
          <p className="text-sm font-medium">{label}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground text-pretty">
            {description}
          </p>
        </div>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export function PrivacyControls() {
  const { user, refreshProfile } = useAuth();
  const [settings, setSettings] = useState<PrivacySettings | null>(null);
  const [typing, setTyping] = useState(true);
  const [readReceipts, setReadReceipts] = useState(true);
  const [blocked, setBlocked] = useState<BlockedPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [privacy, messaging, blocks] = await Promise.all([
        fetchPrivacySettings(user.id),
        fetchMessagingPrivacy(user.id),
        fetchBlockedUsers(user.id),
      ]);
      setSettings(privacy);
      setTyping(messaging.typing_indicators);
      setReadReceipts(messaging.read_receipts);

      if (blocks.length > 0) {
        const { data } = await db
          .from('profiles')
          .select('id, display_name, username')
          .in('id', blocks.map((row) => row.blocked_id));
        const names = new Map(
          ((data as { id: string; display_name: string | null; username: string | null }[] | null) ?? []).map(
            (row) => [row.id, row.display_name || row.username || 'Unknown'],
          ),
        );
        setBlocked(blocks.map((row) => ({ id: row.blocked_id, name: names.get(row.blocked_id) ?? 'Unknown' })));
      } else {
        setBlocked([]);
      }
    } catch {
      toast.error('Privacy settings could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const savePrivacy = async (key: keyof PrivacySettings, value: string) => {
    if (!user || !settings) return;
    const previous = settings;
    setSettings({ ...settings, [key]: value } as PrivacySettings);
    setSaving(String(key));
    try {
      await savePrivacySettings(user.id, { [key]: value } as Partial<PrivacySettings>);
      // Changing photo visibility rotates the stored object, so the owner's own
      // avatar path changed too. Refresh it instead of showing a broken image.
      if (key === 'profile_photo') await refreshProfile();
      toast.success('Saved.');
    } catch (error) {
      setSettings(previous);
      toast.error(error instanceof Error ? error.message : 'Could not save.');
    } finally {
      setSaving(null);
    }
  };

  const saveMessaging = async (key: 'typing_indicators' | 'read_receipts', value: boolean) => {
    if (!user) return;
    setSaving(key);
    try {
      await saveMessagingPrivacy(user.id, { [key]: value });
      toast.success('Saved.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save.');
      void load();
    } finally {
      setSaving(null);
    }
  };

  const handleUnblock = async (targetId: string) => {
    if (!user) return;
    setSaving(targetId);
    try {
      await unblockUser(user.id, targetId);
      setBlocked((current) => current.filter((person) => person.id !== targetId));
      toast.success('Unblocked.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not unblock.');
    } finally {
      setSaving(null);
    }
  };

  const handleLookup = async () => {
    const term = blockQuery.trim();
    if (!term) return;
    setBlockLooking(true);
    setBlockError(null);
    setBlockCandidate(null);
    try {
      const match = await lookupUsername(term);
      if (!match) {
        setBlockError('No account uses that username.');
        return;
      }
      if (match.id === user?.id) {
        setBlockError('You cannot block yourself.');
        return;
      }
      setBlockCandidate(match);
    } catch (error) {
      setBlockError(error instanceof Error ? error.message : 'Lookup failed.');
    } finally {
      setBlockLooking(false);
    }
  };

  const handleConfirmBlock = async () => {
    if (!user || !blockCandidate) return;
    setBlockConfirming(true);
    try {
      await blockUser(user.id, blockCandidate.id);
      setBlocked((current) => [
        ...current,
        { id: blockCandidate.id, name: blockCandidate.display_name || blockCandidate.username },
      ]);
      setBlockCandidate(null);
      setBlockQuery('');
      toast.success('Blocked.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not block.');
    } finally {
      setBlockConfirming(false);
    }
  };

  const [relayAvailable, setRelayAvailable] = useState(false);
  const [pickerField, setPickerField] = useState<string | null>(null);
  const [blockQuery, setBlockQuery] = useState('');
  const [blockCandidate, setBlockCandidate] = useState<UsernameMatch | null>(null);
  const [blockLooking, setBlockLooking] = useState(false);
  const [blockConfirming, setBlockConfirming] = useState(false);
  const [blockError, setBlockError] = useState<string | null>(null);

  useEffect(() => {
    fetchSettings()
      .then((cfg) => {
        const turn = cfg.turn_servers;
        setRelayAvailable(Array.isArray(turn) && turn.length > 0);
      })
      .catch(() => setRelayAvailable(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2, 3].map((key) => (
          <Skeleton key={key} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (!settings) {
    return (
      <p className="text-sm text-muted-foreground">
        Privacy settings are unavailable right now. Reload to try again.
      </p>
    );
  }

  // These two columns ship in migration 20261219000000. If it has not been applied
  // the fields come back undefined, and a control that cannot persist must say so
  // rather than accept a change and quietly drop it.
  const schemaReady =
    settings.who_can_add_to_groups !== undefined && settings.ip_protection !== undefined;

  const visibility = (key: keyof PrivacySettings) => (
    <Select
      value={String(settings[key])}
      onValueChange={(value) => {
        if (value === 'selected') {
          setPickerField(String(key));
          return;
        }
        void savePrivacy(key, value);
      }}
      disabled={saving === String(key)}
    >
      <SelectTrigger className="w-[9.5rem]" aria-label="Visibility">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {VISIBILITY_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <div>
      <Row
        icon={MessageSquare}
        label="Message Privacy"
        description="Who can start a conversation with you."
      >
        <Select
          value={settings.message_policy ?? 'everyone'}
          onValueChange={(value) => void savePrivacy('message_policy', value)}
          disabled={saving === 'message_policy'}
        >
          <SelectTrigger className="w-[9.5rem]" aria-label="Message Privacy">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="everyone">Everyone</SelectItem>
            <SelectItem value="friend_request">Through Friend Request</SelectItem>
          </SelectContent>
        </Select>
      </Row>

      <Row
        icon={ImageIcon}
        label="Profile Photo Privacy"
        description="Who can see your profile photo."
      >
        {visibility('profile_photo')}
      </Row>

      <Row icon={Clock} label="Last Seen" description="Who can see when you were last active.">
        {visibility('last_seen')}
      </Row>

      <Row
        icon={Activity}
        label="Who Can See When I'm Online"
        description="Your live online status. This is separate from Last Seen."
      >
        {visibility('online_status')}
      </Row>

      <Row
        icon={Keyboard}
        label="Typing Indicators"
        description="Show others that you are typing."
      >
        <Switch
          checked={typing}
          disabled={saving === 'typing_indicators'}
          onCheckedChange={(next) => {
            setTyping(next);
            void saveMessaging('typing_indicators', next);
          }}
          aria-label="Typing indicators"
        />
      </Row>

      <Row
        icon={CheckCheck}
        label="Read Receipts"
        description="Let others see when you have read a message."
      >
        <Switch
          checked={readReceipts}
          disabled={saving === 'read_receipts'}
          onCheckedChange={(next) => {
            setReadReceipts(next);
            void saveMessaging('read_receipts', next);
          }}
          aria-label="Read receipts"
        />
      </Row>

      <Row
        icon={Users}
        label="Group Invitations"
        description="Who is allowed to add you to a group."
      >
        <Select
          value={settings.who_can_add_to_groups === 'everyone' ? 'everyone' : 'contacts'}
          onValueChange={(value) => void savePrivacy('who_can_add_to_groups' as keyof PrivacySettings, value)}
          disabled={!schemaReady || saving === 'who_can_add_to_groups'}
        >
          <SelectTrigger className="w-[11rem]" aria-label="Group invitations">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="everyone">Everyone</SelectItem>
            <SelectItem value="contacts">My Contacts Only</SelectItem>
          </SelectContent>
        </Select>
      </Row>

      <Row
        icon={Globe}
        label="IP Protection"
        description="Relay-only calls hide your IP address from other participants."
      >
        <Switch
          checked={Boolean(settings.ip_protection)}
          disabled={!schemaReady || saving === 'ip_protection'}
          onCheckedChange={(next) => void savePrivacy('ip_protection' as keyof PrivacySettings, String(next))}
          aria-label="IP protection"
        />
      </Row>

      {Boolean(settings.ip_protection) && (
        <p className="mt-2 rounded-md border border-border bg-muted px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          {relayAvailable
            ? 'Relay-only mode is active. Calls route through the relay server, so other participants see the relay address instead of yours. Mesta and the relay provider can still see your IP address.'
            : 'No relay (TURN) server is configured, so relay-only mode cannot be enforced. Calls still connect directly and the other participant can see your IP address. Your choice is saved and will apply once a relay is configured.'}
        </p>
      )}

      {!schemaReady && (
        <p className="mt-2 rounded-md border border-border bg-muted px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          Group invitations and IP protection need a pending database migration. They stay
          disabled until it is applied, so nothing here pretends to save.
        </p>
      )}

      <ContactPickerDialog
        open={pickerField !== null}
        field={pickerField ?? ''}
        title="Selected contacts"
        onOpenChange={(next) => {
          if (!next) setPickerField(null);
        }}
        onSaved={() => void load()}
      />

      <div className="border-b border-border py-3 last:border-b-0">
        <div className="flex items-start gap-3">
          <Ban className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">Blocked Users</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Blocked people cannot message you or see your profile.
            </p>

            <div className="mt-3 space-y-2">
              <div className="flex gap-2">
                <Input
                  value={blockQuery}
                  onChange={(event) => {
                    setBlockQuery(event.target.value);
                    setBlockCandidate(null);
                    setBlockError(null);
                  }}
                  placeholder="Exact username"
                  aria-label="Username to block"
                  className="min-w-0 flex-1"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0"
                  disabled={blockLooking || !blockQuery.trim()}
                  onClick={() => void handleLookup()}
                >
                  {blockLooking ? 'Checking…' : 'Look up'}
                </Button>
              </div>
              {blockError && <p className="text-xs text-destructive">{blockError}</p>}
              {blockCandidate && (
                <div className="rounded-md border border-border bg-muted/40 p-3">
                  <p className="text-xs text-muted-foreground">Block this account?</p>
                  <div className="mt-2 flex items-center gap-2">
                    <Avatar className="h-9 w-9 shrink-0 border border-border">
                      <AvatarImage
                        src={avatarUrl(blockCandidate.avatar_url, 64) ?? undefined}
                        alt=""
                      />
                      <AvatarFallback className="bg-secondary text-xs text-secondary-foreground">
                        {(blockCandidate.display_name || blockCandidate.username)
                          .slice(0, 2)
                          .toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {blockCandidate.display_name || blockCandidate.username}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        @{blockCandidate.username}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setBlockCandidate(null)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={blockConfirming}
                      onClick={() => void handleConfirmBlock()}
                    >
                      {blockConfirming ? 'Blocking…' : 'Block'}
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {blocked.length === 0 ? (
              <p className="mt-2 text-xs text-muted-foreground">You have not blocked anyone.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {blocked.map((person) => (
                  <li
                    key={person.id}
                    className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted/40 px-3 py-2"
                  >
                    <span className="min-w-0 truncate text-sm">{person.name}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="shrink-0"
                      disabled={saving === person.id}
                      onClick={() => void handleUnblock(person.id)}
                    >
                      Unblock
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
