/**
 * Sharing for media and links.
 *
 * The Android wrapper exposes its own share sheet, which is the only way to
 * hand a file to another installed app from inside the WebView. When that
 * bridge is absent — a browser, a PWA, a desktop — fall back to the Web Share
 * API. Downloads keep using the existing `saveLocalBlob` flow and are not
 * touched here.
 */

export interface ShareItem {
  /** A public or blob URL the receiving app can fetch. */
  url: string;
  /** Suggested file name, when the item is a file. */
  name?: string;
  /** MIME type, when known. */
  mime?: string;
}

interface AndroidShareBridge {
  share?: (payload: string) => void;
  shareFiles?: (payload: string) => void;
  shareText?: (text: string) => void;
}

function androidBridge(): AndroidShareBridge | null {
  if (typeof window === 'undefined') return null;
  const candidate = (window as unknown as { AndroidApp?: AndroidShareBridge }).AndroidApp;
  return candidate && typeof candidate === 'object' ? candidate : null;
}

/**
 * Share one or more items. Returns true when a share sheet was opened.
 * Never throws: a cancelled share is not an error.
 */
export async function shareItems(items: ShareItem[], text?: string): Promise<boolean> {
  const list = items.filter((item) => Boolean(item.url));
  if (!list.length && !text) return false;

  const bridge = androidBridge();
  if (bridge) {
    const payload = JSON.stringify({ items: list, text: text ?? '' });
    if (typeof bridge.share === 'function') {
      bridge.share(payload);
      return true;
    }
    if (typeof bridge.shareFiles === 'function') {
      bridge.shareFiles(payload);
      return true;
    }
    if (typeof bridge.shareText === 'function' && text) {
      bridge.shareText(text);
      return true;
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      // A decrypted photo has an address only this app can open, so the photo
      // itself is handed over.
      if (list.length === 1 && list[0].url.startsWith('blob:')) {
        const [{ url, name, mime }] = list;
        const blob = await (await fetch(url)).blob();
        const files = [new File([blob], name || 'photo.jpg', { type: mime || blob.type })];
        if (!navigator.canShare?.({ files })) return false;
        await navigator.share({ files, ...(text ? { text } : {}) });
        return true;
      }
      await navigator.share({
        ...(text ? { text } : {}),
        ...(list.length === 1 ? { url: list[0].url } : {}),
      });
      return true;
    } catch {
      return false;
    }
  }

  return false;
}
