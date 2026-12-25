import { fireEvent, render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InAppCamera } from '@/components/chat/InAppCamera';
import { releaseCameraStream } from '@/lib/cameraStream';

function fakeCameraStream() {
  const videoTrack = {
    kind: 'video',
    stop: vi.fn(),
    applyConstraints: vi.fn().mockResolvedValue(undefined),
  };
  const stream = {
    getTracks: () => [videoTrack],
    getVideoTracks: () => [videoTrack],
    getAudioTracks: () => [],
    addTrack: vi.fn(),
    removeTrack: vi.fn(),
  } as unknown as MediaStream;
  return { stream, videoTrack };
}

function fakeAudioStream() {
  const audioTrack = { kind: 'audio', stop: vi.fn() };
  const stream = {
    getTracks: () => [audioTrack],
    getAudioTracks: () => [audioTrack],
  } as unknown as MediaStream;
  return { stream, audioTrack };
}

describe('InAppCamera stream lifecycle', () => {
  beforeEach(() => {
    releaseCameraStream();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    // jsdom has no media pipeline.
    Object.defineProperty(HTMLMediaElement.prototype, 'play', {
      configurable: true,
      value: vi.fn().mockResolvedValue(undefined),
    });
  });

  it('does not re-acquire the camera when the parent re-renders', async () => {
    const { stream } = fakeCameraStream();
    const getUserMedia = vi.fn().mockResolvedValue(stream);
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });

    const { rerender } = render(
      <InAppCamera open onClose={() => undefined} onCapture={() => undefined} />,
    );
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));

    // A fresh onClose identity on every render used to restart the camera.
    rerender(<InAppCamera open onClose={() => undefined} onCapture={() => undefined} />);
    rerender(<InAppCamera open onClose={() => undefined} onCapture={() => undefined} />);
    await Promise.resolve();

    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });

  it('attaches the microphone without reopening the camera when switching to video', async () => {
    const { stream } = fakeCameraStream();
    const { stream: audioStream, audioTrack } = fakeAudioStream();
    const getUserMedia = vi
      .fn()
      .mockResolvedValueOnce(stream)
      .mockResolvedValueOnce(audioStream);
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });

    const { getByText } = render(
      <InAppCamera open onClose={() => undefined} onCapture={() => undefined} />,
    );
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));

    fireEvent.click(getByText('Video'));
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(2));

    // The second request is audio-only: the sensor was never restarted.
    expect(getUserMedia.mock.calls[1][0]).toEqual({ audio: true });
    expect(stream.addTrack).toHaveBeenCalledWith(audioTrack);

    fireEvent.click(getByText('Photo'));
    await waitFor(() => expect(audioTrack.stop).toHaveBeenCalled());
    expect(stream.removeTrack).toHaveBeenCalledWith(audioTrack);
  });
});
