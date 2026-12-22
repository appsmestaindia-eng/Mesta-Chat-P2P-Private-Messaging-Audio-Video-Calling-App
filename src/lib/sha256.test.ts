import { createHash, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { Sha256, hashBlob } from '@/lib/sha256';

const nodeHash = (data: Uint8Array) => createHash('sha256').update(data).digest('hex');

describe('Sha256', () => {
  it('matches node for the empty input', () => {
    expect(new Sha256().digest()).toBe(nodeHash(new Uint8Array(0)));
  });

  it('matches node across every padding boundary', () => {
    // 55/56/57 and 63/64/65 straddle the length-field and block boundaries.
    for (const size of [1, 2, 55, 56, 57, 63, 64, 65, 119, 120, 127, 128, 129, 1000]) {
      const data = randomBytes(size);
      expect(new Sha256().update(new Uint8Array(data)).digest()).toBe(nodeHash(data));
    }
  });

  it('matches node when fed in uneven slices', () => {
    const data = randomBytes(300_000);
    const hasher = new Sha256();
    let offset = 0;
    // Deliberately irregular chunk sizes to exercise the carry-over buffer.
    for (const size of [1, 7, 63, 64, 65, 1000, 4096, 12345, 99999]) {
      const end = Math.min(offset + size, data.length);
      hasher.update(new Uint8Array(data.subarray(offset, end)));
      offset = end;
      if (offset >= data.length) break;
    }
    if (offset < data.length) hasher.update(new Uint8Array(data.subarray(offset)));
    expect(hasher.digest()).toBe(nodeHash(data));
  });

  it('matches node for a 12 MB payload streamed through hashBlob', async () => {
    const data = randomBytes(12 * 1024 * 1024);
    const blob = new Blob([data]);
    const digest = await hashBlob(blob, undefined, 1024 * 1024);
    expect(digest).toBe(nodeHash(data));
  });
});
