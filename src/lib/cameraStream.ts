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
/** Bumped on every release so a warm-up that lands late is stopped, not kept. */
let generation = 0;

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
  // A stream for the other lens is useless here; drop it and warm this one.
  if (held && heldFacing !== facing) releaseCameraStream();
  if (held || pending) return;
  const gen = generation;
  pendingFacing = facing;
  const attempt = request(facing)
    .then((stream) => {
      // Released while we were waiting: stop it rather than leave the light on.
      if (gen !== generation) {
        stopTracks(stream);
        throw new Error('camera warm-up cancelled');
      }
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

/**
 * Warm the camera only when access is already granted, so no prompt appears
 * while the user is merely browsing. Makes the first tap instant.
 */
export function prewarmCamera(facing: CameraFacing = 'environment'): void {
  const permissions = navigator.permissions;
  if (!permissions?.query) return;
  permissions
    .query({ name: 'camera' as PermissionName })
    .then((status) => {
      if (status.state === 'granted') warmUpCamera(facing);
    })
    .catch(() => undefined);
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
    const gen = generation;
    try {
      const stream = await pending;
      // Released while we were waiting: its tracks are already stopped.
      if (gen !== generation) throw new Error('camera warm-up cancelled');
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
  // Invalidate any warm-up still in flight so its stream is stopped on arrival.
  generation += 1;
  stopTracks(held);
  held = null;
  heldFacing = null;
  pending = null;
  pendingFacing = null;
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
