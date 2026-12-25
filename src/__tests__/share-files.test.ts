import { describe, expect, it } from 'vitest';
import { validateSharedFile } from '@/lib/shareTarget';

const file = (head: string | number[], name: string, type: string) =>
  new File([typeof head === 'string' ? head : new Uint8Array([...head, ...Array(16).fill(1)])], name, { type });
const JPEG = [0xff, 0xd8, 0xff, 0xe0];

describe('files shared from other apps', () => {
  it.each([
    ['a WebP picture', file('RIFF0000WEBPVP8 ', 'a.webp', 'image/webp'), 'image/webp'],
    ['a WAV sound', file('RIFF0000WAVEfmt ', 'a.wav', 'audio/wav'), 'audio/wav'],
    ['a photo with a vague type', file(JPEG, 'IMG', 'image/*'), 'image/jpeg'],
    ['a photo named with the wrong type', file(JPEG, 'a.png', 'image/png'), 'image/jpeg'],
    ['a voice note', file('OggS00000000', 'v.opus', 'audio/ogg; codecs=opus'), 'audio/ogg'],
    ['an unconverted HEIC photo', file('xxxxftypheic', 'a.heic', 'image/heic'), 'application/octet-stream'],
    ['a contact card', file('BEGIN:VCARD', 'a.vcf', 'text/x-vcard'), 'text/plain'],
    ['an unusual document', file('data', 'a.epub', 'application/epub+zip'), 'application/epub+zip'],
  ])('accepts %s', async (_name, shared, mime) => {
    expect(await validateSharedFile(shared)).toEqual({ ok: true, mime });
  });

  it.each([
    ['an app', file('PK', 'a.apk', 'application/vnd.android.package-archive')],
    ['a renamed program', file('MZ0000', 'photo.jpg', 'image/jpeg')],
    ['a web page', file('<html>', 'page', 'text/html')],
    ['an empty file', file('', 'a.txt', 'text/plain')],
  ])('refuses %s', async (_name, shared) => {
    expect((await validateSharedFile(shared)).ok).toBe(false);
  });
});
