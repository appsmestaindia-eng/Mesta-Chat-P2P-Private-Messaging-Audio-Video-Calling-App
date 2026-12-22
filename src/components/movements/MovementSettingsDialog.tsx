import { Check, CircleDot, Loader2, MoreVertical, Star, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { type ContactEntry, fetchContacts } from '@/services/api';
import {
  fetchMovementSettings,
  type MovementAudience,
  type MovementSettings,
  saveMovementSettings,
} from '@/services/movementSettings';
import { fetchMutedStoryAuthors, setStoryMuted } from '@/services/storyPrivacy';

const AUDIENCE_LABEL: Record<MovementAudience, string> = {
  everyone: 'Everyone',
  contacts: 'My Contacts',
  selected: 'Selected Contacts',
  fav_friends: 'Fav Friends',
  nobody: 'Nobody',
};

const VIEW_OPTIONS: MovementAudience[] = ['everyone', 'contacts', 'selected', 'fav_friends'];
const INTERACT_OPTIONS: MovementAudience[] = [
  'everyone',
  'contacts',
  'selected',
  'fav_friends',
  'nobody',
];

type Picker = 'selected' | 'hidden' | 'fav' | 'muted' | null;

function Row({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium leading-snug">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-border pt-3 first:border-t-0 first:pt-0">
      <h3 className="ed-meta mb-1">{title}</h3>
      <div className="divide-y divide-border/60">{children}</div>
    </section>
  );
}

export function MovementSettingsDialog() {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<MovementSettings | null>(null);
  const [contacts, setContacts] = useState<ContactEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [picker, setPicker] = useState<Picker>(null);
  const [muted, setMuted] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [next, people, mutedIds] = await Promise.all([
        fetchMovementSettings(),
        fetchContacts(),
        fetchMutedStoryAuthors(),
      ]);
      setSettings(next);
      setContacts(people);
      setMuted(mutedIds);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Settings could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  /** Optimistic write: the control moves immediately, the server is the truth. */
  const update = async (patch: Partial<MovementSettings>, key: string) => {
    if (!settings) return;
    const previous = settings;
    setSettings({ ...settings, ...patch });
    setSaving(key);
    try {
      const saved = await saveMovementSettings(patch);
      setSettings(saved);
    } catch (err) {
      setSettings(previous);
      toast.error(err instanceof Error ? err.message : 'That change could not be saved.');
    } finally {
      setSaving(null);
    }
  };

  const nameOf = useMemo(() => {
    const map = new Map(contacts.map((person) => [person.id, person.display_name || person.username]));
    return (id: string) => map.get(id) ?? 'Someone';
  }, [contacts]);

  const pickerIds =
    picker === 'selected'
      ? (settings?.selected_contacts ?? [])
      : picker === 'hidden'
        ? (settings?.hidden_from ?? [])
        : picker === 'fav'
          ? (settings?.fav_friends ?? [])
          : muted;

  const togglePickerId = (id: string) => {
    if (!settings || !picker) return;
    if (picker === 'muted') {
      const next = muted.includes(id) ? muted.filter((item) => item !== id) : [...muted, id];
      setMuted(next);
      void setStoryMuted(id, next.includes(id)).catch((err: unknown) => {
        setMuted(muted);
        toast.error(err instanceof Error ? err.message : 'That change could not be saved.');
      });
      return;
    }
    const current =
      picker === 'selected'
        ? settings.selected_contacts
        : picker === 'hidden'
          ? settings.hidden_from
          : settings.fav_friends;
    const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
    void update(
      picker === 'selected'
        ? { selected_contacts: next }
        : picker === 'hidden'
          ? { hidden_from: next }
          : { fav_friends: next },
      picker === 'selected' ? 'selected_contacts' : picker === 'hidden' ? 'hidden_from' : 'fav_friends',
    );
  };

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-12 w-12 shrink-0"
        onClick={() => setOpen(true)}
        aria-label="Moments settings"
      >
        <MoreVertical className="h-5 w-5" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-serif text-2xl">
              <CircleDot className="h-5 w-5 text-primary" />
              Moments Settings
            </DialogTitle>
            <DialogDescription>
              Every change saves immediately and is enforced by the server, not just this screen.
            </DialogDescription>
          </DialogHeader>

          {loading || !settings ? (
            <div className="space-y-3 py-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : (
            <div className="space-y-5">
              <Section title="Privacy">
                <Row
                  title="Who can view my Movements?"
                  description="People outside this audience cannot load your Movements at all."
                >
                  <Select
                    value={settings.view_audience}
                    onValueChange={(value) =>
                      void update({ view_audience: value as MovementAudience }, 'view_audience')
                    }
                  >
                    <SelectTrigger className="h-10 w-[9.5rem]" aria-label="Who can view my Movements">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {VIEW_OPTIONS.map((option) => (
                        <SelectItem key={option} value={option}>
                          {AUDIENCE_LABEL[option]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Row>

                <Row
                  title="Who can Like my Movements?"
                  description="Applies only while likes are allowed."
                >
                  <Select
                    value={settings.like_audience}
                    onValueChange={(value) =>
                      void update({ like_audience: value as MovementAudience }, 'like_audience')
                    }
                    disabled={!settings.allow_likes}
                  >
                    <SelectTrigger className="h-10 w-[9.5rem]" aria-label="Who can like my Movements">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {INTERACT_OPTIONS.map((option) => (
                        <SelectItem key={option} value={option}>
                          {AUDIENCE_LABEL[option]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Row>

                <Row
                  title="Who can Reply to my Movements?"
                  description="Replies arrive as private encrypted messages, never public comments."
                >
                  <Select
                    value={settings.reply_audience}
                    onValueChange={(value) =>
                      void update({ reply_audience: value as MovementAudience }, 'reply_audience')
                    }
                    disabled={!settings.allow_replies}
                  >
                    <SelectTrigger className="h-10 w-[9.5rem]" aria-label="Who can reply to my Movements">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {INTERACT_OPTIONS.map((option) => (
                        <SelectItem key={option} value={option}>
                          {AUDIENCE_LABEL[option]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Row>

                <Row
                  title="Hide My Movements From"
                  description="These people never see your Movements, whatever the audience above says."
                >
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 gap-1.5"
                    onClick={() => setPicker('hidden')}
                  >
                    <Users className="h-4 w-4" />
                    {settings.hidden_from.length}
                  </Button>
                </Row>

                <Row
                  title="Selected Contacts"
                  description="Used when an audience is set to Selected Contacts."
                >
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 gap-1.5"
                    onClick={() => setPicker('selected')}
                  >
                    <Users className="h-4 w-4" />
                    {settings.selected_contacts.length}
                  </Button>
                </Row>

                <Row
                  title="Fav Friends"
                  description="Your inner circle. Pick Fav Friends as an audience to share a private update with them in one tap."
                >
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 gap-1.5"
                    onClick={() => setPicker('fav')}
                  >
                    <Star className="h-4 w-4" />
                    {settings.fav_friends.length}
                  </Button>
                </Row>
              </Section>

              <Section title="Interactions">
                <Row
                  title="Allow Likes"
                  description="When off, the Like control disappears from your Movements for everyone."
                >
                  <Switch
                    checked={settings.allow_likes}
                    onCheckedChange={(checked) => void update({ allow_likes: checked }, 'allow_likes')}
                    aria-label="Allow likes"
                  />
                </Row>

                <Row
                  title="Allow Private Replies"
                  description="When off, nobody can send you a private reply from a Movement."
                >
                  <Switch
                    checked={settings.allow_replies}
                    onCheckedChange={(checked) =>
                      void update({ allow_replies: checked }, 'allow_replies')
                    }
                    aria-label="Allow private replies"
                  />
                </Row>
              </Section>

              <Section title="Viewing Preferences">
                <Row
                  title="Video Sound by Default"
                  description="Start Movement videos with sound. You can still mute any clip in the viewer."
                >
                  <Switch
                    checked={settings.video_sound_default}
                    onCheckedChange={(checked) =>
                      void update({ video_sound_default: checked }, 'video_sound_default')
                    }
                    aria-label="Video sound by default"
                  />
                </Row>

                <Row
                  title="Muted Accounts"
                  description="Their Movements stay out of your list. They are never told."
                >
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 gap-1.5"
                    onClick={() => setPicker('muted')}
                  >
                    <Users className="h-4 w-4" />
                    {muted.length}
                  </Button>
                </Row>
              </Section>

              {saving && (
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Saving…
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={picker !== null} onOpenChange={(next) => !next && setPicker(null)}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {picker === 'selected'
                ? 'Selected Contacts'
                : picker === 'hidden'
                  ? 'Hide My Movements From'
                  : picker === 'fav'
                    ? 'Fav Friends'
                    : 'Muted Accounts'}
            </DialogTitle>
            <DialogDescription>
              {picker === 'selected'
                ? 'Only these people can see your Movements when an audience is set to Selected Contacts.'
                : picker === 'hidden'
                  ? 'These people will never see your Movements.'
                  : picker === 'fav'
                    ? 'Choose Fav Friends as an audience to share a Movement with exactly these people.'
                    : 'Their Movements are hidden from your list.'}
            </DialogDescription>
          </DialogHeader>

          {contacts.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              You have no contacts yet. Start a direct conversation and they will appear here.
            </p>
          ) : (
            <ul className="max-h-[50dvh] space-y-1 overflow-y-auto">
              {contacts.map((person) => {
                const checked = pickerIds.includes(person.id);
                return (
                  <li key={person.id}>
                    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md px-2 hover:bg-muted/50">
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => togglePickerId(person.id)}
                        aria-label={person.display_name || person.username}
                      />
                      <span className="min-w-0 flex-1 truncate text-sm">
                        {person.display_name || person.username}
                      </span>
                      {checked && <Check className="h-4 w-4 shrink-0 text-primary" />}
                    </label>
                  </li>
                );
              })}
            </ul>
          )}

          <p className="text-xs text-muted-foreground">
            {pickerIds.length} selected
            {pickerIds.length > 0 && ` · ${pickerIds.slice(0, 3).map(nameOf).join(', ')}`}
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}
