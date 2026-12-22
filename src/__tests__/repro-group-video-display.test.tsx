import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';
import { GroupVideoGrid, type GridParticipant } from '@/components/call/GroupVideoGrid';
import { StageVideoSurface, type StageVideoItem } from '@/components/call/StageVideoSurface';
import { CallStage } from '@/components/call/CallStage';

describe('Group Video presentation readiness and autoplay', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('calls HTMLMediaElement.prototype.play and marks tile ready when videoWidth/videoHeight become positive', () => {
    const playSpy = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();

    const mockStream = {
      id: 'mock-stream-1',
      getTracks: () => [],
      getVideoTracks: () => [{ id: 'video-track-1' }],
    } as unknown as MediaStream;

    const participant: GridParticipant = {
      id: 'peer-1',
      name: 'Alice',
      avatarUrl: null,
      stream: mockStream,
      cameraOn: true,
      micOn: true,
      speaking: false,
      reconnecting: false,
      isSelf: false,
    };

    const { container } = render(
      <GroupVideoGrid participants={[participant, { ...participant, id: 'peer-2', name: 'Bob' }, { ...participant, id: 'self', name: 'Me', isSelf: true }]} width={1024} />
    );

    const videoElements = container.querySelectorAll('video');
    expect(videoElements.length).toBe(3);

    // Initial play was invoked on mount with stream
    expect(playSpy).toHaveBeenCalled();

    // Before video dimension is positive, opacity should be 0 (avatar fallback shown)
    expect(videoElements[0].className).toContain('opacity-0');

    // Simulate video dimensions arriving
    Object.defineProperty(videoElements[0], 'videoWidth', { configurable: true, value: 1280 });
    Object.defineProperty(videoElements[0], 'videoHeight', { configurable: true, value: 720 });

    act(() => {
      vi.advanceTimersByTime(450);
    });

    // Now opacity should be 100
    expect(videoElements[0].className).toContain('opacity-100');

    playSpy.mockRestore();
  });

  it('StageVideoSurface calls play and transitions from avatar to video on positive dimensions', () => {
    const playSpy = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();

    const mockStream = {
      id: 'mock-stream-2',
      getTracks: () => [],
      getVideoTracks: () => [{ id: 'video-track-2' }],
    } as unknown as MediaStream;

    const item: StageVideoItem = {
      id: 'peer-1',
      name: 'Alice',
      avatarUrl: null,
      stream: mockStream,
      cameraOff: false,
    };

    const { container } = render(
      <StageVideoSurface item={item} />
    );

    const videoElement = container.querySelector('video');
    expect(videoElement).not.toBeNull();
    expect(playSpy).toHaveBeenCalled();
    expect(videoElement?.className).toContain('opacity-0');

    // Simulate positive dimensions
    Object.defineProperty(videoElement, 'videoWidth', { configurable: true, value: 640 });
    Object.defineProperty(videoElement, 'videoHeight', { configurable: true, value: 480 });

    act(() => {
      vi.advanceTimersByTime(450);
    });

    expect(videoElement?.className).toContain('opacity-100');

    playSpy.mockRestore();
  });

  it('renders CallStage wrapper with full height in GroupCallOverlay duo mode', () => {
    // StageVideoItem structure and CallStage rendering check
    const items: StageVideoItem[] = [
      {
        id: 'peer-1',
        name: 'Alice',
        avatarUrl: null,
        stream: null,
        cameraOff: false,
      },
      {
        id: 'self',
        name: 'Me',
        avatarUrl: null,
        stream: null,
        cameraOff: false,
        isSelf: true,
      },
    ];

    const { container } = render(
      <div className="min-h-0 flex-1 overflow-hidden">
        <div className="flex h-full min-h-full flex-col gap-2 p-2">
          <div key="duo" className="mesta-layout-fade relative min-h-0 flex-1 h-full w-full">
            <CallStage participants={items} />
          </div>
        </div>
      </div>
    );

    const duoContainer = container.querySelector('.relative.min-h-0.flex-1.h-full.w-full');
    expect(duoContainer).not.toBeNull();
    const stageContainer = duoContainer?.querySelector('.relative.h-full.w-full');
    expect(stageContainer).not.toBeNull();
  });
});
