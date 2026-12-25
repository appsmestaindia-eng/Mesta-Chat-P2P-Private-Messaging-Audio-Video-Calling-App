import { useBackCloses } from '@/hooks/useBackCloses';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Camera,
  Circle,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Square,
  Video,
  X,
  Zap,
  ZapOff,
} from 'lucide-react';
import { toast } from 'sonner';

interface InAppCameraProps {
  open: boolean;
  onClose: () => void;
  /** Receives the captured photo or recorded video as a File. */
  onCapture: (file: File) => void;
}

type Mode = 'photo' | 'video';

/**
 * Full-screen camera that runs inside Mesta Chat. It uses getUserMedia rather
 * than an <input capture> so the preview, lens switch, flash and recording
 * controls all live in our own UI — no external camera app is ever launched.
 */
export function InAppCamera({ open, onClose, onCapture }: InAppCameraProps) {
  useBackCloses(open, onClose);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const galleryRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<Mode>('photo');
  const [facing, setFacing] = useState<'user' | 'environment'>('environment');
  const [flashOn, setFlashOn] = useState(false);
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [preview, setPreview] = useState<{ url: string; file: File } | null>(null);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setReady(false);
  }, []);

  // Start the stream whenever the camera opens or the lens changes.
  useEffect(() => {
    if (!open || preview) return;
    let cancelled = false;

    const start = async () => {
      stopStream();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: mode === 'video',
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setReady(true);
      } catch (err) {
        const name = (err as DOMException)?.name;
        if (name === 'NotAllowedError') {
          toast.error('Camera permission was denied. Allow it in your device settings.');
        } else if (name === 'NotFoundError') {
          toast.error('No camera was found on this device.');
        } else {
          toast.error('Could not start the camera. Try the gallery instead.');
        }
        onClose();
      }
    };

    void start();
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open, facing, mode, preview, stopStream, onClose]);

  // Torch is best-effort: many Android WebViews expose it, some do not.
  useEffect(() => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    void track
      .applyConstraints({ advanced: [{ torch: flashOn } as MediaTrackConstraintSet] })
      .catch(() => undefined);
  }, [flashOn, ready]);

  // Recording timer.
  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);

  const reset = () => {
    setPreview((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return null;
    });
    setSeconds(0);
    setRecording(false);
  };

  const handleClose = () => {
    reset();
    stopStream();
    onClose();
  };

  const capturePhoto = async () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92),
    );
    if (!blob) {
      toast.error('Could not capture the photo.');
      return;
    }
    const file = new File([blob], `photo-${Date.now()}.jpg`, { type: 'image/jpeg' });
    setPreview({ url: URL.createObjectURL(blob), file });
  };

  const startRecording = () => {
    const stream = streamRef.current;
    if (!stream) return;
    chunksRef.current = [];
    // Pick a container the platform actually supports. Assuming mp4 when WebM
    // is unavailable throws on construction, and a blob whose declared type
    // does not match its bytes is what renders as a black preview.
    const candidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
      'video/mp4',
    ];
    const supported = candidates.find((type) => MediaRecorder.isTypeSupported(type));
    const recorder = supported
      ? new MediaRecorder(stream, { mimeType: supported })
      : new MediaRecorder(stream);
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      // Trust the recorder's own type over the requested one.
      const mime = recorder.mimeType || supported || 'video/webm';
      const blob = new Blob(chunksRef.current, { type: mime });
      if (blob.size === 0) {
        toast.error('The recording was empty. Please try again.');
        return;
      }
      const ext = mime.includes('mp4') ? 'mp4' : 'webm';
      const file = new File([blob], `video-${Date.now()}.${ext}`, { type: mime });
      setPreview({ url: URL.createObjectURL(blob), file });
    };
    recorder.start();
    recorderRef.current = recorder;
    setSeconds(0);
    setRecording(true);
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    recorderRef.current = null;
    setRecording(false);
  };

  const handleShutter = () => {
    if (mode === 'photo') {
      void capturePhoto();
    } else if (recording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  const handleGallery = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    onCapture(file);
    handleClose();
  };

  const confirmSend = () => {
    if (!preview) return;
    onCapture(preview.file);
    handleClose();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black">
      <div className="flex items-center justify-between px-4 py-3 text-white">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={handleClose}
          className="text-white hover:bg-white/10"
          aria-label="Close camera"
        >
          <X className="h-5 w-5" />
        </Button>
        <div className="flex items-center gap-1 rounded-full bg-white/10 p-1">
          <button
            type="button"
            onClick={() => setMode('photo')}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              mode === 'photo' ? 'bg-white text-black' : 'text-white/80'
            }`}
          >
            Photo
          </button>
          <button
            type="button"
            onClick={() => setMode('video')}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              mode === 'video' ? 'bg-white text-black' : 'text-white/80'
            }`}
          >
            Video
          </button>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setFlashOn((v) => !v)}
          className="text-white hover:bg-white/10"
          aria-label={flashOn ? 'Turn flash off' : 'Turn flash on'}
        >
          {flashOn ? <Zap className="h-5 w-5" /> : <ZapOff className="h-5 w-5" />}
        </Button>
      </div>

      <div className="relative flex-1 overflow-hidden">
        {preview ? (
          preview.file.type.startsWith('video/') ? (
            <video
              key={preview.url}
              src={preview.url}
              controls
              playsInline
              preload="auto"
              className="h-full w-full object-contain"
            />
          ) : (
            <img src={preview.url} alt="Captured" className="h-full w-full object-contain" />
          )
        ) : (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              className="h-full w-full object-cover"
            />
            {!ready && (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-white/70" />
              </div>
            )}
            {recording && (
              <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white">
                <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
              </div>
            )}
          </>
        )}
      </div>

      <div className="flex items-center justify-between px-6 py-5">
        {preview ? (
          <>
            <Button
              type="button"
              variant="ghost"
              onClick={reset}
              className="text-white hover:bg-white/10"
            >
              Retake
            </Button>
            <Button type="button" onClick={confirmSend} className="gap-2">
              <Camera className="h-4 w-4" />
              Send
            </Button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => galleryRef.current?.click()}
              className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-lg border border-white/30 bg-white/10 text-white"
              aria-label="Open gallery"
            >
              <ImageIcon className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={handleShutter}
              disabled={!ready}
              className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white disabled:opacity-40"
              aria-label={mode === 'photo' ? 'Capture photo' : recording ? 'Stop recording' : 'Start recording'}
            >
              {mode === 'photo' ? (
                <Circle className="h-12 w-12 fill-white text-white" />
              ) : recording ? (
                <Square className="h-7 w-7 fill-red-500 text-red-500" />
              ) : (
                <Circle className="h-12 w-12 fill-red-500 text-red-500" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white"
              aria-label="Switch camera"
            >
              <RefreshCw className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      <input
        ref={galleryRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={handleGallery}
      />
    </div>
  );
}
