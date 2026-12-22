import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cameraConstraints,
  getLastCameraStartupMs,
  recordCameraStartup,
  releaseCameraStream,
  takeCameraStream,
  warmUpCamera,
} from '@/lib/cameraStream';

function fakeStream() {
  const stop = vi.fn();
  return { stream: { getTracks: () => [{ stop }] } as unknown as MediaStream, stop };
}

describe('cameraConstraints', () => {
  it('never asks for audio when only a photo is being taken', () => {
    expect(cameraConstraints('environment', false).audio).toBe(false);
  });

  it('prefers the rear camera without hard-requiring it', () => {
    const video = cameraConstraints('environment', false).video as MediaTrackConstraints;
    expect(video.facingMode).toEqual({ ideal: 'environment' });
  });
});

describe('camera warm-up hand-off', () => {
  beforeEach(() => {
    releaseCameraStream();
    vi.restoreAllMocks();
  });

  it('acquires the stream once and hands the same stream to the modal', async () => {
    const { stream } = fakeStream();
    const getUserMedia = vi.fn().mockResolvedValue(stream);
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });

    warmUpCamera('environment');
    const taken = await takeCameraStream('environment');

    expect(taken).toBe(stream);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });

  it('does not start a second request while one is already in flight', async () => {
    const { stream } = fakeStream();
    const getUserMedia = vi.fn().mockResolvedValue(stream);
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });

    warmUpCamera('environment');
    warmUpCamera('environment');
    await takeCameraStream('environment');

    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });

  it('stops a warmed stream that was never taken, so the camera light goes off', async () => {
    const { stream, stop } = fakeStream();
    vi.stubGlobal('navigator', {
      mediaDevices: { getUserMedia: vi.fn().mockResolvedValue(stream) },
    });

    warmUpCamera('environment');
    // Let the warm-up settle without handing the stream to a modal.
    await Promise.resolve();
    await Promise.resolve();
    releaseCameraStream();

    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('hands ownership to the caller, who then stops the tracks itself', async () => {
    const { stream, stop } = fakeStream();
    vi.stubGlobal('navigator', {
      mediaDevices: { getUserMedia: vi.fn().mockResolvedValue(stream) },
    });

    warmUpCamera('environment');
    const taken = await takeCameraStream('environment');
    releaseCameraStream();

    // The module no longer holds it, so releasing here must not double-stop.
    expect(stop).not.toHaveBeenCalled();
    for (const track of taken.getTracks()) track.stop();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('does not retry a denied permission, so the user is never prompted twice', async () => {
    const denied = Object.assign(new Error('denied'), { name: 'NotAllowedError' });
    const getUserMedia = vi.fn().mockRejectedValue(denied);
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });

    await expect(takeCameraStream('environment')).rejects.toThrow('denied');
    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });

  it('falls back to a plain video request when the facing constraint fails', async () => {
    const { stream } = fakeStream();
    const overconstrained = Object.assign(new Error('nope'), { name: 'OverconstrainedError' });
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(overconstrained)
      .mockResolvedValueOnce(stream);
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });

    await expect(takeCameraStream('environment')).resolves.toBe(stream);
    expect(getUserMedia).toHaveBeenCalledTimes(2);
  });
});

describe('camera startup measurement', () => {
  it('records the last measured startup time', () => {
    recordCameraStartup(412);
    expect(getLastCameraStartupMs()).toBe(412);
  });
});
