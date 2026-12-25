import { afterEach, describe, expect, it, vi } from 'vitest';

vi.stubEnv('VITE_SUPABASE_URL', 'http://localhost:1');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
const { supabase } = await import('@/db/supabase');
const { RealtimeChannel } = await import('@supabase/supabase-js');

describe('live connections', () => {
  afterEach(() => vi.restoreAllMocks());

  it('wait for the sign-in, and never open after being closed', async () => {
    const joined: (string | null)[] = [];
    vi.spyOn(RealtimeChannel.prototype, 'subscribe').mockImplementation(function (this: unknown) {
      joined.push(supabase.realtime.accessTokenValue);
      return this as never;
    });
    let release = () => {};
    vi.spyOn(supabase.realtime, 'setAuth').mockImplementation(
      () => new Promise((done) => {
        release = () => { supabase.realtime.accessTokenValue = 'user-token'; done(); };
      }),
    );
    supabase.realtime.accessTokenValue = 'anon-key';
    supabase.channel('chat').subscribe();
    expect(joined).toEqual([]);
    release();
    await new Promise((r) => setTimeout(r));
    expect(joined).toEqual(['user-token']);

    // Signed in: no detour. Closed while waiting: never opened.
    supabase.channel('second').subscribe();
    expect(joined).toHaveLength(2);
    supabase.realtime.accessTokenValue = null;
    const left = supabase.channel('third');
    left.subscribe();
    void left.unsubscribe();
    release();
    await new Promise((r) => setTimeout(r));
    expect(joined).toHaveLength(2);
  });
});
