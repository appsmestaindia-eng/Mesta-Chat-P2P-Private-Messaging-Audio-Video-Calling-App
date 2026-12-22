/**
 * Camera stream hand-off.
 *
 * `getUserMedia` is the slowest part of opening the composer: the browser has
 * to show a permission prompt (first time) and power up the sensor. Starting
 * the request on the New Movement tap — before the modal has rendered — means
 * the stream is often already live by the time the viewport mounts.
 *
 * A stream is only ever handed out once. If the modal never opens, the caller
 * must release it so the camera light does not stay on.
 */

export type CameraFacing = 'environment' | 'user';

let pending: Promise<MediaStream> | null = null;
let pendingFacing: CameraFacing | null = null;
let held: MediaStream | null = null;
let heldFacing: CameraFacing | null = null;

let lastStartupMs: number | null = null;

export function cameraConstraints(
  facing: CameraFacing,
  withAudio: boolean,
): MediaStreamConstraints {
  return {
    video: {
      facingMode: { ideal: facing },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
    },
    audio: withAudio,
  };
}

function stopTracks(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) track.stop();
}

async function request(facing: CameraFacing): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia(cameraConstraints(facing, false));
  } catch (error) {
    const name = (error as { name?: string } | null)?.name;
    // A denied permission must not be retried — that would prompt twice.
    if (name === 'NotAllowedError' || name === 'SecurityError') throw error;
    return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  }
}

/** Begin acquiring a stream without waiting for it. Safe to call repeatedly. */
export function warmUpCamera(facing: CameraFacing = 'environment'): void {
  if (held || pending) return;
  pendingFacing = facing;
  const attempt = request(facing)
    .then((stream) => {
      held = stream;
      heldFacing = facing;
      return stream;
    })
    .catch((error: unknown) => {
      pendingFacing = null;
      throw error;
    })
    .finally(() => {
      pending = null;
    });
  // The modal re-requests on failure and surfaces the error itself.
  attempt.catch(() => undefined);
  pending = attempt;
}

/** Take ownership of a warmed stream, or acquire a fresh one. */
export async function takeCameraStream(facing: CameraFacing): Promise<MediaStream> {
  if (held && heldFacing === facing) {
    const stream = held;
    held = null;
    heldFacing = null;
    return stream;
  }

  if (pending && pendingFacing === facing) {
    try {
      const stream = await pending;
      if (held === stream) {
        held = null;
        heldFacing = null;
      }
      return stream;
    } catch {
      /* fall through to a fresh request */
    }
  }

  releaseCameraStream();
  return request(facing);
}

export function releaseCameraStream(): void {
  stopTracks(held);
  held = null;
  heldFacing = null;
}

export function recordCameraStartup(ms: number): void {
  lastStartupMs = ms;
  if (import.meta.env.DEV) {
    console.info(`[movements] camera stream ready in ${Math.round(ms)} ms`);
  }
}

export function getLastCameraStartupMs(): number | null {
  return lastStartupMs;
}
