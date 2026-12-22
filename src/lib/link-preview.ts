import { supabase } from '@/db/supabase';

/**
 * Link preview metadata, fetched through Mesta's own backend.
 *
 * The URL is sent to our Edge Function — never to Google, Bing or any third-party
 * metadata service. The function fetches the page server-side, so the user's IP
 * and cookies never reach the destination site.
 *
 * Previews are a preference, not a default the user cannot escape: turning them
 * off stops every request.
 */

export interface LinkPreview {
  url: string;
  domain: string;
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
  favicon: string | null;
}

const CACHE_KEY = 'mesta:link-preview-cache';
const PREF_KEY = 'mesta:link-previews-enabled';
const TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 60;

interface CacheEntry {
  at: number;
  data: LinkPreview | null;
}

type Cache = Record<string, CacheEntry>;

function readCache(): Cache {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Cache) : {};
  } catch {
    return {};
  }
}

function writeCache(cache: Cache): void {
  try {
    const entries = Object.entries(cache)
      .sort((a, b) => b[1].at - a[1].at)
      .slice(0, MAX_ENTRIES);
    localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Quota or private mode — previews still work, they just are not cached.
  }
}

export function previewsEnabled(): boolean {
  try {
    return localStorage.getItem(PREF_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setPreviewsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(PREF_KEY, String(enabled));
  } catch {
    // Preference cannot be persisted; the in-memory default still applies.
  }
}

const inflight = new Map<string, Promise<LinkPreview | null>>();

export async function fetchPreview(url: string): Promise<LinkPreview | null> {
  if (!previewsEnabled()) return null;

  const cache = readCache();
  const hit = cache[url];
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data;

  const existing = inflight.get(url);
  if (existing) return existing;

  const task = (async (): Promise<LinkPreview | null> => {
    try {
      const { data, error } = await supabase.functions.invoke('link-preview', {
        body: { url },
      });
      if (error) return null;
      const preview = data as LinkPreview | null;
      if (!preview || !preview.domain) return null;

      const next = readCache();
      next[url] = { at: Date.now(), data: preview };
      writeCache(next);
      return preview;
    } catch {
      return null;
    } finally {
      inflight.delete(url);
    }
  })();

  inflight.set(url, task);
  return task;
}
