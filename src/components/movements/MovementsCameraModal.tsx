import { useBackCloses } from '@/hooks/useBackCloses';
import {
  AlertCircle,
  Camera,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  SwitchCamera,
  Video,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { snapshotFile } from '@/lib/fileSnapshot';
import { Button } from '@/components/ui/button';
import {
  recordCameraStartup,
  releaseCameraStream,
  takeCameraStream,
} from '@/lib/cameraStream';

export interface CameraCapturedMedia {
  file: File;
  kind: 'image' | 'video';
  previewUrl: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onCapture: (media: CameraCapturedMedia) => void;
}

export function MovementsCameraModal({ open, onClose, onCapture }: Props) {
  useBackCloses(open, onClose);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [mode, setMode] = useState<'photo' | 'video'>('photo');
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [streamReady, setStreamReady] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  /** Wall-clock start of the New Movement tap, used to measure real startup. */
  const openedAtRef = useRef<number | null>(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(async (facing: 'environment' | 'user') => {
    stopStream();
    setStarting(true);
    setStreamReady(false);
    setCameraError(null);

    try {
      // A stream warmed up on the New Movement tap is handed over here, so the
      // viewport usually has frames on its very first paint.
      const stream = await takeCameraStream(facing);
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        void video.play().catch(() => undefined);
      }
    } catch (err: unknown) {
      const error = err as { name?: string };
      if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
        setCameraError(
          'Camera permission was denied. Enable camera access in your browser settings, then retry.',
        );
      } else if (error?.name === 'NotFoundError' || error?.name === 'OverconstrainedError') {
        setCameraError('No camera was found on this device.');
      } else {
        setCameraError(
          'Could not start the camera. Please check your camera permissions and try again.',
        );
      }
    } finally {
      setStarting(false);
    }
  }, [stopStream]);

  useEffect(() => {
    if (open) {
      if (openedAtRef.current === null) openedAtRef.current = performance.now();
      void startCamera(facingMode);
    } else {
      stopStream();
      releaseCameraStream();
      setStreamReady(false);
      if (timerRef.current) clearInterval(timerRef.current);
      setIsRecording(false);
      setRecordSeconds(0);
    }
    return () => {
      stopStream();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [open, facingMode, startCamera, stopStream]);

  const toggleCameraFacing = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
  };

  // Photo capture via Canvas
  const takePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Flip horizontally if front camera
    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `movement-photo-${Date.now()}.jpg`, { type: 'image/jpeg' });
        const previewUrl = URL.createObjectURL(file);
        stopStream();
        onCapture({ file, kind: 'image', previewUrl });
      },
      'image/jpeg',
      0.92,
    );
  };

  // Video recording
  const startRecording = () => {
    if (!streamRef.current) return;
    recordedChunksRef.current = [];

    const candidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
      'video/mp4',
    ];
    let mimeType = 'video/webm';
    for (const cand of candidates) {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(cand)) {
        mimeType = cand;
        break;
      }
    }

    try {
      const recorder = new MediaRecorder(streamRef.current, { mimeType });
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
        const file = new File([blob], `movement-video-${Date.now()}.${ext}`, { type: mimeType });
        const previewUrl = URL.createObjectURL(file);
        stopStream();
        onCapture({ file, kind: 'video', previewUrl });
      };

      recorder.start(200);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setRecordSeconds(0);

      timerRef.current = window.setInterval(() => {
        setRecordSeconds((sec) => {
          if (sec >= 59) {
            // max 60s
            stopRecording();
            return 60;
          }
          return sec + 1;
        });
      }, 1000);
    } catch {
      setCameraError('Video recording is not supported on this browser or camera stream.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleCaptureClick = () => {
    if (mode === 'photo') {
      takePhoto();
    } else {
      if (isRecording) {
        stopRecording();
      } else {
        startRecording();
      }
    }
  };

  const handleGallerySelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const isVideo = file.type.startsWith('video/');
    // Copy the bytes while the picker grant is still valid; the editor may stay
    // open long enough for Android to revoke the content:// URI.
    void snapshotFile(file)
      .then((snap) => {
        const previewUrl = URL.createObjectURL(snap);
        stopStream();
        onCapture({ file: snap, kind: isVideo ? 'video' : 'image', previewUrl });
      })
      .catch(() => {
        toast.error('That file could not be read. Please pick it again.');
      });
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      {/* Top Header Controls */}
      <div className="flex items-center justify-between p-4 z-10 bg-gradient-to-b from-black/80 to-transparent">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          className="h-10 w-10 text-white hover:bg-white/20 rounded-full"
          aria-label="Close camera"
        >
          <X className="h-6 w-6" />
        </Button>

        {/* Mode Selector (Photo / Video) */}
        <div className="flex items-center rounded-full bg-black/40 p-1 border border-white/20 backdrop-blur-sm">
          <button
            type="button"
            disabled={isRecording}
            onClick={() => setMode('photo')}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
              mode === 'photo' ? 'bg-primary text-white' : 'text-white/70 hover:text-white'
            }`}
          >
            Photo
          </button>
          <button
            type="button"
            disabled={isRecording}
            onClick={() => setMode('video')}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
              mode === 'video' ? 'bg-primary text-white' : 'text-white/70 hover:text-white'
            }`}
          >
            Video
          </button>
        </div>

        {/* Camera Flip */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={isRecording}
          onClick={toggleCameraFacing}
          className="h-10 w-10 text-white hover:bg-white/20 rounded-full"
          aria-label="Switch camera"
        >
          <SwitchCamera className="h-5 w-5" />
        </Button>
      </div>

      {/* Camera Viewport */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-zinc-950">
        <video
          ref={videoRef}
          playsInline
          autoPlay
          muted
          className={`h-full w-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`}
          onCanPlay={() => {
            setStreamReady(true);
            if (openedAtRef.current !== null) {
              recordCameraStartup(performance.now() - openedAtRef.current);
              openedAtRef.current = null;
            }
          }}
        />

        {(starting || !streamReady) && !cameraError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/60">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-medium">Starting camera…</p>
            <p className="text-xs text-white/50">Your camera opens the moment it is ready.</p>
          </div>
        )}

        {cameraError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 bg-black/80 text-center">
            <AlertCircle className="h-12 w-12 text-destructive" />
            <p className="max-w-xs text-sm text-white/90">{cameraError}</p>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="secondary"
                className="gap-2 bg-white/10 hover:bg-white/20 text-white"
                onClick={() => void startCamera(facingMode)}
              >
                <RefreshCw className="h-4 w-4" />
                Retry
              </Button>
              <Button
                type="button"
                className="bg-primary text-white hover:bg-primary/90"
                onClick={() => galleryInputRef.current?.click()}
              >
                Open Gallery
              </Button>
            </div>
          </div>
        )}

        {/* Recording Timer Badge */}
        {isRecording && (
          <div className="absolute top-4 flex items-center gap-2 rounded-full bg-red-600/90 px-3.5 py-1 text-xs font-bold text-white shadow-lg backdrop-blur-sm animate-pulse">
            <span className="h-2 w-2 rounded-full bg-white" />
            <span>00:{recordSeconds < 10 ? `0${recordSeconds}` : recordSeconds}</span>
          </div>
        )}
      </div>

      {/* Hidden Gallery Input */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={handleGallerySelect}
      />

      {/* Bottom Bar: Left Gallery | Centre Shutter | Right Mode / Flip */}
      <div className="flex items-center justify-around px-8 py-6 z-10 bg-gradient-to-t from-black/90 via-black/50 to-transparent">
        {/* Left: Gallery access */}
        <button
          type="button"
          disabled={isRecording}
          onClick={() => galleryInputRef.current?.click()}
          className="flex flex-col items-center gap-1 text-white/80 hover:text-white transition-opacity disabled:opacity-40"
          aria-label="Open gallery"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-white/30 bg-white/10 backdrop-blur-sm">
            <ImageIcon className="h-6 w-6" />
          </div>
          <span className="text-[11px] font-medium">Gallery</span>
        </button>

        {/* Centre: Shutter Button */}
        <button
          type="button"
          onClick={handleCaptureClick}
          aria-label={mode === 'photo' ? 'Take photo' : isRecording ? 'Stop recording' : 'Start recording'}
          className={`flex h-20 w-20 items-center justify-center rounded-full border-4 border-white transition-transform active:scale-95 ${
            isRecording
              ? 'bg-red-600 ring-4 ring-red-400/50'
              : mode === 'video'
              ? 'bg-red-500'
              : 'bg-white'
          }`}
        >
          {isRecording ? (
            <span className="h-7 w-7 rounded-sm bg-white" />
          ) : mode === 'video' ? (
            <Video className="h-8 w-8 text-white" />
          ) : (
            <Camera className="h-8 w-8 text-black" />
          )}
        </button>

        {/* Right: Camera Switcher quick shortcut */}
        <button
          type="button"
          disabled={isRecording}
          onClick={toggleCameraFacing}
          className="flex flex-col items-center gap-1 text-white/80 hover:text-white transition-opacity disabled:opacity-40"
          aria-label="Switch camera"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-white/30 bg-white/10 backdrop-blur-sm">
            <SwitchCamera className="h-6 w-6" />
          </div>
          <span className="text-[11px] font-medium">Flip</span>
        </button>
      </div>
    </div>
  );
}
