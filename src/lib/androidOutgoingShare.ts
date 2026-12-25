import { bridge } from '@/lib/androidApp';

const CHUNK = 192 * 1024; // A multiple of 3, so the pieces join without padding.

/**
 * Android's web view has no navigator.share, which left "Share" with copying
 * only. This provides it on top of Android's own share sheet.
 */
async function share(data: ShareData = {}): Promise<void> {
  const native = bridge();
  const file = data.files?.[0];
  if (file) {
    let ok = native?.beginShareFile?.(file.name, file.type) ?? false;
    for (let at = 0; ok && at < file.size; at += CHUNK) {
      const bytes = new Uint8Array(await file.slice(at, at + CHUNK).arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      ok = native?.appendShareFile?.(btoa(binary)) ?? false;
    }
    if (!ok) throw new DOMException('The file could not be shared.', 'DataError');
  }
  // Apps such as WhatsApp take one text. Invites already contain their link.
  const text = data.text ?? '';
  const full = data.url && !text.includes(data.url) ? [text, data.url].filter(Boolean).join('\n') : text;
  if (!native?.openShareSheet?.(data.title ?? '', full)) {
    throw new DOMException('No app can receive this.', 'NotAllowedError');
  }
}

export function installOutgoingShare(): void {
  if (typeof bridge()?.openShareSheet !== 'function') return;
  Object.defineProperty(navigator, 'share', { value: share, configurable: true });
  Object.defineProperty(navigator, 'canShare', {
    value: (data?: ShareData) => (data?.files?.length ?? 0) <= 1,
    configurable: true,
  });
}
