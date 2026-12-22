/**
 * Object URL registry for locally stored files.
 *
 * A URL is shared by every view of the same message and revoked only when the
 * last holder releases it. A URL whose media is actively playing is never
 * revoked — pulling the URL out from under a <video> or <audio> element stops
 * playback mid-stream.
 */

interface Entry {
  url: string;
  refs: number;
  playing: boolean;
}

const entries = new Map<string, Entry>();

export function acquireLocalUrl(messageId: string, blob: Blob): string {
  const existing = entries.get(messageId);
  if (existing) {
    existing.refs += 1;
    return existing.url;
  }
  const url = URL.createObjectURL(blob);
  entries.set(messageId, { url, refs: 1, playing: false });
  return url;
}

export function setLocalUrlPlaying(messageId: string, playing: boolean): void {
  const entry = entries.get(messageId);
  if (entry) entry.playing = playing;
}

export function releaseLocalUrl(messageId: string): void {
  const entry = entries.get(messageId);
  if (!entry) return;
  entry.refs -= 1;
  if (entry.refs > 0) return;
  if (entry.playing) {
    // Keep the entry alive; the media element still needs the URL. It is
    // revoked on the next release after playback stops.
    entry.refs = 0;
    return;
  }
  URL.revokeObjectURL(entry.url);
  entries.delete(messageId);
}

/** Called when playback ends or is paused, so a pending revoke can complete. */
export function flushLocalUrl(messageId: string): void {
  const entry = entries.get(messageId);
  if (!entry || entry.refs > 0 || entry.playing) return;
  URL.revokeObjectURL(entry.url);
  entries.delete(messageId);
}

export function revokeAllLocalUrls(): void {
  for (const entry of entries.values()) URL.revokeObjectURL(entry.url);
  entries.clear();
}
