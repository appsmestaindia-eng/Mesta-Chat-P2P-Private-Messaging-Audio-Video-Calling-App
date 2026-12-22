import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Camera, Crown, Loader2, Shield, ShieldOff, Trash2, UserMinus, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  fetchConversation,
  fetchMembers,
  removeMember,
  setMemberRole,
  transferOwnership,
  updateConversationAvatar,
  updateConversationTitle,
  type MemberRow,
} from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { ImageLightbox } from '@/components/common/ImageLightbox';
import { AvatarCropDialog } from '@/components/profile/AvatarCropDialog';
import { uploadAvatar } from '@/services/storage';
import { PushToggleCard } from '@/components/notifications/PushToggleCard';
import { GroupPermissionsDialog } from '@/components/chat/GroupPermissionsDialog';

const ROLE_LABEL: Record<string, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
};

export default function GroupSettingsPage() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const { user } = useAuth();
  const [conversation, setConversation] = useState<{
    id: string;
    title: string | null;
    avatar_url?: string | null;
  } | null>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [savingTitle, setSavingTitle] = useState(false);
  const [permissionsOpen, setPermissionsOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [transferTo, setTransferTo] = useState('');
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);

  const load = () => {
    if (!conversationId) return;
    setLoading(true);
    Promise.all([fetchConversation(conversationId), fetchMembers(conversationId)])
      .then(([conv, rows]) => {
        setConversation(conv);
        setTitle(conv?.title ?? '');
        setMembers(rows);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'This group could not be loaded.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  const myRole = (members.find((member) => member.user_id === user?.id)?.role ?? 'member') as string;
  const canManage = myRole === 'owner' || myRole === 'admin';

  const saveTitle = async () => {
    if (!conversationId) return;
    const next = title.trim();
    if (!next || next === conversation?.title) return;
    setSavingTitle(true);
    try {
      await updateConversationTitle(conversationId, next);
      toast.success('Group name updated');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not rename the group');
    } finally {
      setSavingTitle(false);
    }
  };

  const changeRole = async (member: MemberRow, role: 'admin' | 'member') => {
    if (!conversationId) return;
    setBusyId(member.user_id);
    try {
      await setMemberRole(conversationId, member.user_id, role);
      toast.success(role === 'admin' ? 'Promoted to admin' : 'Admin removed');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not change the role');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (member: MemberRow) => {
    if (!conversationId) return;
    setBusyId(member.user_id);
    try {
      await removeMember(conversationId, member.user_id);
      toast.success('Member removed');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not remove the member');
    } finally {
      setBusyId(null);
    }
  };

  const admins = members.filter((member) => (member.role as string) === 'admin');

  const confirmTransfer = async () => {
    if (!conversationId || !user || !transferTo) return;
    setTransferring(true);
    try {
      await transferOwnership(conversationId, transferTo, user.id);
      toast.success('Ownership transferred');
      setTransferOpen(false);
      setTransferTo('');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not transfer ownership');
    } finally {
      setTransferring(false);
    }
  };

  const changePhoto = async (blob: Blob) => {
    if (!conversationId) return;
    setPhotoBusy(true);
    try {
      const file = new File([blob], 'group.jpg', { type: 'image/jpeg' });
      const url = await uploadAvatar(`group-${conversationId}`, file);
      await updateConversationAvatar(conversationId, url);
      toast.success('Group photo updated');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update the group photo');
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async () => {
    if (!conversationId) return;
    setPhotoBusy(true);
    try {
      await updateConversationAvatar(conversationId, null);
      toast.success('Group photo removed');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not remove the group photo');
    } finally {
      setPhotoBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  if (error || !conversation) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-10">
        <p className="text-sm text-destructive">{error ?? 'This group no longer exists.'}</p>
        <Button asChild variant="ghost" className="mt-4 h-11">
          <Link to="/app/chats">Back to chats</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 px-4 py-6 md:px-6">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="icon" className="h-10 w-10" aria-label="Back">
          <Link to={`/app/chats/${conversation.id}`}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <h1 className="min-w-0 flex-1 truncate font-serif text-xl font-bold md:text-2xl">
          Group settings
        </h1>
      </div>

      <PushToggleCard />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Group photo</CardTitle>
          <CardDescription className="text-sm">
            {canManage ? 'Shown to every member of this group.' : 'Only admins can change this.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex items-center gap-4">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border border-border bg-muted">
            {conversation.avatar_url ? (
              <button
                type="button"
                className="h-full w-full"
                aria-label="View group photo"
                onClick={() => setPhotoOpen(true)}
              >
                <img
                  src={conversation.avatar_url}
                  alt="Group photo"
                  className="h-full w-full object-cover"
                />
              </button>
            ) : (
              <span className="flex h-full w-full items-center justify-center text-lg font-semibold text-muted-foreground">
                {(conversation.title || 'G').slice(0, 1).toUpperCase()}
              </span>
            )}
            {photoBusy && (
              <span className="absolute inset-0 flex items-center justify-center bg-background/70">
                <Loader2 className="h-5 w-5 animate-spin" />
              </span>
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <label
              className={cn(
                'inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-border px-4 text-sm font-medium transition-colors hover:bg-muted',
                (!canManage || photoBusy) && 'pointer-events-none opacity-50',
              )}
            >
              <Camera className="h-4 w-4" />
              {conversation.avatar_url ? 'Change photo' : 'Add photo'}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={!canManage || photoBusy}
                onChange={(event) => {
                  const picked = event.target.files?.[0] ?? null;
                  event.target.value = '';
                  if (picked) setCropFile(picked);
                }}
              />
            </label>
            {conversation.avatar_url && (
              <Button
                type="button"
                variant="ghost"
                className="h-9 justify-start gap-2 text-destructive hover:bg-destructive/10"
                disabled={!canManage || photoBusy}
                onClick={() => void removePhoto()}
              >
                <Trash2 className="h-4 w-4" />
                Remove photo
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Group name</CardTitle>
          <CardDescription className="text-sm">
            {canManage ? 'Only admins can change this.' : 'Only admins can change this.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 md:flex-row">
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={60}
            disabled={!canManage}
            className="h-11 flex-1"
          />
          <Button
            type="button"
            className="h-11 shrink-0"
            disabled={!canManage || savingTitle || title.trim() === (conversation.title ?? '')}
            onClick={() => void saveTitle()}
          >
            {savingTitle ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Permissions</CardTitle>
          <CardDescription className="text-sm">
            Control who can send messages, add members, start calls and pin messages.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full md:w-auto"
            onClick={() => setPermissionsOpen(true)}
          >
            <Shield className="mr-2 h-4 w-4" />
            {canManage ? 'Manage permissions' : 'View permissions'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Members</CardTitle>
          <CardDescription className="text-sm">
            {members.length} {members.length === 1 ? 'member' : 'members'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {members.map((member) => {
            const role = member.role as string;
            const isOwner = role === 'owner';
            const isSelf = member.user_id === user?.id;
            return (
              <div
                key={member.user_id}
                className="flex items-center gap-3 rounded-lg border border-border p-3"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {(member.profile?.display_name || member.profile?.username || '?')
                    .slice(0, 1)
                    .toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {member.profile?.display_name || member.profile?.username || 'Member'}
                    {isSelf ? ' (you)' : ''}
                  </p>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    {isOwner && <Crown className="h-3 w-3" />}
                    {role === 'admin' && <Shield className="h-3 w-3" />}
                    {ROLE_LABEL[role] ?? 'Member'}
                  </p>
                </div>
                {canManage && !isOwner && !isSelf && (
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className={cn('h-9 w-9', role === 'admin' && 'bg-muted')}
                      aria-label={role === 'admin' ? 'Remove admin' : 'Make admin'}
                      disabled={busyId === member.user_id}
                      onClick={() =>
                        void changeRole(member, role === 'admin' ? 'member' : 'admin')
                      }
                    >
                      {role === 'admin' ? (
                        <ShieldOff className="h-4 w-4" />
                      ) : (
                        <Shield className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 text-destructive hover:bg-destructive/10"
                      aria-label="Remove member"
                      disabled={busyId === member.user_id}
                      onClick={() => void remove(member)}
                    >
                      <UserMinus className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Invite links</CardTitle>
          <CardDescription className="text-sm leading-relaxed">
            Create, copy and revoke invite links for this group.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline" className="h-11 w-full gap-2">
            <Link to={`/app/chats/${conversation.id}/invite`}>
              <Users className="h-4 w-4" />
              Manage invite links
            </Link>
          </Button>
        </CardContent>
      </Card>

      {myRole === 'owner' && admins.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Transfer ownership</CardTitle>
            <CardDescription className="text-sm leading-relaxed">
              Hand this group to another admin. You become an admin and lose owner rights.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 md:flex-row">
            <Select value={transferTo} onValueChange={setTransferTo}>
              <SelectTrigger className="h-11 flex-1">
                <SelectValue placeholder="Choose an admin" />
              </SelectTrigger>
              <SelectContent>
                {admins.map((member) => (
                  <SelectItem key={member.user_id} value={member.user_id}>
                    {member.profile?.display_name || member.profile?.username || 'Admin'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              className="h-11 shrink-0"
              disabled={!transferTo}
              onClick={() => setTransferOpen(true)}
            >
              Transfer
            </Button>
          </CardContent>
        </Card>
      )}

      <AlertDialog open={transferOpen} onOpenChange={setTransferOpen}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Transfer group ownership?</AlertDialogTitle>
            <AlertDialogDescription className="text-pretty">
              {(() => {
                const target = admins.find((member) => member.user_id === transferTo);
                const name = target?.profile?.display_name || target?.profile?.username || 'this admin';
                return `You will make ${name} the owner of this group. You will become an admin and will no longer be able to transfer ownership back unless the new owner does it.`;
              })()}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={transferring}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={transferring}
              onClick={(event) => {
                event.preventDefault();
                void confirmTransfer();
              }}
            >
              {transferring ? 'Transferring…' : 'Transfer ownership'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Granular permissions</CardTitle>
          <CardDescription className="text-sm leading-relaxed">
            Per-admin permissions, temporary admin expiry and join-request approval need dedicated
            tables that cannot be created in this environment. They are not shown as switches here
            because a switch that saves nothing is worse than no switch.
          </CardDescription>
        </CardHeader>
      </Card>
      <ImageLightbox
        src={conversation.avatar_url ?? null}
        alt={conversation.title ?? 'Group photo'}
        open={photoOpen}
        onOpenChange={setPhotoOpen}
      />
      <AvatarCropDialog
        file={cropFile}
        open={Boolean(cropFile)}
        onOpenChange={(next) => {
          if (!next) setCropFile(null);
        }}
        onCropped={(blob) => {
          setCropFile(null);
          void changePhoto(blob);
        }}
        title="Crop group photo"
      />
      {conversationId && (
        <GroupPermissionsDialog
          conversationId={conversationId}
          open={permissionsOpen}
          onOpenChange={setPermissionsOpen}
          canManage={canManage}
        />
      )}
    </div>
  );
}
