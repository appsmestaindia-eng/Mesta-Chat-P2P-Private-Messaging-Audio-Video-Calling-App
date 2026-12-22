import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { avatarUrl } from '@/services/storage';
import { fetchContacts } from '@/services/api';
import { fetchAudience, saveAudience } from '@/services/privacyAudience';

interface Contact {
  id: string;
  username: string;
  displayName: string;
  avatar: string | null;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

interface Props {
  open: boolean;
  field: string;
  title: string;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
}

export function ContactPickerDialog({ open, field, title, onOpenChange, onSaved }: Props) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rows, audience] = await Promise.all([fetchContacts(), fetchAudience(field)]);
      setContacts(
        rows.map((row) => ({
          id: row.id,
          username: row.username ?? '',
          displayName: row.display_name || row.username || 'Contact',
          avatar: row.avatar_url ?? null,
        })),
      );
      setSelected(new Set(audience));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load contacts.');
    } finally {
      setLoading(false);
    }
  }, [field]);

  useEffect(() => {
    if (open) {
      setQuery('');
      void load();
    }
  }, [open, load]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return contacts;
    return contacts.filter(
      (contact) =>
        contact.displayName.toLowerCase().includes(term) ||
        contact.username.toLowerCase().includes(term),
    );
  }, [contacts, query]);

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      await saveAudience(field, Array.from(selected));
      toast.success('Selection saved.');
      onSaved?.();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save selection.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Only the contacts you pick here can see this. Everyone else is excluded.
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search contacts"
            className="pl-9"
            aria-label="Search contacts"
          />
        </div>

        <div className="max-h-[45dvh] overflow-y-auto">
          {loading ? (
            <div className="space-y-2">
              {[0, 1, 2].map((key) => (
                <Skeleton key={key} className="h-12 w-full" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {contacts.length === 0 ? 'You have no contacts yet.' : 'No contacts match that search.'}
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {filtered.map((contact) => {
                const checked = selected.has(contact.id);
                return (
                  <li key={contact.id}>
                    <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggle(contact.id)}
                        className="h-4 w-4 shrink-0 accent-primary"
                      />
                      <Avatar className="h-9 w-9 shrink-0 border border-border">
                        <AvatarImage src={avatarUrl(contact.avatar, 64) ?? undefined} alt="" />
                        <AvatarFallback className="bg-secondary text-xs text-secondary-foreground">
                          {initials(contact.displayName)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {contact.displayName}
                        </span>
                        {contact.username && (
                          <span className="block truncate text-xs text-muted-foreground">
                            @{contact.username}
                          </span>
                        )}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={() => void save()} disabled={saving || loading}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
