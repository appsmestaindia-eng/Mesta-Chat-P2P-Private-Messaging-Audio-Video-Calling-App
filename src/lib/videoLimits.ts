export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
export const MAX_VIDEO_SECONDS = 120;

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/** Reads the real duration of a local video file without uploading it. */
export function probeVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      URL.revokeObjectURL(url);
      resolve(duration);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This video could not be read.'));
    };
    video.src = url;
  });
}

export interface VideoCheck {
  ok: boolean;
  error?: string;
  duration?: number;
}

/** Enforces the 100 MB and 2 minute limits before anything is uploaded. */
export async function checkVideoFile(file: File): Promise<VideoCheck> {
  if (!file.type.startsWith('video/')) {
    return { ok: false, error: 'Choose a video file.' };
  }
  if (file.size > MAX_VIDEO_BYTES) {
    return {
      ok: false,
      error: `This video is ${formatBytes(file.size)}. The limit is 100 MB.`,
    };
  }
  try {
    const duration = await probeVideoDuration(file);
    if (duration > MAX_VIDEO_SECONDS) {
      return {
        ok: false,
        error: `This video is ${formatDuration(duration)} long. The limit is 2 minutes.`,
      };
    }
    return { ok: true, duration };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'This video could not be read.' };
  }
}
