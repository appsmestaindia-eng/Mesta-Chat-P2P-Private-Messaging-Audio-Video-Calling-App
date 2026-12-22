import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyProgress,
  cancelTransfer,
  dismissTransfer,
  getTransfer,
  getTransferByMessage,
  isRunning,
  listMinimized,
  percentOf,
  registerTransfer,
  setMinimized,
  subscribeTransfers,
  updateTransfer,
} from '@/lib/transferStore';
import type { ActiveTransfer } from '@/lib/transferStore';

function make(overrides: Partial<ActiveTransfer> = {}): ActiveTransfer {
  return {
    id: 't1',
    messageId: 'm1',
    conversationId: 'c1',
    role: 'receiver',
    fileName: 'clip.mp4',
    fileSize: 1000,
    mime: 'video/mp4',
    phase: 'transferring',
    bytes: 0,
    total: 1000,
    speed: 0,
    relay: false,
    minimized: false,
    startedAt: 1,
    engine: null,
    ...overrides,
  };
}

beforeEach(() => {
  for (const t of ['t1', 't2', 't3']) dismissTransfer(t);
});

describe('transfer store', () => {
  it('registers and finds a transfer by message', () => {
    registerTransfer(make());
    expect(getTransfer('t1')?.fileName).toBe('clip.mp4');
    expect(getTransferByMessage('m1')?.id).toBe('t1');
    expect(getTransferByMessage('nope')).toBeNull();
  });

  it('mirrors progress into the record', () => {
    registerTransfer(make());
    applyProgress('t1', {
      state: 'transferring',
      bytes: 500,
      total: 1000,
      speed: 10,
      relay: true,
    });
    const transfer = getTransfer('t1')!;
    expect(transfer.bytes).toBe(500);
    expect(transfer.relay).toBe(true);
    expect(percentOf(transfer)).toBe(50);
  });

  it('clamps percent at 100', () => {
    registerTransfer(make());
    applyProgress('t1', { state: 'transferring', bytes: 2000, total: 1000, speed: 0, relay: false });
    expect(percentOf(getTransfer('t1')!)).toBe(100);
  });

  it('reports zero percent when the total is unknown', () => {
    registerTransfer(make({ total: 0 }));
    expect(percentOf(getTransfer('t1')!)).toBe(0);
  });

  it('notifies subscribers on every change', () => {
    const seen = vi.fn();
    const unsubscribe = subscribeTransfers(seen);
    registerTransfer(make());
    updateTransfer('t1', { bytes: 10 });
    unsubscribe();
    updateTransfer('t1', { bytes: 20 });
    expect(seen).toHaveBeenCalledTimes(2);
  });

  it('lists only minimized running transfers in the dock', () => {
    registerTransfer(make({ id: 't1', minimized: true }));
    registerTransfer(make({ id: 't2', messageId: 'm2', minimized: false }));
    registerTransfer(make({ id: 't3', messageId: 'm3', minimized: true, phase: 'completed' }));
    expect(listMinimized().map((t) => t.id)).toEqual(['t1']);
  });

  it('keeps a transfer running when it is minimized', () => {
    registerTransfer(make());
    setMinimized('t1', true);
    const transfer = getTransfer('t1')!;
    expect(transfer.minimized).toBe(true);
    expect(isRunning(transfer)).toBe(true);
  });

  it('cancels through the engine and clears it', () => {
    const cancel = vi.fn();
    registerTransfer(make({ engine: { cancel } as unknown as ActiveTransfer['engine'] }));
    cancelTransfer('t1');
    expect(cancel).toHaveBeenCalledOnce();
    expect(getTransfer('t1')?.phase).toBe('cancelled');
    expect(getTransfer('t1')?.engine).toBeNull();
  });

  it('refuses to dismiss a running transfer', () => {
    registerTransfer(make());
    dismissTransfer('t1');
    expect(getTransfer('t1')).not.toBeNull();
  });

  it('dismisses a finished transfer', () => {
    registerTransfer(make({ phase: 'completed' }));
    dismissTransfer('t1');
    expect(getTransfer('t1')).toBeNull();
  });
});
