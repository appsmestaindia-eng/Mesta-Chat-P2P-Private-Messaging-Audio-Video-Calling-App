import './idb-setup';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sendMessage = vi.fn();
const getSession = vi.fn();
vi.mock('@/services/api', () => ({ sendMessage: (input: unknown) => sendMessage(input) }));
vi.mock('@/db/supabase', () => ({ supabase: { auth: { getSession: () => getSession() } } }));

import { deviceAuthSupported, verifyDeviceAuth } from '@/lib/deviceAuth';
import { enqueue, listPending, removePending } from '@/lib/outbox';
import { sendPending } from '@/lib/outboxSync';
import { applyNativeInsets } from '@/lib/viewport';

const item = (id: string, account: string) => ({
  id,
  temp_id: `temp-${id}`,
  conversation_id: 'c1',
  ciphertext: 'x',
  iv: 'y',
  msg_type: 'text',
  media_path: null,
  media_meta: null,
  reply_to_id: null,
  preview_text: 'hello',
  account_id: account,
  created_at: `2026-12-25T00:00:0${id}Z`,
});

describe('offline messages', () => {
  beforeEach(() => {
    sendMessage.mockReset().mockImplementation(async (input) => input);
    getSession.mockResolvedValue({ data: { session: { user: { id: 'me' } } } });
  });
  afterEach(async () => {
    for (const row of await listPending()) await removePending(row.id);
  });

  it('sends the queue in order, with the preview, and empties it', async () => {
    await enqueue(item('1', 'me'));
    await enqueue(item('2', 'me'));
    await sendPending('me');
    expect(sendMessage.mock.calls.map(([input]) => input.id)).toEqual(['1', '2']);
    expect(sendMessage.mock.calls[0][0].preview_text).toBe('hello');
    expect(await listPending()).toHaveLength(0);
  });

  it('keeps the message when there is no session or sending fails', async () => {
    await enqueue(item('1', 'me'));
    getSession.mockResolvedValue({ data: { session: null } });
    await sendPending('me');
    expect(sendMessage).not.toHaveBeenCalled();
    getSession.mockResolvedValue({ data: { session: { user: { id: 'me' } } } });
    sendMessage.mockRejectedValue(new Error('offline'));
    await sendPending('me');
    expect(await listPending()).toHaveLength(1);
  });

  it('never sends another account’s message', async () => {
    await enqueue(item('1', 'someone-else'));
    await sendPending('me');
    expect(sendMessage).not.toHaveBeenCalled();
  });
});

describe('Android bridge', () => {
  const win = window as unknown as { MestaNative?: unknown };
  afterEach(() => {
    delete win.MestaNative;
  });

  it.each([
    ['mesta:biometric-ok', true],
    ['mesta:biometric-failed', false],
  ])('unlocks only on success (%s)', async (event, expected) => {
    win.MestaNative = {
      biometricReady: () => true,
      startBiometric: () => setTimeout(() => window.dispatchEvent(new CustomEvent(event))),
    };
    expect(await deviceAuthSupported()).toBe(true);
    expect(await verifyDeviceAuth('me')).toBe(expected);
  });

  it('never unlocks when no fingerprint or face is enrolled', async () => {
    win.MestaNative = { biometricReady: () => false, startBiometric: vi.fn() };
    expect(await verifyDeviceAuth('me')).toBe(false);
  });

  it('reads bar sizes sent as JSON', () => {
    win.MestaNative = { getInsets: () => '{"top":32,"bottom":24,"left":0,"right":0}' };
    const root = document.createElement('div');
    expect(applyNativeInsets(root)).toBe(true);
    expect(root.style.getPropertyValue('--native-inset-top')).toBe('32px');
    expect(root.style.getPropertyValue('--native-inset-bottom')).toBe('24px');
  });
});
