import { Check, FileText, ImageIcon, Loader2, Music, Search, Send, Video, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/contexts/AuthContext';
import { encryptMessage } from '@/lib/e2ee';
import {
  clearSharedPayload,
  formatBytes,
  MAX_SHARE_BYTES,
  pruneOldShares,
  readSharedPayload,
  safeDisplayName,
  validateSharedFile,
} from '@/lib/shareTarget';
import { readConversationList } from '@/lib/conversationListCache';
import { cn } from '@/lib/utils';
import { fetchConversationSummaries, sendMessage } from '@/services/api';
import { avatarUrl } from '@/services/storage';
import { uploadEncryptedMedia } from '@/services/storage';
import type { ConversationSummary, MessageType } from '@/types/types';

function initials(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/** The message_type enum has no audio member, so shared audio travels as a document. */
/** HEIC photos cannot be drawn by Android's web view or most browsers. */
const canPreview = (file: File) => file.type.startsWith('image/') && file.type !== 'image/heic';

function typeFor(file: File): MessageType {
  if (canPreview(file)) return 'image';
  if (file.type.startsWith('video/')) return 'video';
  return 'document';
}

function FileGlyph({ file }: { file: File }) {
  if (file.type.startsWith('image/')) return <ImageIcon className="h-5 w-5" />;
  if (file.type.startsWith('video/')) return <Video className="h-5 w-5" />;
  if (file.type.startsWith('audio/')) return <Music className="h-5 w-5" />;
  return <FileText className="h-5 w-5" />;
}

export default function ShareTargetPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const shareId = params.get('id');

  const [files, setFiles] = useState<File[]>([]);
  const [text, setText] = useState('');
  // Another app sent text together with files: show it before it is sent.
  const [noteWithFiles, setNoteWithFiles] = useState(false);
  const [rejected, setRejected] = useState<string[]>([]);
  const [loading, setLoading] = useState(Boolean(shareId));
  const [contacts, setContacts] = useState<ConversationSummary[]>([]);
  const [contactsError, setContactsError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Pull the payload the service worker parked, then validate every file.
  useEffect(() => {
    if (!shareId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const payload = await readSharedPayload(shareId);
        if (cancelled || !mountedRef.current) return;
        if (!payload) {
          setLoading(false);
          return;
        }
        const incoming = payload.files.map(
          (record) => new File([record.blob], safeDisplayName(record.name), { type: record.type }),
        );
        const accepted: File[] = [];
        const problems: string[] = [];
        for (const file of incoming) {
          const result = await validateSharedFile(file);
          if (result.ok) accepted.push(new File([file], file.name, { type: result.mime ?? file.type }));
          else problems.push(`${safeDisplayName(file.name)} — ${result.reason ?? 'rejected'}`);
        }
        if (cancelled || !mountedRef.current) return;
        setFiles(accepted);
        setRejected(problems);
        setNoteWithFiles(accepted.length > 0 && Boolean(payload.fields.text || payload.fields.url));
        // With files, the title is usually just the file name again.
        setText([accepted.length ? '' : payload.fields.title, payload.fields.text, payload.fields.url].filter(Boolean).join('\n'));
      } catch {
        if (mountedRef.current) setRejected(['The shared content could not be read.']);
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [shareId]);

  useEffect(() => {
    void pruneOldShares().catch(() => undefined);
  }, []);

  const loadContacts = useCallback(async () => {
    // The chats saved on this phone are there at once, also with a bad connection.
    const saved = user?.id ? await readConversationList(user.id) : null;
    if (saved && mountedRef.current) setContacts((prev) => (prev.length ? prev : saved.filter((row) => row.type === 'direct' || row.type === 'group')));
    try {
      const rows = await fetchConversationSummaries();
      if (!mountedRef.current) return;
      // Direct chats and groups are both valid share targets.
      setContacts(rows.filter((row) => row.type === 'direct' || row.type === 'group'));
      setContactsError(null);
    } catch (err) {
      if (mountedRef.current && !saved) {
        setContactsError(err instanceof Error ? err.message : 'Contacts could not be loaded.');
      }
    }
  }, [user?.id]);

  useEffect(() => {
    void loadContacts();
  }, [loadContacts]);

  // Object URLs for image previews, revoked when the file list changes.
  useEffect(() => {
    const next: Record<string, string> = {};
    for (const file of files) {
      if (canPreview(file)) next[file.name] = URL.createObjectURL(file);
    }
    setThumbs(next);
    return () => {
      for (const url of Object.values(next)) URL.revokeObjectURL(url);
    };
  }, [files]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return contacts;
    return contacts.filter((row) => {
      const name = (
        row.type === 'group' ? row.title ?? '' : row.peer_display_name || row.peer_username || ''
      ).toLowerCase();
      return name.includes(term) || (row.peer_username ?? '').toLowerCase().includes(term);
    });
  }, [contacts, query]);

  const toggle = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((row) => row !== id) : [...prev, id]));
  };

  const addFiles = async (picked: FileList | null) => {
    if (!picked?.length) return;
    const accepted: File[] = [];
    const problems: string[] = [];
    for (const file of Array.from(picked)) {
      const result = await validateSharedFile(file);
      if (result.ok) accepted.push(new File([file], file.name, { type: result.mime ?? file.type }));
      else problems.push(`${safeDisplayName(file.name)} — ${result.reason ?? 'rejected'}`);
    }
    setFiles((prev) => [...prev, ...accepted]);
    setRejected(problems);
  };

  const removeFile = (name: string) => {
    setFiles((prev) => prev.filter((file) => file.name !== name));
  };

  const canSend = Boolean(user?.id) && selected.length > 0 && (files.length > 0 || text.trim().length > 0);

  const send = async () => {
    if (!user?.id || !canSend) return;
    setSending(true);
    const total = selected.length * Math.max(files.length, 1);
    setProgress({ done: 0, total });
    let done = 0;
    try {
      for (const conversationId of selected) {
        if (files.length === 0) {
          const { ciphertext, iv } = await encryptMessage(conversationId, text.trim());
          await sendMessage({ conversation_id: conversationId, ciphertext, iv, msg_type: 'text' });
          done += 1;
          setProgress({ done, total });
          continue;
        }
        for (const [index, file] of files.entries()) {
          const { path, meta } = await uploadEncryptedMedia(conversationId, user.id, file);
          // Text shared together with files goes along as the first caption.
          const { ciphertext, iv } = await encryptMessage(conversationId, index === 0 ? text.trim() : '');
          await sendMessage({
            conversation_id: conversationId,
            ciphertext,
            iv,
            msg_type: typeFor(file),
            media_path: path,
            media_meta: meta,
          });
          done += 1;
          setProgress({ done, total });
        }
      }
      if (shareId) await clearSharedPayload(shareId).catch(() => undefined);
      toast.success(`Shared to ${selected.length} ${selected.length === 1 ? 'chat' : 'chats'}.`);
      navigate('/app');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The share could not be completed.');
    } finally {
      if (mountedRef.current) setSending(false);
    }
  };

  const cancel = async () => {
    if (shareId) await clearSharedPayload(shareId).catch(() => undefined);
    navigate('/app');
  };

  return (
    <div className="mx-auto w-full max-w-3xl pb-28">
      <div className="border-b border-border px-4 pb-5 pt-6 md:px-6">
        <p className="ed-meta">Share</p>
        <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight md:text-3xl">Share to MestaChat</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Choose who receives this. Nothing is uploaded until you press Send, and files are encrypted
          before they leave this device.
        </p>
      </div>

      {loading && (
        <div className="flex items-center gap-3 px-4 py-10 md:px-6">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Reading the shared content…</p>
        </div>
      )}

      {!loading && (
        <>
          <section className="border-b border-border px-4 py-5 md:px-6">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-serif text-lg font-bold">Attached</h2>
              <span className="ed-meta">
                {files.length} {files.length === 1 ? 'file' : 'files'}
              </span>
            </div>

            {files.length === 0 && !text && (
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                No files arrived with this share. Android Chrome does not pass files to installed web
                apps yet, so attach them here instead.
              </p>
            )}

            {files.length > 0 && (
              <ul className="mt-3 space-y-2">
                {files.map((file) => (
                  <li
                    key={file.name}
                    className="flex items-center gap-3 rounded-lg border border-border bg-card p-3"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-secondary text-secondary-foreground">
                      {thumbs[file.name] ? (
                        <img src={thumbs[file.name]} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <FileGlyph file={file} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{safeDisplayName(file.name)}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatBytes(file.size)} · {file.type || 'unknown type'}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-11 w-11 shrink-0"
                      aria-label={`Remove ${safeDisplayName(file.name)}`}
                      onClick={() => removeFile(file.name)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            {rejected.length > 0 && (
              <ul className="mt-3 space-y-1 rounded-md border border-border bg-muted px-3 py-2">
                {rejected.map((reason) => (
                  <li key={reason} className="text-xs leading-relaxed text-muted-foreground">
                    {reason}
                  </li>
                ))}
              </ul>
            )}

            <label className="mt-3 inline-flex h-11 cursor-pointer items-center gap-2 rounded-md border border-border bg-background px-4 text-sm font-medium">
              <ImageIcon className="h-4 w-4" />
              Attach files
              <input
                type="file"
                multiple
                className="sr-only"
                onChange={(event) => {
                  void addFiles(event.target.files);
                  event.target.value = '';
                }}
              />
            </label>
            <p className="mt-2 text-xs text-muted-foreground">
              Up to 25 MB per file. Executable and script files are refused.
            </p>

            {(files.length === 0 || noteWithFiles) && (
              <div className="mt-4">
                <label htmlFor="share-note" className="text-sm font-medium">
                  Message
                </label>
                <Input
                  id="share-note"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder="Add a note"
                  className="mt-1 h-11"
                />
              </div>
            )}
          </section>

          <section className="border-b border-border px-4 py-5 md:px-6">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-serif text-lg font-bold">Send to</h2>
              {selected.length > 0 && (
                <span className="ed-meta">
                  {selected.length} selected
                </span>
              )}
            </div>

            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search contacts"
                aria-label="Search contacts"
                className="h-11 pl-9"
              />
            </div>

            {contactsError && (
              <p className="mt-3 text-sm text-muted-foreground">{contactsError}</p>
            )}

            {!contactsError && filtered.length === 0 && (
              <p className="mt-3 text-sm text-muted-foreground">
                {contacts.length === 0
                  ? 'No conversations yet. Start a chat first, then share again.'
                  : 'No conversation matches that search.'}
              </p>
            )}

            {filtered.length > 0 && (
              <ul className="mt-3">
                {filtered.map((row) => {
                  const isGroup = row.type === 'group';
                  const name = isGroup
                    ? row.title || 'Group chat'
                    : row.peer_display_name || row.peer_username || 'Direct message';
                  const avatar = isGroup ? row.avatar_url : row.peer_avatar_url;
                  const subtitle = isGroup
                    ? `${row.member_count} ${row.member_count === 1 ? 'member' : 'members'}`
                    : row.peer_username
                      ? `@${row.peer_username}`
                      : null;
                  const isOn = selected.includes(row.id);
                  return (
                    <li key={row.id}>
                      <button
                        type="button"
                        onClick={() => toggle(row.id)}
                        aria-pressed={isOn}
                        className={cn(
                          'flex min-h-[64px] w-full items-center gap-3 border-b border-border px-1 py-3 text-left transition-colors',
                          isOn ? 'bg-muted/60' : 'hover:bg-muted/40',
                        )}
                      >
                        <Avatar className="h-11 w-11 shrink-0 border border-border">
                          <AvatarImage src={avatarUrl(avatar, 88) ?? undefined} alt="" />
                          <AvatarFallback className="bg-secondary text-secondary-foreground">
                            {initials(name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{name}</p>
                          {subtitle && (
                            <p className="truncate text-sm text-muted-foreground">{subtitle}</p>
                          )}
                        </div>
                        <span
                          className={cn(
                            'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border',
                            isOn
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border text-transparent',
                          )}
                        >
                          <Check className="h-4 w-4" />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background px-4 py-3 md:px-6">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-3">
          <Button type="button" variant="outline" className="h-12 shrink-0" onClick={() => void cancel()}>
            Cancel
          </Button>
          <Button
            type="button"
            className="h-12 flex-1 gap-2"
            disabled={!canSend || sending}
            onClick={() => void send()}
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {sending ? `Sending ${progress.done}/${progress.total}` : 'Send'}
          </Button>
        </div>
      </div>
    </div>
  );
}
