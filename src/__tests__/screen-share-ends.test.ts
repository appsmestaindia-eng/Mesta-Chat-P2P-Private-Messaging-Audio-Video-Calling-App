import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reportCall } from '@/lib/callActivity';
import { finishOnServer } from '@/lib/finishCall';

describe('a finished call', () => {
  const setCallActive = vi.fn();
  beforeEach(() => {
    setCallActive.mockClear();
    (window as unknown as { MestaNative: unknown }).MestaNative = { setCallActive };
  });

  it('tells Android once, when the last call is over', () => {
    reportCall('direct', true);
    reportCall('group', true);
    reportCall('direct', false);
    expect(setCallActive.mock.calls).toEqual([[true]]);
    reportCall('group', false);
    reportCall('group', false);
    expect(setCallActive.mock.calls).toEqual([[true], [false]]);
  });

  it('is reported to the server again after a dropped connection', async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error('Failed to fetch')).mockResolvedValue(undefined);
    await finishOnServer(save, [1, 1]);
    expect(save).toHaveBeenCalledTimes(2);
    const dead = vi.fn().mockRejectedValue(new Error('Failed to fetch'));
    // Never throws: the call is already over on this phone.
    await finishOnServer(dead, [1, 1]);
    expect(dead).toHaveBeenCalledTimes(3);
  });
});
