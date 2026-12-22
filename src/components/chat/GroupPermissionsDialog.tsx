import { useEffect, useState } from 'react';
import { Loader2, Lock, MessageSquare, Phone, Pin, UserPlus } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import {
  fetchGroupPermissions,
  updateGroupPermissions,
  type GroupPermission,
  type GroupPermissions,
} from '@/services/api';
import { toast } from 'sonner';

interface GroupPermissionsDialogProps {
  conversationId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Owner and admins can edit. Everyone else sees the values read-only. */
  canManage: boolean;
}

type PermissionKey = keyof GroupPermissions;

const CONTROLS: {
  key: PermissionKey;
  icon: typeof MessageSquare;
  title: string;
  description: string;
}[] = [
  {
    key: 'who_can_send',
    icon: MessageSquare,
    title: 'Send messages',
    description: 'Who can post new messages in this group.',
  },
  {
    key: 'who_can_add_members',
    icon: UserPlus,
    title: 'Add members',
    description: 'Who can bring new people into this group.',
  },
  {
    key: 'who_can_start_calls',
    icon: Phone,
    title: 'Start calls',
    description: 'Who can begin a group audio or video call.',
  },
  {
    key: 'who_can_pin',
    icon: Pin,
    title: 'Pin messages',
    description: 'Who can pin a message to the top of the chat.',
  },
];

const OPTIONS: { value: GroupPermission; label: string }[] = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'admins', label: 'Owner and admins only' },
];

export function GroupPermissionsDialog({
  conversationId,
  open,
  onOpenChange,
  canManage,
}: GroupPermissionsDialogProps) {
  const [permissions, setPermissions] = useState<GroupPermissions | null>(null);
  const [draft, setDraft] = useState<GroupPermissions | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError(null);
    void fetchGroupPermissions(conversationId)
      .then((value) => {
        if (!active) return;
        setPermissions(value);
        setDraft(value);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'The settings could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, conversationId]);

  const dirty =
    draft !== null &&
    permissions !== null &&
    (Object.keys(draft) as PermissionKey[]).some((key) => draft[key] !== permissions[key]);

  const handleSave = async () => {
    if (!draft || !permissions) return;
    const patch: Partial<GroupPermissions> = {};
    (Object.keys(draft) as PermissionKey[]).forEach((key) => {
      if (draft[key] !== permissions[key]) patch[key] = draft[key];
    });
    if (Object.keys(patch).length === 0) {
      onOpenChange(false);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateGroupPermissions(conversationId, patch);
      setPermissions(draft);
      toast.success('Group permissions updated.');
      onOpenChange(false);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'The change was rejected by the server.';
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-balance">Group permissions</DialogTitle>
          <DialogDescription className="text-pretty">
            {canManage
              ? 'Choose who can do what in this group. Changes apply immediately and are enforced by the server.'
              : 'Only the group owner and admins can change these settings.'}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : error && !draft ? (
          <p className="rounded-lg bg-muted px-3 py-2 text-sm text-foreground">{error}</p>
        ) : draft ? (
          <div className="max-h-[60dvh] space-y-5 overflow-y-auto">
            {CONTROLS.map((control) => {
              const Icon = control.icon;
              return (
                <div key={control.key} className="space-y-2">
                  <div className="flex items-start gap-2">
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{control.title}</p>
                      <p className="text-xs text-muted-foreground text-pretty">
                        {control.description}
                      </p>
                    </div>
                  </div>
                  <RadioGroup
                    value={draft[control.key]}
                    onValueChange={(value) =>
                      setDraft((prev) =>
                        prev ? { ...prev, [control.key]: value as GroupPermission } : prev,
                      )
                    }
                    disabled={!canManage || saving}
                    className="gap-1 pl-6"
                  >
                    {OPTIONS.map((option) => (
                      <Label
                        key={option.value}
                        htmlFor={`${control.key}-${option.value}`}
                        className="flex min-h-12 cursor-pointer items-center gap-2 rounded-md px-2 text-sm font-normal hover:bg-muted"
                      >
                        <RadioGroupItem
                          id={`${control.key}-${option.value}`}
                          value={option.value}
                        />
                        {option.label}
                      </Label>
                    ))}
                  </RadioGroup>
                </div>
              );
            })}

            {!canManage && (
              <p className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="text-pretty">
                  These settings are read-only for you. Ask the group owner or an admin to change
                  them.
                </span>
              </p>
            )}

            {error && (
              <p className="rounded-lg bg-muted px-3 py-2 text-xs text-foreground">{error}</p>
            )}
          </div>
        ) : null}

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            {canManage ? 'Cancel' : 'Close'}
          </Button>
          {canManage && (
            <Button type="button" onClick={() => void handleSave()} disabled={!dirty || saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save changes
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
