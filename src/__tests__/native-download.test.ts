import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hasNativeDownload, saveLocalBlob } from '@/lib/nativeBridge';

const CHUNK = 512 * 1024;

function installBridge(overrides: Record<string, unknown> = {}) {
  const chunks: string[] = [];
  const bridge = {
    isNativeApp: () => true,
    beginDownload: vi.fn(() => 'token-1'),
    appendDownloadChunk: vi.fn((_token: string, base64: string) => {
      chunks.push(base64);
      return true;
    }),
    finishDownload: vi.fn(() => '/storage/emulated/0/Download/clip.mp4'),
    abortDownload: vi.fn(),
    ...overrides,
  };
  (window as unknown as { MestaNative: unknown }).MestaNative = bridge;
  return { bridge, chunks };
}

afterEach(() => {
  delete (window as unknown as { MestaNative?: unknown }).MestaNative;
});

describe('native download bridge', () => {
  it('reports no native download without a bridge', () => {
    expect(hasNativeDownload()).toBe(false);
  });

  it('reports native download when the bridge is complete', () => {
    installBridge();
    expect(hasNativeDownload()).toBe(true);
  });

  it('saves through the bridge without a save-as dialog', async () => {
    const { bridge } = installBridge();
    const blob = new Blob([new Uint8Array(1024)]);
    const outcome = await saveLocalBlob(blob, 'clip.mp4', 'video/mp4');
    expect(outcome).toEqual({
      kind: 'native',
      location: '/storage/emulated/0/Download/clip.mp4',
    });
    expect(bridge.beginDownload).toHaveBeenCalledWith('clip.mp4', 'video/mp4', 1024);
    expect(bridge.finishDownload).toHaveBeenCalledWith('token-1');
  });

  it('splits a large file into bridge-sized chunks', async () => {
    const { bridge, chunks } = installBridge();
    const size = CHUNK * 2 + 100;
    const blob = new Blob([new Uint8Array(size)]);
    await saveLocalBlob(blob, 'big.mp4', 'video/mp4');
    expect(chunks).toHaveLength(3);
    expect(bridge.appendDownloadChunk).toHaveBeenCalledTimes(3);
  });

  it('reports progress as chunks are handed over', async () => {
    installBridge();
    const blob = new Blob([new Uint8Array(CHUNK * 2)]);
    const seen: number[] = [];
    await saveLocalBlob(blob, 'big.mp4', 'video/mp4', (sent) => seen.push(sent));
    expect(seen).toEqual([CHUNK, CHUNK * 2]);
  });

  it('aborts when a chunk is rejected', async () => {
    const { bridge } = installBridge({ appendDownloadChunk: vi.fn(() => false) });
    const outcome = await saveLocalBlob(new Blob([new Uint8Array(10)]), 'a.bin', '');
    expect(outcome.kind).toBe('failed');
    expect(bridge.abortDownload).toHaveBeenCalledWith('token-1');
  });

  it('surfaces a native error string', async () => {
    installBridge({ finishDownload: vi.fn(() => 'error: no space left') });
    const outcome = await saveLocalBlob(new Blob([new Uint8Array(10)]), 'a.bin', '');
    expect(outcome).toEqual({ kind: 'failed', message: 'error: no space left' });
  });

  it('falls back to a browser download without a bridge', async () => {
    const click = vi.fn();
    const createElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const element = createElement(tag);
      if (tag === 'a') element.click = click;
      return element;
    });
    vi.stubGlobal('URL', {
      createObjectURL: () => 'blob:test/1',
      revokeObjectURL: () => undefined,
    });
    const outcome = await saveLocalBlob(new Blob(['x']), 'a.txt', 'text/plain');
    expect(outcome).toEqual({ kind: 'browser' });
    expect(click).toHaveBeenCalledOnce();
    vi.restoreAllMocks();
  });
});
