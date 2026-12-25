import { useBackCloses } from '@/hooks/useBackCloses';
import { playRecordCancel, playRecordStart, playRecordStop } from '@/lib/sounds';
import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import {
  Camera,
  Clock,
  Eye,
  Loader2,
  Lock,
  MapPin,
  Mic,
  Paperclip,
  Plus,
  Send,
  Smile,
  Square,
  X,
  Pause,
  Play,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { enqueue } from '@/lib/outbox';
import { encryptMessage } from '@/lib/e2ee';
import { createScheduledMessage } from '@/services/scheduledMessages';
import { ScheduleMessageDialog } from './ScheduleMessageDialog';
import { sendMessage } from '@/services/api';
import { scheduleMessage } from '@/services/chatTools';
import { LocationShareDialog } from './LocationShareDialog';
import { InAppCamera } from './InAppCamera';
import { encryptLocation, type LocationPayload } from '@/lib/location';
import { MestaSendIcon } from '@/components/chat/MestaSendIcon';
import { uploadEncryptedMedia } from '@/services/storage';
import { sendPeek, VIEW_ONCE_EXPIRY_OPTIONS } from '@/services/peek';
import { fetchDirectPeer } from '@/services/api';
import { isOnline, waitForOnline } from '@/lib/presence';
import { DIRECT_LIMIT } from '@/lib/p2pTransfer';
import type { TypingKind } from '@/lib/typing';
import DirectTransferDialog from '@/components/chat/DirectTransferDialog';
import { cn } from '@/lib/utils';
import type { Message, MessageType } from '@/types/types';
import type { ReplyPreview } from './MessageBubble';

const QUICK_EMOJI = ['😀', '😂', '🥰', '😍', '😎', '🤔', '😢', '😮', '👍', '🙏', '🔥', '🎉', '❤️', '✨', '💯', '👀', '☕', '🌙'];

const MAX_RECORDING_SECONDS = 120;
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const MEDIA_RETENTION_DAYS = 7;

interface MessageComposerProps {
  conversationId: string;
  userId: string;
  keyAvailable: boolean;
  replyTo: ReplyPreview | null;
  onCancelReply: () => void;
  onOptimistic: (message: Message) => void;
  onSent: (message: Message, tempId?: string) => void;
  onSendFailed: (tempId: string) => void;
  /** Set when the user arrived from a notification Reply action. */
  autoFocus?: boolean;
}

function formatDuration(total: number): string {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function MessageComposer({
  conversationId,
  userId,
  keyAvailable,
  replyTo,
  onCancelReply,
  onOptimistic,
  onSent,
  onSendFailed,
  autoFocus = false,
}: MessageComposerProps) {
  // The box keeps its own text. A letter only redraws the buttons beside it when
  // the box becomes empty or stops being empty.
  const textRef = useRef('');
  const [hasText, setHasText] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const [sending, setSending] = useState(false);
  /** View Once: the next message can be opened exactly once. */
  const [peekMode, setPeekMode] = useState(false);
  /** Self-destruct timer for an unread View Once message, in seconds. */
  const [peekExpiry, setPeekExpiry] = useState<number | null>(null);
  const longPressTimer = useRef<number | null>(null);
  const longPressFired = useRef(false);

  const clearLongPress = () => {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const startLongPress = () => {
    longPressFired.current = false;
    clearLongPress();
    longPressTimer.current = window.setTimeout(() => {
      longPressFired.current = true;
      setScheduleOpen(true);
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(10);
    }, 500);
  };

  const handleSendClick = () => {
    // A long press already opened the scheduler; do not also send.
    if (longPressFired.current) {
      longPressFired.current = false;
      return;
    }
    void sendText();
  };
  const [uploading, setUploading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [pendingVoice, setPendingVoice] = useState<{ file: File; url: string; duration: number } | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [caption, setCaption] = useState('');
  const [directFiles, setDirectFiles] = useState<File[]>([]);
  const [directPeerId, setDirectPeerId] = useState<string | null>(null);
  const [pendingMedia, setPendingMedia] = useState<{
    file: File;
    url: string;
    type: MessageType;
  } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [emojiOpen, setEmojiOpen] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const measuredRef = useRef(0);
  /** Texts go out one after another, so quick messages keep their order. */
  const sendQueueRef = useRef<Promise<void>>(Promise.resolve());
  const fileRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const secondsRef = useRef(0);
  const cancelledRef = useRef(false);

  // Arriving from a notification Reply action: put the caret in the composer so
  // the user can type immediately instead of hunting for the input.
  useEffect(() => {
    if (!autoFocus) return;
    const el = textareaRef.current;
    if (!el) return;
    const timer = window.setTimeout(() => el.focus(), 120);
    return () => window.clearTimeout(timer);
  }, [autoFocus]);

  const noteText = (value: string) => {
    textRef.current = value;
    setHasText(value.trim().length > 0);
    const el = textareaRef.current;
    if (!el) return;
    const grew = value.length > measuredRef.current;
    measuredRef.current = value.length;
    // Measuring lays out the whole chat again, so typing within a line skips it.
    if (grew && el.style.height && el.scrollHeight <= el.clientHeight) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  };

  const setText = (value: string) => {
    if (textareaRef.current) textareaRef.current.value = value;
    noteText(value);
  };

  useEffect(() => {
    if (replyTo) textareaRef.current?.focus();
  }, [replyTo]);

  const cleanupRecorder = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
    setRecording(false);
    setSeconds(0);
  };

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleAt, setScheduleAt] = useState('');

  const sendText = async () => {
    const body = textRef.current.trim();
    if (!body || !keyAvailable || !userId) return;

    if (peekMode) {
      setSending(true);
      try {
        const row = await sendPeek({
          conversationId,
          userId,
          msgType: 'text',
          text: body,
          replyToId: replyTo?.id ?? null,
          expiresInSeconds: peekExpiry,
        });
        setText('');
        onCancelReply();
        setPeekMode(false);
        setPeekExpiry(null);
        onSent(row);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'The View Once message could not be sent.');
      } finally {
        setSending(false);
      }
      return;
    }

    // Paint the bubble first. Encryption and the network round trip happen after
    // the message is already on screen, so the composer never feels blocked.
    const messageId = crypto.randomUUID();
    const tempId = `temp-${messageId}`;
    const replyId = replyTo?.id ?? null;
    onOptimistic({
      id: tempId,
      conversation_id: conversationId,
      sender_id: userId,
      ciphertext: body,
      iv: '',
      msg_type: 'text',
      media_path: null,
      media_meta: null,
      reply_to_id: replyId,
      created_at: new Date().toISOString(),
      expires_at: null,
      deleted_for_everyone: false,
      edited_at: null,
      optimistic_plaintext: body,
    } as unknown as Message);
    setText('');
    if (replyId) onCancelReply();
    // The bubble is on screen, so the next message can be typed and sent now.
    sendQueueRef.current = sendQueueRef.current.then(() =>
      deliverText(messageId, tempId, body, replyId),
    );
  };

  const deliverText = async (
    messageId: string,
    tempId: string,
    body: string,
    replyId: string | null,
  ) => {
    let encrypted: { ciphertext: string; iv: string } | null = null;
    try {
      encrypted = await encryptMessage(conversationId, body);
      const row = await sendMessage({
        id: messageId,
        conversation_id: conversationId,
        ciphertext: encrypted.ciphertext,
        iv: encrypted.iv,
        msg_type: 'text',
        reply_to_id: replyId,
        preview_text: body.slice(0, 200),
      });
      onSent(row, tempId);
    } catch (err) {
      if (encrypted) {
        // Encryption succeeded, delivery did not. Keep the bubble on screen and
        // hand the ciphertext to the outbox so it survives a reload and retries.
        await enqueue({
          id: messageId,
          temp_id: tempId,
          conversation_id: conversationId,
          ciphertext: encrypted.ciphertext,
          iv: encrypted.iv,
          msg_type: 'text',
          media_path: null,
          media_meta: null,
          reply_to_id: replyId,
          preview_text: body.slice(0, 200),
          account_id: userId,
          created_at: new Date().toISOString(),
        }).catch(() => undefined);
        toast.message('Message queued — it will send when you are back online.');
      } else {
        onSendFailed(tempId);
        toast.error(err instanceof Error ? err.message : 'Message could not be sent.');
      }
    }
  };


  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) return;
    let enterToSend = true;
    try {
      enterToSend = localStorage.getItem('mesta:enter-to-send') !== 'false';
    } catch {
      enterToSend = true;
    }
    if (!enterToSend) return;
    event.preventDefault();
    void sendText();
  };

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = '';
    void handleFiles(picked);
  };

  // The camera hands over a File directly, so the upload path takes an array
  // rather than an input event. Everything below is the original logic.
  const handleFiles = async (picked: File[]) => {
    if (!picked.length) return;

    // Tell the other side what is being sent instead of leaving them on a
    // generic "typing" indicator while the file uploads.
    const first = picked[0];
    const attachKind: TypingKind = first.type.startsWith('image/')
      ? 'photo'
      : first.type.startsWith('video/')
        ? 'video'
        : 'document';
    window.dispatchEvent(new CustomEvent('mesta:attaching', { detail: attachKind }));

    if (!keyAvailable || !userId) {
      toast.error('Waiting for the encryption key on this device.');
      return;
    }
    if (picked.some((f) => f.size > DIRECT_LIMIT)) {
      toast.error('Direct transfer supports files up to 2 GB.');
      return;
    }

    // Above the storage limit: never upload, always go peer-to-peer. Everything
    // over the limit is queued and transferred one file after another.
    const large = picked.filter((f) => f.size > MAX_UPLOAD_BYTES);
    const small = picked.filter((f) => f.size <= MAX_UPLOAD_BYTES);

    if (large.length) {
      const { peerId } = await fetchDirectPeer(conversationId, userId);
      if (!peerId) {
        toast.error('Direct transfer needs a one-to-one conversation.');
        return;
      }
      // Presence is the only source of truth for "online" — the same channel
      // the chat header reads. A peer who is reconnecting after a network
      // change appears within a second or two, so give them a moment instead
      // of failing on the first read.
      if (!isOnline(peerId)) {
        const waiting = toast.loading('Waiting for the recipient to come online…');
        const arrived = await waitForOnline(peerId, 6000);
        toast.dismiss(waiting);
        if (!arrived) {
          toast.error(
            'Recipient is currently offline. Both users must be online for secure direct transfer.',
          );
          return;
        }
      }
      setDirectPeerId(peerId);
      setDirectFiles(large);
    }

    if (small.length === 1) {
      const file = small[0];
      const msgType: MessageType = file.type.startsWith('image/')
        ? 'image'
        : file.type.startsWith('video/')
          ? 'video'
          : 'document';
      setCaption(textRef.current);
      setPendingMedia({ file, url: URL.createObjectURL(file), type: msgType });
    } else if (small.length > 1) {
      void sendMany(small);
    }
  };

  const discardMedia = () => {
    setPendingMedia((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
  };

  useBackCloses(Boolean(pendingMedia) && !uploading, discardMedia);

  const uploadAndSend = async (file: File, type: MessageType, captionText: string) => {
    if (!userId) throw new Error('Not signed in.');
    if (peekMode) {
      const row = await sendPeek({
        conversationId,
        userId,
        msgType: type,
        text: captionText,
        file,
        replyToId: replyTo?.id ?? null,
        expiresInSeconds: peekExpiry,
      });
      onSent(row);
      return row;
    }
    const { path, meta } = await uploadEncryptedMedia(conversationId, userId, file);
    const { ciphertext, iv } = await encryptMessage(conversationId, captionText);
    const row = await sendMessage({
      conversation_id: conversationId,
      ciphertext,
      iv,
      msg_type: type,
      media_path: path,
      media_meta: meta,
      reply_to_id: replyTo?.id ?? null,
    });
    onSent(row);
    return row;
  };

  // Several small files picked at once: upload them in order so the thread
  // keeps the order the user selected.
  const sendMany = async (files: File[]) => {
    setUploading(true);
    let sent = 0;
    try {
      for (const file of files) {
        const type: MessageType = file.type.startsWith('image/')
          ? 'image'
          : file.type.startsWith('video/')
            ? 'video'
            : 'document';
        await uploadAndSend(file, type, '');
        sent += 1;
      }
      toast.success(`${sent} files sent.`);
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Attachments could not be sent.';
      toast.error(sent > 0 ? `${sent} of ${files.length} files sent. ${reason}` : reason);
    } finally {
      setUploading(false);
    }
  };

  const sendMedia = async () => {
    if (!pendingMedia || !userId) return;
    setUploading(true);
    try {
      await uploadAndSend(pendingMedia.file, pendingMedia.type, caption.trim());
      setText('');
      onCancelReply();
      discardMedia();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Attachment could not be sent.');
    } finally {
      setUploading(false);
    }
  };

  const finishRecording = (mimeType: string) => {
    const duration = secondsRef.current;
    const chunks = chunksRef.current;
    chunksRef.current = [];
    cleanupRecorder();
    if (cancelledRef.current || !chunks.length) return;

    const blob = new Blob(chunks, { type: mimeType || 'audio/webm' });
    const extension = mimeType.includes('mp4') ? 'm4a' : 'webm';
    const file = new File([blob], `voice-${Date.now()}.${extension}`, {
      type: blob.type || 'audio/webm',
    });

    window.dispatchEvent(new CustomEvent('mesta:recording', { detail: false }));
    playRecordStop();
    setPendingVoice({ file, url: URL.createObjectURL(blob), duration });
  };

  const discardVoice = () => {
    setPendingVoice((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
    setPreviewPlaying(false);
  };

  const togglePreview = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (previewPlaying) {
      audio.pause();
      setPreviewPlaying(false);
      return;
    }
    void audio.play();
    setPreviewPlaying(true);
  };

  const sendVoice = async () => {
    if (!pendingVoice) return;
    if (peekMode) {
      setUploading(true);
      try {
        const row = await sendPeek({
          conversationId,
          userId,
          msgType: 'voice',
          file: pendingVoice.file,
          mediaMeta: { duration: pendingVoice.duration },
          replyToId: replyTo?.id ?? null,
          expiresInSeconds: peekExpiry,
        });
        onSent(row);
        onCancelReply();
        discardVoice();
        setPeekMode(false);
        setPeekExpiry(null);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'The View Once message could not be sent.');
      } finally {
        setUploading(false);
      }
      return;
    }
    setUploading(true);
    try {
      const { path, meta } = await uploadEncryptedMedia(conversationId, userId, pendingVoice.file, {
        duration: pendingVoice.duration,
      });
      const { ciphertext, iv } = await encryptMessage(conversationId, '');
      const row = await sendMessage({
        conversation_id: conversationId,
        ciphertext,
        iv,
        msg_type: 'voice',
        media_path: path,
        media_meta: meta,
        reply_to_id: replyTo?.id ?? null,
      });
      onSent(row);
      onCancelReply();
      discardVoice();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Voice message could not be sent.');
    } finally {
      setUploading(false);
    }
  };

  const stopRecording = () => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  };

  const startRecording = async () => {
    if (!keyAvailable || !userId) {
      toast.error('Waiting for the encryption key on this device.');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      toast.error('Voice recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      cancelledRef.current = false;
      secondsRef.current = 0;
      setSeconds(0);

      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        finishRecording(recorder.mimeType);
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
      window.dispatchEvent(new CustomEvent('mesta:recording', { detail: true }));
      playRecordStart();

      timerRef.current = window.setInterval(() => {
        secondsRef.current += 1;
        setSeconds(secondsRef.current);
        if (secondsRef.current >= MAX_RECORDING_SECONDS) stopRecording();
      }, 1000);
    } catch {
      toast.error('Microphone access was denied.');
      cleanupRecorder();
    }
  };

  const cancelRecording = () => {
    window.dispatchEvent(new CustomEvent('mesta:recording', { detail: false }));
    playRecordCancel();
    cancelledRef.current = true;
    stopRecording();
    cleanupRecorder();
  };

  const insertEmoji = (emoji: string) => {
    setText(`${textRef.current}${emoji}`);
    setEmojiOpen(false);
    textareaRef.current?.focus();
  };

  const busy = sending || uploading;
  const canSend = keyAvailable && hasText && !busy;

  /**
   * A location is an ordinary E2EE message: the payload is encrypted with the
   * conversation key before it leaves the device, and `preview_text` carries
   * only the word "Location" so no coordinate reaches a plaintext column or a
   * lock-screen preview.
   */
  const handleShareLocation = async (payload: LocationPayload): Promise<string | null> => {
    const messageId = crypto.randomUUID();
    const tempId = `temp-${messageId}`;
    const replyId = replyTo?.id ?? null;
    onOptimistic({
      id: tempId,
      conversation_id: conversationId,
      sender_id: userId,
      ciphertext: '',
      iv: '',
      msg_type: 'location',
      media_path: null,
      media_meta: null,
      reply_to_id: replyId,
      created_at: new Date().toISOString(),
      expires_at: null,
      deleted_for_everyone: false,
      edited_at: null,
      optimistic_plaintext: null,
    } as unknown as Message);
    onCancelReply();
    try {
      const { ciphertext, iv } = await encryptLocation(conversationId, payload);
      const row = await sendMessage({
        id: messageId,
        conversation_id: conversationId,
        ciphertext,
        iv,
        msg_type: 'location',
        reply_to_id: replyId,
        preview_text: 'Location',
      });
      onSent(row, tempId);
      return row.id;
    } catch (err) {
      onSendFailed(tempId);
      throw err;
    }
  };

  return (
    <>
    <div className="shrink-0 border-t border-border bg-background pb-[var(--inset-bottom)]">
      {!keyAvailable && (
        <div className="flex items-start gap-2 border-b border-border bg-muted px-4 py-2.5 md:px-6">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <p className="text-xs leading-relaxed text-muted-foreground">
            <span className="font-semibold text-foreground">Encryption key not on this device.</span>{' '}
            Open this chat on another signed-in device so it can share the key with this browser.
          </p>
        </div>
      )}

      {peekMode && (
        <div className="border-b border-border bg-accent/10 px-4 py-2 md:px-6">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 shrink-0 text-accent" />
            <p className="min-w-0 flex-1 text-xs leading-relaxed text-foreground">
              <span className="font-semibold">View Once is on.</span> The recipient can open this
              once, then it is gone.
            </p>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={() => {
                setPeekMode(false);
                setPeekExpiry(null);
              }}
              aria-label="Turn off View Once"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-6">
            <span className="text-[11px] text-muted-foreground">If unopened, delete after</span>
            {VIEW_ONCE_EXPIRY_OPTIONS.map((option) => (
              <button
                key={option.label}
                type="button"
                onClick={() => setPeekExpiry(option.seconds)}
                aria-pressed={peekExpiry === option.seconds}
                className={cn(
                  'h-7 rounded-full border px-2.5 text-[11px] font-medium transition-colors',
                  peekExpiry === option.seconds
                    ? 'border-accent bg-accent text-accent-foreground'
                    : 'border-border text-muted-foreground hover:bg-muted',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {replyTo && (
        <div className="flex items-center gap-2 border-b border-border bg-muted px-4 py-2 md:px-6">
          <div className="min-w-0 flex-1 border-l-2 border-accent pl-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">
              Replying to {replyTo.senderName}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {replyTo.text ?? 'Encrypted message'}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 w-9 shrink-0"
            onClick={onCancelReply}
            aria-label="Cancel reply"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      {pendingMedia && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/80 p-4">
          <div className="w-full max-w-lg overflow-hidden rounded-lg border border-border bg-card shadow-lg">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <p className="text-sm font-semibold">Send attachment</p>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={discardMedia}
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto bg-muted p-3">
              {pendingMedia.type === 'image' ? (
                <img
                  src={pendingMedia.url}
                  alt="Attachment preview"
                  className="mx-auto max-h-[52vh] w-auto rounded-md object-contain"
                />
              ) : pendingMedia.type === 'video' ? (
                <video
                  src={pendingMedia.url}
                  controls
                  playsInline
                  className="mx-auto max-h-[52vh] w-full rounded-md bg-foreground"
                />
              ) : (
                <div className="flex items-center gap-3 rounded-md bg-card p-4">
                  <Paperclip className="h-5 w-5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{pendingMedia.file.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {Math.max(1, Math.round(pendingMedia.file.size / 1024))} KB
                    </p>
                  </div>
                </div>
              )}
            </div>
            <div className="border-t border-border px-4 py-3">
              <Textarea
                value={caption}
                onChange={(event) => setCaption(event.target.value)}
                placeholder="Add a caption…"
                rows={2}
                className="mb-3 min-h-11 resize-none bg-card px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => setPeekMode((value) => !value)}
                aria-pressed={peekMode}
                className={cn(
                  'mb-3 flex w-full items-center gap-2 rounded-md border px-3 py-2 text-left transition-colors',
                  peekMode
                    ? 'border-accent bg-accent/10'
                    : 'border-border hover:bg-muted',
                )}
              >
                <Eye
                  className={cn('h-4 w-4 shrink-0', peekMode ? 'text-accent' : 'text-muted-foreground')}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-foreground">View Once</span>
                  <span className="block text-[11px] text-muted-foreground">
                    {peekMode ? 'Opens once, then it is gone' : 'Send as a normal attachment'}
                  </span>
                </span>
                <span
                  className={cn(
                    'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                    peekMode ? 'bg-accent text-accent-foreground' : 'bg-muted text-muted-foreground',
                  )}
                >
                  {peekMode ? 'On' : 'Off'}
                </span>
              </button>
              <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="ghost" onClick={discardMedia} disabled={uploading}>
                Discard
              </Button>
              <Button type="button" onClick={() => void sendMedia()} disabled={uploading}>
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {peekMode ? 'Send View Once' : 'Send'}
              </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {pendingVoice && (
        <audio ref={audioRef} src={pendingVoice.url} onEnded={() => setPreviewPlaying(false)} />
      )}

      {(recording || pendingVoice) && (
        <div className="flex flex-wrap items-center gap-3 border-b border-border bg-secondary px-4 py-2.5 md:px-6">
          {hasText && !recording && (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-12 w-12 shrink-0 rounded-full"
            onClick={() => setScheduleOpen(true)}
            disabled={!keyAvailable || busy}
            aria-label="Schedule message"
          >
            <Clock className="h-5 w-5" />
          </Button>
        )}

        {recording ? (
            <>
              <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-accent" />
              <span className="text-sm font-medium tabular-nums">{formatDuration(seconds)}</span>
              <span className="ed-meta">Recording voice message</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="ml-auto h-9 gap-1.5"
                onClick={cancelRecording}
              >
                <X className="h-4 w-4" />
                Cancel
              </Button>
            </>
          ) : pendingVoice ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9 shrink-0"
                onClick={togglePreview}
                aria-label={previewPlaying ? 'Pause preview' : 'Play preview'}
              >
                {previewPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </Button>
              <span className="text-sm font-medium tabular-nums">
                {formatDuration(pendingVoice.duration)}
              </span>
              {peekMode ? (
                <span className="flex items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-semibold text-accent">
                  <Eye className="h-3 w-3" />
                  View Once
                </span>
              ) : (
                <span className="ed-meta">Voice message ready</span>
              )}
              <div className="ml-auto flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-9 gap-1.5"
                  onClick={discardVoice}
                  disabled={uploading}
                >
                  <Trash2 className="h-4 w-4" />
                  Discard
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-9 gap-1.5"
                  onClick={() => void sendVoice()}
                  disabled={uploading}
                >
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  Send
                </Button>
              </div>
            </>
          ) : null}
        </div>
      )}

      <div className="mx-auto flex w-full max-w-3xl items-end gap-1.5 px-3 py-2 md:gap-2 md:px-6">
        <input
          ref={fileRef}
          type="file"
          accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt,.csv"
          multiple
          className="hidden"
          onChange={(event) => void handleFile(event)}
        />
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(event) => void handleFile(event)}
        />

        {!hasText && (
          <>
            <Popover open={attachOpen} onOpenChange={setAttachOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-11 w-11 shrink-0"
                  disabled={!keyAvailable || busy || recording}
                  aria-label="Add an attachment"
                >
                  {uploading ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Plus className="h-5 w-5" />
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent side="top" align="start" className="w-44 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAttachOpen(false);
                    setLocationOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm transition-colors hover:bg-muted"
                >
                  <MapPin className="h-4 w-4 text-primary" />
                  Location
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAttachOpen(false);
                    fileRef.current?.click();
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm transition-colors hover:bg-muted"
                >
                  <Paperclip className="h-4 w-4 text-muted-foreground" />
                  Attachments
                </button>
                <div className="my-1 h-px bg-border" />
                <button
                  type="button"
                  onClick={() => {
                    setAttachOpen(false);
                    setPeekMode((value) => !value);
                  }}
                  aria-pressed={peekMode}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm transition-colors hover:bg-muted"
                >
                  <Eye className="h-4 w-4 text-accent" />
                  <span className="min-w-0 flex-1 text-left">View Once</span>
                  {peekMode && (
                    <span className="shrink-0 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-foreground">
                      On
                    </span>
                  )}
                </button>
              </PopoverContent>
            </Popover>

          </>
        )}

        <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="hidden h-11 w-11 shrink-0 sm:flex"
              disabled={recording}
              aria-label="Insert emoji"
            >
              <Smile className="h-5 w-5" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-64 p-2">
            <div className="grid grid-cols-6 gap-1">
              {QUICK_EMOJI.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => insertEmoji(emoji)}
                  className="flex h-9 items-center justify-center rounded-md text-lg transition-colors hover:bg-muted"
                  aria-label={`Insert ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </PopoverContent>
        </Popover>

        <Textarea
          ref={textareaRef}
          defaultValue=""
          onChange={(event) => noteText(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={keyAvailable ? 'Write a message…' : 'Waiting for the encryption key…'}
          rows={1}
          disabled={recording}
          className={cn(
            'min-h-11 flex-1 resize-none border-input bg-card px-3 py-2.5 text-sm leading-relaxed',
            'max-h-[132px] focus-visible:ring-1 focus-visible:ring-ring',
          )}
        />

        {!hasText && !recording && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-12 w-12 shrink-0 rounded-full"
            onClick={() => setCameraOpen(true)}
            disabled={!keyAvailable || busy}
            aria-label="Open camera"
          >
            <Camera className="h-5 w-5" />
          </Button>
        )}

        {recording ? (
          <Button
            type="button"
            size="icon"
            className="h-12 w-12 shrink-0 rounded-full"
            onClick={stopRecording}
            aria-label="Stop and send voice message"
          >
            <Square className="h-4 w-4" />
          </Button>
        ) : hasText ? (
          <Button
            type="button"
            size="icon"
            className="h-12 w-12 shrink-0 rounded-full"
            onClick={handleSendClick}
            onPointerDown={startLongPress}
            onPointerUp={clearLongPress}
            onPointerLeave={clearLongPress}
            onPointerCancel={clearLongPress}
            onContextMenu={(event) => event.preventDefault()}
            disabled={!canSend}
            aria-label="Send message. Long press to schedule."
          >
            {sending ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <MestaSendIcon className="h-5 w-5 transition-transform duration-150 active:scale-90" />
            )}
          </Button>
        ) : (
          <Button
            type="button"
            size="icon"
            className="h-12 w-12 shrink-0 rounded-full"
            onClick={() => void startRecording()}
            disabled={!keyAvailable || busy}
            aria-label="Record a voice message"
          >
            <Mic className="h-5 w-5" />
          </Button>
        )}
      </div>

      <ScheduleMessageDialog
        open={scheduleOpen}
        onOpenChange={setScheduleOpen}
        preview={scheduleOpen ? textRef.current : ''}
        onConfirm={async (when) => {
          const body = textRef.current.trim();
          if (!body) return;
          const { ciphertext, iv } = await encryptMessage(conversationId, body);
          await createScheduledMessage({
            conversationId,
            senderId: userId,
            ciphertext,
            iv,
            scheduledFor: when,
          });
          setText('');
          onCancelReply();
          toast.success('Message scheduled.');
        }}
      />

      <InAppCamera
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(file) => void handleFiles([file])}
      />

      <LocationShareDialog
        conversationId={conversationId}
        open={locationOpen}
        onOpenChange={setLocationOpen}
        onShare={handleShareLocation}
      />

      <DirectTransferDialog
        open={directFiles.length > 0 && Boolean(directPeerId)}
        onOpenChange={(next) => {
          if (!next) {
            setDirectFiles([]);
            setDirectPeerId(null);
          }
        }}
        role="sender"
        conversationId={conversationId}
        userId={userId}
        peerId={directPeerId ?? ''}
        files={directFiles}
      />
    </div>

    </>
  );
}
