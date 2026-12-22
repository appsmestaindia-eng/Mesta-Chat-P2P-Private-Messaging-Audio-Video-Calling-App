/**
 * Media preloading for one-by-one Movement viewing.
 *
 * Each URL is fetched at most once per session. The browser keeps the decoded
 * image / buffered video in its own cache, so moving to the next Movement does
 * not re-download or re-decode the same file.
 */

const images = new Set<string>();
const videos = new Set<string>();

export function preloadImage(url: string | null | undefined): void {
  if (!url || images.has(url)) return;
  images.add(url);
  const image = new Image();
  image.decoding = 'async';
  image.src = url;
}

export function preloadVideo(url: string | null | undefined): void {
  if (!url || videos.has(url)) return;
  videos.add(url);
  const video = document.createElement('video');
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;
  video.src = url;
  video.load();
}

export interface PreloadableItem {
  mediaUrl: string | null;
  kind: 'image' | 'video';
}

export function preloadItem(item: PreloadableItem | undefined | null): void {
  if (!item?.mediaUrl) return;
  if (item.kind === 'video') preloadVideo(item.mediaUrl);
  else preloadImage(item.mediaUrl);
}

/** Warm the current item plus the one after it. */
export function preloadNeighbourhood(
  items: readonly PreloadableItem[],
  index: number,
): void {
  preloadItem(items[index]);
  preloadItem(items[index + 1]);
}

/** Test seam: forget everything that has been preloaded. */
export function resetPreloadCache(): void {
  images.clear();
  videos.clear();
}
