import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play, Square, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const AUDIO_ACCEPT =
  'audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac,.aiff,.aif,.wma';

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function audioFormatLabel(file: File): string {
  const fromName = file.name.includes('.') ? file.name.split('.').pop() : '';
  if (fromName) return fromName.toUpperCase();
  const fromMime = file.type.split('/')[1];
  return fromMime ? fromMime.toUpperCase() : 'AUDIO';
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface Props {
  file: File | null;
  onChange: (file: File | null) => void;
}

export default function AudioMovementComposer({ file, onChange }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const urlRef = useRef<string | null>(null);

  const [url, setUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const releaseUrl = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    setUrl(null);
  }, []);

  // One object URL per selected file, revoked as soon as it is replaced or the
  // composer unmounts. Playback never starts on its own.
  useEffect(() => {
    releaseUrl();
    setPlaying(false);
    setCurrent(0);
    setDuration(0);
    if (!file) return;
    const next = URL.createObjectURL(file);
    urlRef.current = next;
    setUrl(next);
    return () => {
      if (urlRef.current === next) {
        URL.revokeObjectURL(next);
        urlRef.current = null;
      }
    };
  }, [file, releaseUrl]);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setRecordSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  useEffect(
    () => () => {
      recorderRef.current?.state === 'recording' && recorderRef.current.stop();
      releaseUrl();
    },
    [releaseUrl],
  );

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => setError('This audio format cannot be played in this browser.'));
    } else {
      el.pause();
    }
  };

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) {
          setError('The recording was empty.');
          return;
        }
        onChange(new File([blob], `movement-audio-${Date.now()}.webm`, { type: blob.type }));
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecordSeconds(0);
      setRecording(true);
    } catch {
      setError('Microphone access was refused. You can still choose an audio file.');
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    recorderRef.current = null;
    setRecording(false);
  };

  const clear = () => {
    audioRef.current?.pause();
    onChange(null);
    setError(null);
  };

  return (
    <div className="space-y-3">
      {!file && !recording && (
        <div className="flex flex-col gap-2">
          <Button type="button" onClick={() => void startRecording()} className="w-full">
            <Mic className="mr-2 h-4 w-4" />
            Record audio
          </Button>
          <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-accent">
            <Upload className="h-4 w-4" />
            Choose an audio file
            <input
              type="file"
              accept={AUDIO_ACCEPT}
              className="sr-only"
              onChange={(event) => {
                const next = event.target.files?.[0] ?? null;
                setError(null);
                onChange(next);
                event.target.value = '';
              }}
            />
          </label>
        </div>
      )}

      {recording && (
        <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/50 px-3 py-3">
          <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-destructive" />
          <span className="min-w-0 flex-1 text-sm tabular-nums">
            Recording {formatAudioTime(recordSeconds)}
          </span>
          <Button type="button" size="sm" variant="outline" onClick={stopRecording}>
            <Square className="mr-1.5 h-3.5 w-3.5" />
            Stop
          </Button>
        </div>
      )}

      {file && url && (
        <div className="space-y-2 rounded-lg border border-border bg-card p-3">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{file.name}</p>
              <p className="text-xs text-muted-foreground">
                {audioFormatLabel(file)} · {formatFileSize(file.size)}
              </p>
            </div>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={clear}
              aria-label="Remove audio"
              className="shrink-0"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="icon"
              onClick={togglePlay}
              aria-label={playing ? 'Pause preview' : 'Play preview'}
              className="shrink-0"
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </Button>
            <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
              {formatAudioTime(current)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 0}
              step={0.1}
              value={current}
              onChange={(event) => {
                const el = audioRef.current;
                if (!el) return;
                el.currentTime = Number(event.target.value);
                setCurrent(Number(event.target.value));
              }}
              className="min-w-0 flex-1 accent-primary"
              aria-label="Seek"
            />
            <span className="w-10 shrink-0 text-xs tabular-nums text-muted-foreground">
              {formatAudioTime(duration)}
            </span>
          </div>

          <audio
            ref={audioRef}
            src={url}
            preload="metadata"
            className="hidden"
            onLoadedMetadata={(event) => {
              const el = event.currentTarget;
              setDuration(Number.isFinite(el.duration) ? el.duration : 0);
            }}
            onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => {
              setPlaying(false);
              setCurrent(0);
            }}
            onError={() => setError('This audio format cannot be played in this browser.')}
          />

          <label
            className={cn(
              'flex cursor-pointer items-center justify-center gap-2 rounded-md border border-border px-3 py-2 text-xs font-medium hover:bg-accent',
            )}
          >
            Replace audio
            <input
              type="file"
              accept={AUDIO_ACCEPT}
              className="sr-only"
              onChange={(event) => {
                const next = event.target.files?.[0] ?? null;
                setError(null);
                onChange(next);
                event.target.value = '';
              }}
            />
          </label>
        </div>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
