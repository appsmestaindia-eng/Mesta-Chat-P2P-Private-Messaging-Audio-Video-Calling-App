import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  acquireLocalUrl,
  flushLocalUrl,
  releaseLocalUrl,
  revokeAllLocalUrls,
  setLocalUrlPlaying,
} from '@/lib/localFileUrls';

let counter = 0;
const created: string[] = [];
const revoked: string[] = [];

beforeEach(() => {
  counter = 0;
  created.length = 0;
  revoked.length = 0;
  revokeAllLocalUrls();
  vi.stubGlobal('URL', {
    createObjectURL: () => {
      counter += 1;
      const url = `blob:test/${counter}`;
      created.push(url);
      return url;
    },
    revokeObjectURL: (url: string) => {
      revoked.push(url);
    },
  });
});

describe('local file object URLs', () => {
  it('shares one URL between holders of the same message', () => {
    const blob = new Blob(['x']);
    const first = acquireLocalUrl('m1', blob);
    const second = acquireLocalUrl('m1', blob);
    expect(first).toBe(second);
    expect(created).toHaveLength(1);
  });

  it('revokes only when the last holder releases', () => {
    const blob = new Blob(['x']);
    acquireLocalUrl('m1', blob);
    acquireLocalUrl('m1', blob);
    releaseLocalUrl('m1');
    expect(revoked).toHaveLength(0);
    releaseLocalUrl('m1');
    expect(revoked).toEqual(['blob:test/1']);
  });

  it('never revokes a URL while its media is playing', () => {
    const blob = new Blob(['x']);
    acquireLocalUrl('m1', blob);
    setLocalUrlPlaying('m1', true);
    releaseLocalUrl('m1');
    expect(revoked).toHaveLength(0);
    setLocalUrlPlaying('m1', false);
    flushLocalUrl('m1');
    expect(revoked).toEqual(['blob:test/1']);
  });

  it('keeps the URL alive when playback stops but a holder remains', () => {
    const blob = new Blob(['x']);
    acquireLocalUrl('m1', blob);
    acquireLocalUrl('m1', blob);
    setLocalUrlPlaying('m1', true);
    releaseLocalUrl('m1');
    setLocalUrlPlaying('m1', false);
    flushLocalUrl('m1');
    expect(revoked).toHaveLength(0);
    releaseLocalUrl('m1');
    expect(revoked).toEqual(['blob:test/1']);
  });

  it('gives different messages different URLs', () => {
    const blob = new Blob(['x']);
    const a = acquireLocalUrl('m1', blob);
    const b = acquireLocalUrl('m2', blob);
    expect(a).not.toBe(b);
  });
});
