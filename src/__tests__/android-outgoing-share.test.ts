import { beforeEach, expect, it, vi } from 'vitest';
import { installOutgoingShare } from '@/lib/androidOutgoingShare';
import { buildInvite, shareInvite } from '@/lib/inviteMessage';
import { shareItems } from '@/lib/shareItems';

const native = { beginShareFile: vi.fn(() => true), appendShareFile: vi.fn(() => true), openShareSheet: vi.fn(() => true) };
beforeEach(() => {
  vi.clearAllMocks();
  (window as unknown as { MestaNative: unknown }).MestaNative = native;
  installOutgoingShare();
});

it('opens the share sheet for an invite instead of copying it', async () => {
  const link = 'https://chat.mesta.in/invite/ABC';
  expect(await shareInvite(buildInvite('Asha', link))).toBe('shared');
  const [, text] = native.openShareSheet.mock.calls[0] as unknown as [string, string];
  expect(text.split(link)).toHaveLength(2);
});

it('adds the link to a message that does not contain it', async () => {
  expect(await shareItems([{ url: 'https://chat.mesta.in/x' }], 'hello')).toBe(true);
  expect(native.openShareSheet).toHaveBeenCalledWith('', 'hello\nhttps://chat.mesta.in/x');
});

it('hands over a file in pieces that join to the same bytes', async () => {
  const bytes = new Uint8Array(500_000).map((_, i) => i % 251);
  await navigator.share({ files: [new File([bytes], 'a.jpg', { type: 'image/jpeg' })] });
  const joined = (native.appendShareFile.mock.calls as unknown as [string][]).map(([part]) => atob(part)).join('');
  expect(joined.length).toBe(bytes.length);
  expect(joined.charCodeAt(400_000)).toBe(bytes[400_000]);
});

it('reports a failure when no app can receive it', async () => {
  native.openShareSheet.mockReturnValueOnce(false);
  expect(await shareItems([{ url: 'https://x.y' }])).toBe(false);
});
