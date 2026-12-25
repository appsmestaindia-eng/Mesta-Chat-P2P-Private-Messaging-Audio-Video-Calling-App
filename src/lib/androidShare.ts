import { bridge } from '@/lib/androidApp';
import { saveSharedPayload, type SharedFileRecord } from '@/lib/shareTarget';

interface NativeShare {
  files: { name: string; type: string | null; size: number }[];
  title: string;
  text: string;
}

async function receive(): Promise<void> {
  const native = bridge();
  const raw = native?.takeShare?.();
  if (!raw) return;
  const share = JSON.parse(raw) as NativeShare;

  // Two files can carry the same name; the share screen tells them apart by it.
  const names = new Set<string>();
  const unique = (name: string) => {
    const dot = name.lastIndexOf('.') > 0 ? name.lastIndexOf('.') : name.length;
    let result = name;
    for (let n = 2; names.has(result); n += 1) result = `${name.slice(0, dot)} (${n})${name.slice(dot)}`;
    names.add(result);
    return result;
  };

  const files: SharedFileRecord[] = share.files.map((file, index) => {
    const parts: Uint8Array<ArrayBuffer>[] = [];
    let offset = 0;
    while (offset < file.size) {
      const chunk = atob(native?.readShare?.(index, offset) ?? '');
      if (!chunk) break;
      const bytes = new Uint8Array(chunk.length);
      for (let i = 0; i < chunk.length; i += 1) bytes[i] = chunk.charCodeAt(i);
      parts.push(bytes);
      offset += bytes.length;
    }
    const type = file.type ?? 'application/octet-stream';
    return { name: unique(file.name), type, size: offset, blob: new Blob(parts, { type }) };
  });
  native?.clearShare?.();

  const id = crypto.randomUUID();
  await saveSharedPayload({
    id,
    files,
    fields: { title: share.title, text: share.text, url: '' },
    createdAt: Date.now(),
  });
  window.history.pushState(null, '', `/app/share?id=${id}`);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function installShareReceiver(): void {
  const run = () => {
    // Wait until the router has mounted and is listening.
    window.setTimeout(() => void receive().catch((error) => console.error('share failed', error)), 500);
  };
  window.addEventListener('mesta:native-share', run);
  run();
}
