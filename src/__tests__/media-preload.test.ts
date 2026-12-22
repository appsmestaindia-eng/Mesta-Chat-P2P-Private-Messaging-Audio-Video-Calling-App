import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  preloadImage,
  preloadItem,
  preloadNeighbourhood,
  preloadVideo,
  resetPreloadCache,
} from '@/lib/mediaPreload';

const requested: string[] = [];

class FakeImage {
  decoding = '';
  set src(value: string) {
    requested.push(value);
  }
}

describe('mediaPreload', () => {
  beforeEach(() => {
    requested.length = 0;
    resetPreloadCache();
    vi.stubGlobal('Image', FakeImage);
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
  });

  it('downloads an image at most once per session', () => {
    preloadImage('a.jpg');
    preloadImage('a.jpg');
    preloadImage('a.jpg');
    expect(requested).toEqual(['a.jpg']);
  });

  it('ignores empty urls', () => {
    preloadImage(null);
    preloadImage(undefined);
    expect(requested).toEqual([]);
  });

  it('routes videos to the video preloader, not the image one', () => {
    preloadItem({ mediaUrl: 'clip.mp4', kind: 'video' });
    expect(requested).toEqual([]);
  });

  it('warms the current item and the next one', () => {
    const items = [
      { mediaUrl: 'one.jpg', kind: 'image' as const },
      { mediaUrl: 'two.jpg', kind: 'image' as const },
      { mediaUrl: 'three.jpg', kind: 'image' as const },
    ];
    preloadNeighbourhood(items, 0);
    expect(requested).toEqual(['one.jpg', 'two.jpg']);
  });

  it('does not re-download a clip that was already warmed', () => {
    preloadVideo('clip.mp4');
    preloadVideo('clip.mp4');
    expect(HTMLMediaElement.prototype.load).toHaveBeenCalledTimes(1);
  });
});
