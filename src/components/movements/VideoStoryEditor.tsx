import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play, Scissors, Type } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatDuration } from '@/lib/videoLimits';

export interface VideoEditResult {
  blob: Blob;
  poster: Blob | null;
  duration: number;
  text: string;
}

interface Props {
  file: File;
  onCancel: () => void;
  onConfirm: (result: VideoEditResult) => void;
}

function pickMime(): string {
  const candidates = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  for (const type of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) return type;
  }
  return 'video/webm';
}

/**
 * Real trim: the selected range is re-recorded from the decoded video into a
 * canvas stream, so the uploaded file contains only the chosen segment. Audio
 * is carried over from the source element when the browser exposes it.
 */
async function renderTrim(
  url: string,
  start: number,
  end: number,
  text: string,
  onProgress: (value: number) => void,
): Promise<{ blob: Blob; poster: Blob | null }> {
  const video = document.createElement('video');
  video.src = url;
  video.muted = false;
  video.playsInline = true;
  video.crossOrigin = 'anonymous';

  await new Promise<void>((resolve, reject) => {
    video.onloadedmetadata = () => resolve();
    video.onerror = () => reject(new Error('The video could not be decoded.'));
  });

  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth || 720;
  canvas.height = video.videoHeight || 1280;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot render the video.');

  const poster = await captureFrame(video, start, canvas);

  const source = (video as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream?.();
  const audioTracks = source ? source.getAudioTracks() : [];
  const stream = new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...audioTracks]);

  const recorder = new MediaRecorder(stream, { mimeType: pickMime() });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };

  const finished = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
  });

  video.currentTime = start;
  await new Promise<void>((resolve) => {
    video.onseeked = () => resolve();
  });

  recorder.start(200);
  await video.play();

  await new Promise<void>((resolve) => {
    const draw = () => {
      if (video.currentTime >= end || video.ended) {
        video.pause();
        if (recorder.state !== 'inactive') recorder.stop();
        resolve();
        return;
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      if (text.trim()) {
        const size = Math.round(canvas.width * 0.055);
        ctx.font = `600 ${size}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const lines = text.split('\n').slice(0, 3);
        lines.forEach((line, index) => {
          const y = canvas.height * 0.82 + index * size * 1.25;
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          const width = ctx.measureText(line).width;
          ctx.fillRect(canvas.width / 2 - width / 2 - size * 0.4, y - size * 0.7, width + size * 0.8, size * 1.4);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(line, canvas.width / 2, y);
        });
      }
      onProgress(Math.min(1, (video.currentTime - start) / Math.max(0.1, end - start)));
      requestAnimationFrame(draw);
    };
    draw();
  });

  const blob = await finished;
  for (const track of stream.getTracks()) track.stop();
  return { blob, poster };
}

async function captureFrame(video: HTMLVideoElement, at: number, canvas: HTMLCanvasElement): Promise<Blob | null> {
  try {
    video.currentTime = at;
    await new Promise<void>((resolve) => {
      video.onseeked = () => resolve();
    });
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob | null>((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.82));
  } catch {
    return null;
  }
}

export default function VideoStoryEditor({ file, onCancel, onConfirm }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [text, setText] = useState('');
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const onLoaded = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const total = Number.isFinite(video.duration) ? video.duration : 0;
    setDuration(total);
    setStart(0);
    setEnd(total);
  }, []);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      if (video.currentTime < start || video.currentTime >= end) video.currentTime = start;
      void video.play();
      setPlaying(true);
    } else {
      video.pause();
      setPlaying(false);
    }
  };

  const confirm = async () => {
    if (!url) return;
    if (end - start < 0.5) {
      setError('Select at least half a second.');
      return;
    }
    setBusy(true);
    setError(null);
    setProgress(0);
    try {
      const { blob, poster } = await renderTrim(url, start, end, text, setProgress);
      if (blob.size === 0) throw new Error('The trimmed video came out empty.');
      onConfirm({ blob, poster, duration: end - start, text: text.trim() });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The video could not be trimmed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-md border border-border bg-black">
        {url && (
          <video
            ref={videoRef}
            src={url}
            className="max-h-[42vh] w-full object-contain"
            playsInline
            onLoadedMetadata={onLoaded}
            onTimeUpdate={(event) => {
              const video = event.currentTarget;
              if (video.currentTime >= end) {
                video.pause();
                setPlaying(false);
              }
            }}
            onEnded={() => setPlaying(false)}
          />
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" className="h-11 gap-2" onClick={togglePlay} disabled={busy}>
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {playing ? 'Pause' : 'Play'}
        </Button>
        <span className="text-xs text-muted-foreground">
          {formatDuration(start)} – {formatDuration(end)} of {formatDuration(duration)}
        </span>
      </div>

      <div className="space-y-3">
        <div className="space-y-1">
          <label htmlFor="trim-start" className="ed-meta flex items-center gap-1.5">
            <Scissors className="h-3.5 w-3.5" />
            Start
          </label>
          <input
            id="trim-start"
            type="range"
            min={0}
            max={Math.max(0, duration)}
            step={0.1}
            value={start}
            disabled={busy}
            onChange={(event) => {
              const next = Math.min(Number(event.target.value), end - 0.5);
              setStart(Math.max(0, next));
              if (videoRef.current) videoRef.current.currentTime = Math.max(0, next);
            }}
            className="w-full accent-primary"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="trim-end" className="ed-meta flex items-center gap-1.5">
            <Scissors className="h-3.5 w-3.5" />
            End
          </label>
          <input
            id="trim-end"
            type="range"
            min={0}
            max={Math.max(0, duration)}
            step={0.1}
            value={end}
            disabled={busy}
            onChange={(event) => {
              const next = Math.max(Number(event.target.value), start + 0.5);
              setEnd(Math.min(duration, next));
            }}
            className="w-full accent-primary"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="video-overlay" className="ed-meta flex items-center gap-1.5">
          <Type className="h-3.5 w-3.5" />
          Text on video
        </label>
        <Input
          id="video-overlay"
          value={text}
          maxLength={80}
          disabled={busy}
          placeholder="Optional caption burned into the video"
          onChange={(event) => setText(event.target.value)}
        />
      </div>

      {busy && (
        <div className="space-y-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-primary transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <p className="text-xs text-muted-foreground">Trimming on this device…</p>
        </div>
      )}

      {error && <p className="text-xs text-destructive">{error}</p>}

      <div className="flex flex-col gap-2 md:flex-row md:justify-end">
        <Button type="button" variant="outline" className="h-12" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="button" className="h-12 gap-2" onClick={() => void confirm()} disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Use this clip
        </Button>
      </div>
    </div>
  );
}
