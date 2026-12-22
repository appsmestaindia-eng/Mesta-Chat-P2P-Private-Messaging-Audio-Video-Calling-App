import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronRight,
  ExternalLink,
  Facebook,
  Gift,
  Globe,
  Instagram,
  Link2,
  Loader2,
  MessageSquareHeart,
  Pencil,
  Users,
  Youtube,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { UsernameChangeDialog } from '@/components/profile/UsernameChangeDialog';
import { supabase } from '@/db/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { updateMyProfile } from '@/services/api';
import { AvatarCropDialog } from '@/components/profile/AvatarCropDialog';
import { avatarUrl, uploadAvatar } from '@/services/storage';
import DailyFeedbackDialog from '@/components/feedback/DailyFeedbackDialog';
import { buildInvite, shareInvite } from '@/lib/inviteMessage';
import { ensureReferralCode, referralUrl } from '@/services/referrals';

type SocialKey = 'youtube' | 'instagram' | 'facebook' | 'website' | 'other';

type SocialLinks = Record<SocialKey, string>;

interface ProfileExtra {
  about: string;
  links: SocialLinks;
}

const EMPTY_LINKS: SocialLinks = {
  youtube: '',
  instagram: '',
  facebook: '',
  website: '',
  other: '',
};

const SOCIAL_FIELDS: { key: SocialKey; label: string; placeholder: string; icon: LucideIcon }[] = [
  { key: 'youtube', label: 'YouTube', placeholder: 'youtube.com/@yourchannel', icon: Youtube },
  { key: 'instagram', label: 'Instagram', placeholder: 'instagram.com/yourhandle', icon: Instagram },
  { key: 'facebook', label: 'Facebook', placeholder: 'facebook.com/yourprofile', icon: Facebook },
  { key: 'website', label: 'Website', placeholder: 'yourdomain.com', icon: Globe },
  { key: 'other', label: 'Other link', placeholder: 'linktr.ee/yourname', icon: Link2 },
];

const ABOUT_LIMIT = 600;

function emptyExtra(): ProfileExtra {
  return { about: '', links: { ...EMPTY_LINKS } };
}

function extraKey(userId: string): string {
  return `mesta:profile-extra:${userId}`;
}

async function readExtra(userId: string): Promise<ProfileExtra> {
  const { data, error } = await supabase
    .from('profiles')
    .select('about_me, social_links')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const next = emptyExtra();
  next.about = typeof data?.about_me === 'string' ? data.about_me : '';
  const stored = (data?.social_links ?? {}) as Record<string, unknown>;
  for (const field of SOCIAL_FIELDS) {
    const value = stored[field.key];
    next.links[field.key] = typeof value === 'string' ? value : '';
  }
  return next;
}

async function writeExtra(userId: string, value: ProfileExtra): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ about_me: value.about, social_links: value.links })
    .eq('id', userId);
  if (error) throw new Error(error.message);
}

function normalizeUrl(raw: string): string {
  const value = raw.trim();
  if (!value) return '';
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

function isValidUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value) return true;
  if (/\s/.test(value)) return false;
  try {
    const url = new URL(normalizeUrl(value));
    return url.hostname.includes('.');
  } catch {
    return false;
  }
}

function displayUrl(raw: string): string {
  return raw.replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export default function ProfilePage() {
  const { user, profile, refreshProfile } = useAuth();

  const [usernameOpen, setUsernameOpen] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [removingAvatar, setRemovingAvatar] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);

  const [extra, setExtra] = useState<ProfileExtra>(emptyExtra);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [aboutDraft, setAboutDraft] = useState('');
  const [linksOpen, setLinksOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [linksDraft, setLinksDraft] = useState<SocialLinks>({ ...EMPTY_LINKS });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!user?.id) {
      setExtra(emptyExtra());
      return;
    }
    void readExtra(user.id)
      .then((value) => setExtra(value))
      .catch(() => setExtra(emptyExtra()));
  }, [user?.id]);

  const openEdit = () => {
    setDisplayName(profile?.display_name ?? '');
    setBio(profile?.bio ?? '');
    setEditOpen(true);
  };

  const saveProfile = async () => {
    if (!user) return;
    const name = displayName.trim();
    if (!name) {
      toast.error('A display name is required.');
      return;
    }
    setSaving(true);
    try {
      await updateMyProfile(user.id, { display_name: name, bio: bio.trim() });
      await refreshProfile();
      toast.success('Profile updated.');
      setEditOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The profile could not be saved.');
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  };

  const onAvatarSelected = async (blob: Blob) => {
    if (!user) return;
    setUploadingAvatar(true);
    try {
      const file = new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
      const url = await uploadAvatar(user.id, file);
      await updateMyProfile(user.id, { avatar_url: url });
      await refreshProfile();
      toast.success('Photo updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The photo could not be uploaded.');
    } finally {
      if (mountedRef.current) setUploadingAvatar(false);
    }
  };

  const removeAvatar = async () => {
    if (!user) return;
    setRemovingAvatar(true);
    try {
      await updateMyProfile(user.id, { avatar_url: null });
      await refreshProfile();
      toast.success('Photo removed.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The photo could not be removed.');
    } finally {
      if (mountedRef.current) setRemovingAvatar(false);
    }
  };

  const openAbout = () => {
    setAboutDraft(extra.about);
    setAboutOpen(true);
  };

  const saveAbout = async () => {
    if (!user) return;
    const next = aboutDraft.trim().slice(0, ABOUT_LIMIT);
    try {
      await writeExtra(user.id, { ...extra, about: next });
      setExtra((prev) => ({ ...prev, about: next }));
      setAboutOpen(false);
      toast.success('About me updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The change could not be saved.');
    }
  };

  const handleInvite = async () => {
    if (inviting) return;
    setInviting(true);
    try {
      const code = await ensureReferralCode();
      const invite = buildInvite(profile?.display_name ?? '', referralUrl(code));
      const result = await shareInvite(invite);
      if (result === 'copied') toast.success('Invite copied — paste it anywhere');
      if (result === 'failed') toast.error('Could not share the invite');
    } catch {
      toast.error('Could not create your invite link');
    } finally {
      setInviting(false);
    }
  };

  const openLinks = () => {
    setLinksDraft({ ...extra.links });
    setLinksOpen(true);
  };

  const saveLinks = async () => {
    if (!user) return;
    const invalid = SOCIAL_FIELDS.find((field) => !isValidUrl(linksDraft[field.key]));
    if (invalid) {
      toast.error(`Check the ${invalid.label} link — it does not look like a web address.`);
      return;
    }
    const next = SOCIAL_FIELDS.reduce<SocialLinks>((acc, field) => {
      acc[field.key] = normalizeUrl(linksDraft[field.key]);
      return acc;
    }, { ...EMPTY_LINKS });
    try {
      await writeExtra(user.id, { ...extra, links: next });
      setExtra((prev) => ({ ...prev, links: next }));
      setLinksOpen(false);
      toast.success('Links updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The change could not be saved.');
    }
  };

  const name = profile?.display_name || profile?.username || 'Your profile';
  const filledLinks = SOCIAL_FIELDS.filter((field) => Boolean(extra.links[field.key]));

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="border-b border-border px-4 pb-5 pt-6 md:px-6">
        <p className="ed-meta">Your account</p>
        <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight md:text-4xl">Profile</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Your photo, name and the details people see when they find you on Mesta.
        </p>
        <div className="sig-masthead-rule mt-4" />
      </div>

      <div className="px-4 pb-10 md:px-6">
        <section className="mt-6 rounded-lg border border-border bg-card p-5">
          <div className="flex flex-col gap-5 md:flex-row md:items-start">
            <div className="flex shrink-0 flex-col items-start gap-2 self-start">
              <div className="relative">
                <Avatar className="h-24 w-24 border border-border">
                  <AvatarImage src={avatarUrl(profile?.avatar_url ?? null, 192) ?? undefined} alt="" />
                  <AvatarFallback className="bg-secondary font-serif text-2xl text-secondary-foreground">
                    {initials(name)}
                  </AvatarFallback>
                </Avatar>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  aria-label="Change profile photo"
                  className="absolute -bottom-1 -right-1 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm transition-colors hover:bg-muted disabled:opacity-60"
                >
                  {uploadingAvatar ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Camera className="h-4 w-4" />
                  )}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    event.target.value = '';
                    if (file) setCropFile(file);
                  }}
                />
              </div>
              {profile?.avatar_url && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2 text-xs text-muted-foreground"
                  onClick={() => void removeAvatar()}
                  disabled={removingAvatar || uploadingAvatar}
                >
                  {removingAvatar ? 'Removing…' : 'Remove photo'}
                </Button>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <h2 className="min-w-0 break-words font-serif text-2xl font-bold">{name}</h2>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-11 w-11 shrink-0"
                  aria-label="Edit profile"
                  onClick={openEdit}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
              </div>
              <p className="break-words text-sm text-muted-foreground">@{profile?.username ?? '—'}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                This is how people find and mention you. You can change it from your profile.
              </p>
              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                {profile?.bio || 'No bio yet. Add a line about yourself.'}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge variant="secondary" className="font-normal">
                  {profile?.is_super_admin ? 'Super Admin' : profile?.role === 'admin' ? 'Administrator' : 'Member'}
                </Badge>
                {profile?.email_verified ? (
                  <Badge className="gap-1 border-transparent bg-accent font-normal text-accent-foreground">
                    <Check className="h-3 w-3" />
                    Email verified
                  </Badge>
                ) : (
                  <Badge variant="outline" className="font-normal text-muted-foreground">
                    Email unverified
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="mt-4 rounded-lg border border-border bg-card p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-serif text-lg font-bold">About me</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                A longer introduction for people who want to know more.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 shrink-0 gap-2"
              onClick={openAbout}
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
          </div>
          {extra.about ? (
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
              {extra.about}
            </p>
          ) : (
            <p className="mt-3 rounded-md border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
              Nothing here yet. Share a few lines about yourself.
            </p>
          )}
        </section>

        <section className="mt-4 rounded-lg border border-border bg-card p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-serif text-lg font-bold">Links</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                YouTube, Instagram, Facebook, your website and anything else.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 shrink-0 gap-2"
              onClick={openLinks}
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
          </div>

          {filledLinks.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {filledLinks.map((field) => {
                const Icon = field.icon;
                return (
                  <li key={field.key}>
                    <a
                      href={extra.links[field.key]}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="flex min-w-0 items-center gap-3 rounded-md border border-border bg-background px-3 py-2.5 transition-colors hover:bg-muted"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1">
                        <span className="ed-meta block">{field.label}</span>
                        <span className="block truncate text-sm text-foreground">
                          {displayUrl(extra.links[field.key])}
                        </span>
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    </a>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 rounded-md border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
              No links yet. Add the places people can find you.
            </p>
          )}
        </section>

        <section className="mt-6">
          <h2 className="mb-3 font-serif text-lg font-bold">More</h2>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setFeedbackOpen(true)}
              className="flex min-h-[56px] w-full items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-muted">
                <MessageSquareHeart className="h-4 w-4 text-muted-foreground" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">Feedback &amp; Suggestions</span>
                <span className="block text-pretty text-xs leading-relaxed text-muted-foreground">
                  Rate your experience, report a bug or suggest an improvement.
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>

            <button
              type="button"
              onClick={() => void handleInvite()}
              disabled={inviting}
              className="flex min-h-[56px] w-full items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-muted">
                {inviting ? (
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                ) : (
                  <Gift className="h-4 w-4 text-muted-foreground" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">Invite Your Friends</span>
                <span className="block text-pretty text-xs leading-relaxed text-muted-foreground">
                  Share your personal invite link.
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>

            <Link
              to="/app/referrals"
              className="flex min-h-[56px] items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-muted">
                <Users className="h-4 w-4 text-muted-foreground" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">My Referrals</span>
                <span className="block text-pretty text-xs leading-relaxed text-muted-foreground">
                  See who joined through your link.
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          </div>
        </section>
      </div>

      <DailyFeedbackDialog forceOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">Edit profile</DialogTitle>
            <DialogDescription>
              Your display name and bio are visible to people you talk to.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="display-name" className="ed-meta">
                Display name
              </Label>
              <Input
                id="display-name"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                maxLength={40}
                className="h-12"
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bio" className="ed-meta">
                Bio
              </Label>
              <Textarea
                id="bio"
                value={bio}
                onChange={(event) => setBio(event.target.value.slice(0, 160))}
                rows={4}
                maxLength={160}
                className="resize-none"
                placeholder="A line about yourself"
              />
              <p className="text-right text-xs text-muted-foreground">{bio.length}/160</p>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted px-3 py-2">
              <p className="min-w-0 flex-1 break-words text-xs leading-relaxed text-muted-foreground">
                @{profile?.username ?? '—'} is how people find you. You can update it whenever you
                need to.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={() => setUsernameOpen(true)}
              >
                Change
              </Button>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-12"
              onClick={() => setEditOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="h-12 gap-2"
              onClick={() => void saveProfile()}
              disabled={saving || !displayName.trim()}
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={aboutOpen} onOpenChange={setAboutOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">About me</DialogTitle>
            <DialogDescription>
              A longer introduction that sits alongside your bio.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="about-me" className="ed-meta">
              About me
            </Label>
            <Textarea
              id="about-me"
              value={aboutDraft}
              onChange={(event) => setAboutDraft(event.target.value.slice(0, ABOUT_LIMIT))}
              rows={6}
              maxLength={ABOUT_LIMIT}
              className="resize-none"
              placeholder="What you do, what you care about, what you are here for."
            />
            <p className="text-right text-xs text-muted-foreground">
              {aboutDraft.length}/{ABOUT_LIMIT}
            </p>
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-12"
              onClick={() => setAboutOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" className="h-12" onClick={saveAbout}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={linksOpen} onOpenChange={setLinksOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">Links</DialogTitle>
            <DialogDescription>
              Add the places people can find you. Leave a field empty to hide it.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[55vh] space-y-4 overflow-y-auto pr-1">
            {SOCIAL_FIELDS.map((field) => {
              const Icon = field.icon;
              return (
                <div key={field.key} className="space-y-2">
                  <Label htmlFor={`link-${field.key}`} className="flex items-center gap-2 text-sm">
                    <Icon className="h-4 w-4 text-muted-foreground" />
                    {field.label}
                  </Label>
                  <Input
                    id={`link-${field.key}`}
                    value={linksDraft[field.key]}
                    onChange={(event) =>
                      setLinksDraft((prev) => ({ ...prev, [field.key]: event.target.value }))
                    }
                    inputMode="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="h-12"
                    placeholder={field.placeholder}
                  />
                </div>
              );
            })}
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-12"
              onClick={() => setLinksOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" className="h-12" onClick={saveLinks}>
              Save links
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <UsernameChangeDialog
        userId={profile?.id ?? ''}
        currentUsername={profile?.username ?? ''}
        open={usernameOpen}
        onOpenChange={setUsernameOpen}
        onChanged={() => window.location.reload()}
      />
      <AvatarCropDialog
        file={cropFile}
        open={Boolean(cropFile)}
        onOpenChange={(next) => {
          if (!next) setCropFile(null);
        }}
        onCropped={(blob) => {
          setCropFile(null);
          void onAvatarSelected(blob);
        }}
      />
    </div>
  );
}
