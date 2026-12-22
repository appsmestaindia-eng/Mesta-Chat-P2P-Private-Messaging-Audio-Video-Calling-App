import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Loader2, Search, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { createConversation, fetchContacts, type ContactEntry } from '@/services/api';
import { cn } from '@/lib/utils';
import { usePresence } from '@/hooks/use-presence';
import { toast } from 'sonner';

interface CreateGroupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function initials(contact: ContactEntry): string {
  const source = contact.display_name || contact.username || '?';
  return source.slice(0, 1).toUpperCase();
}

export function CreateGroupDialog({ open, onOpenChange }: CreateGroupDialogProps) {
  // Same presence channel as the chat header — never `last_seen_at`.
  const onlineIds = usePresence();
  const navigate = useNavigate();
  const [step, setStep] = useState<'people' | 'details'>('people');
  const [contacts, setContacts] = useState<ContactEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchContacts()
      .then((rows) => {
        if (!cancelled) setContacts(rows);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Contacts could not be loaded.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (open) return;
    setStep('people');
    setQuery('');
    setSelected([]);
    setTitle('');
    setError(null);
  }, [open]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return contacts;
    return contacts.filter((contact) => {
      const name = (contact.display_name || '').toLowerCase();
      return name.includes(term) || contact.username.toLowerCase().includes(term);
    });
  }, [contacts, query]);

  const selectedContacts = contacts.filter((contact) => selected.includes(contact.id));

  const toggle = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const selectAll = () => setSelected(filtered.map((contact) => contact.id));
  const clearAll = () => setSelected([]);

  const create = async () => {
    const name = title.trim();
    if (!name || selected.length === 0) return;
    setCreating(true);
    setError(null);
    try {
      const conversationId = await createConversation('group', name, selected);
      toast.success('Group created');
      onOpenChange(false);
      navigate(`/app/chats/${conversationId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The group could not be created.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] max-w-[calc(100%-2rem)] flex-col md:max-w-lg">
        <DialogHeader>
          <DialogTitle className="pr-8 font-serif text-xl font-bold">
            {step === 'people' ? 'Create a group' : 'Name your group'}
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed">
            {step === 'people'
              ? 'Pick people you already talk to. Up to 100 members.'
              : `${selected.length} ${selected.length === 1 ? 'person' : 'people'} selected.`}
          </DialogDescription>
        </DialogHeader>

        {step === 'people' ? (
          <>
            <div className="relative mt-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search contacts"
                className="h-11 pl-9"
              />
            </div>

            {selectedContacts.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selectedContacts.map((contact) => (
                  <button
                    key={contact.id}
                    type="button"
                    onClick={() => toggle(contact.id)}
                    className="flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
                  >
                    {contact.display_name || contact.username}
                    <X className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}

            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">
                {selected.length} selected
              </span>
              <div className="flex gap-1">
                <Button type="button" variant="ghost" size="sm" className="h-8" onClick={selectAll}>
                  Select all
                </Button>
                <Button type="button" variant="ghost" size="sm" className="h-8" onClick={clearAll}>
                  Clear
                </Button>
              </div>
            </div>

            <div className="mt-1 min-h-0 flex-1 overflow-y-auto">
              {loading && (
                <div className="flex items-center justify-center py-10 text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              )}
              {!loading && error && <p className="py-6 text-sm text-destructive">{error}</p>}
              {!loading && !error && filtered.length === 0 && (
                <div className="py-10 text-center">
                  <Users className="mx-auto h-6 w-6 text-muted-foreground" />
                  <p className="mt-2 text-sm text-muted-foreground">
                    {contacts.length === 0
                      ? 'You have no contacts yet. Start a chat first.'
                      : 'No contacts match that search.'}
                  </p>
                </div>
              )}
              {!loading &&
                filtered.map((contact) => {
                  const active = selected.includes(contact.id);
                  return (
                    <button
                      key={contact.id}
                      type="button"
                      onClick={() => toggle(contact.id)}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-muted',
                        active && 'bg-muted',
                      )}
                    >
                      <span className="relative shrink-0">
                        {contact.avatar_url ? (
                          <img
                            src={contact.avatar_url}
                            alt=""
                            className="h-10 w-10 rounded-full object-cover"
                          />
                        ) : (
                          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                            {initials(contact)}
                          </span>
                        )}
                        {onlineIds.has(contact.id) && (
                          <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card bg-primary" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {contact.display_name || contact.username}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          @{contact.username}
                          {onlineIds.has(contact.id) ? ' · online' : ''}
                        </span>
                      </span>
                      <span
                        className={cn(
                          'flex h-5 w-5 shrink-0 items-center justify-center rounded border',
                          active ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                        )}
                      >
                        {active && <Check className="h-3.5 w-3.5" />}
                      </span>
                    </button>
                  );
                })}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">{selected.length} selected</span>
              <Button
                type="button"
                className="h-11"
                disabled={selected.length === 0}
                onClick={() => setStep('details')}
              >
                Next
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="mt-2 space-y-2">
              <label htmlFor="group-name" className="text-sm font-medium">
                Group name
              </label>
              <Input
                id="group-name"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Weekend plans"
                maxLength={60}
                className="h-11"
              />
              <p className="text-xs text-muted-foreground">
                A group photo can be added from the group settings after creation.
              </p>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
              <Button type="button" variant="ghost" className="h-11" onClick={() => setStep('people')}>
                Back
              </Button>
              <Button
                type="button"
                className="h-11"
                disabled={creating || title.trim().length === 0}
                onClick={() => void create()}
              >
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create group'}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
