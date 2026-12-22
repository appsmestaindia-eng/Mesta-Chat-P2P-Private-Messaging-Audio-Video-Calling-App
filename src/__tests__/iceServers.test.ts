import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/services/api', () => ({
  fetchSettings: vi.fn(async () => ({})),
}));

import {
  DEFAULT_ICE,
  hasTurnServer,
  isCellularNetwork,
  resolveIceServers,
  sanitizeIceServers,
} from '@/lib/iceServers';

const TURN = {
  urls: 'turn:turn.example.com:3478',
  username: 'user',
  credential: 'secret',
};

describe('sanitizeIceServers', () => {
  it('drops entries with no urls', () => {
    expect(sanitizeIceServers([{ urls: [] }, { username: 'x' }, null, 'nope'])).toEqual([]);
  });

  it('drops a TURN entry without credentials', () => {
    expect(sanitizeIceServers([{ urls: 'turn:turn.example.com:3478' }])).toEqual([]);
    expect(sanitizeIceServers([{ urls: 'turns:turn.example.com:5349', username: 'u' }])).toEqual(
      [],
    );
  });

  it('keeps a STUN entry without credentials', () => {
    expect(sanitizeIceServers([{ urls: 'stun:stun.example.com:3478' }])).toEqual([
      { urls: ['stun:stun.example.com:3478'] },
    ]);
  });

  it('keeps a complete TURN entry and normalises urls to an array', () => {
    expect(sanitizeIceServers([TURN])).toEqual([
      { urls: ['turn:turn.example.com:3478'], username: 'user', credential: 'secret' },
    ]);
  });

  it('returns an empty list for a non-array value', () => {
    expect(sanitizeIceServers(undefined)).toEqual([]);
    expect(sanitizeIceServers({ urls: 'stun:x' })).toEqual([]);
  });
});

describe('hasTurnServer', () => {
  it('detects turn and turns urls', () => {
    expect(hasTurnServer([{ urls: ['turn:a:3478'] }])).toBe(true);
    expect(hasTurnServer([{ urls: ['turns:a:5349'] }])).toBe(true);
    expect(hasTurnServer(DEFAULT_ICE)).toBe(false);
  });
});

describe('resolveIceServers', () => {
  const nav = navigator as Navigator & { connection?: { type?: string } };
  const original = nav.connection;

  function setConnection(type: string | undefined) {
    Object.defineProperty(navigator, 'connection', {
      value: type ? { type } : undefined,
      configurable: true,
    });
  }

  beforeEach(() => setConnection(undefined));
  afterEach(() => {
    Object.defineProperty(navigator, 'connection', { value: original, configurable: true });
  });

  it('always includes the STUN defaults', () => {
    const servers = resolveIceServers({});
    expect(servers.slice(0, DEFAULT_ICE.length)).toEqual(DEFAULT_ICE);
  });

  it('merges primary and fallback relays', () => {
    const servers = resolveIceServers({
      turn_servers: [TURN],
      ice_fallback_servers: [{ urls: 'turn:fallback.example.com:3478', username: 'u', credential: 'c' }],
    });
    expect(hasTurnServer(servers)).toBe(true);
    expect(servers).toHaveLength(DEFAULT_ICE.length + 2);
  });

  it('still honours the legacy turn_servers key alone', () => {
    const servers = resolveIceServers({ turn_servers: [TURN] });
    expect(servers).toHaveLength(DEFAULT_ICE.length + 1);
  });

  it('puts relays before STUN on a cellular network', () => {
    setConnection('cellular');
    expect(isCellularNetwork()).toBe(true);
    const servers = resolveIceServers({ ice_fallback_servers: [TURN] });
    expect(servers[0]).toEqual({
      urls: ['turn:turn.example.com:3478'],
      username: 'user',
      credential: 'secret',
    });
  });

  it('puts STUN first on a non-cellular network', () => {
    setConnection('wifi');
    expect(isCellularNetwork()).toBe(false);
    const servers = resolveIceServers({ ice_fallback_servers: [TURN] });
    expect(servers[0]).toEqual(DEFAULT_ICE[0]);
  });

  it('ignores malformed entries instead of passing them to the browser', () => {
    const servers = resolveIceServers({
      turn_servers: [{ urls: 'turn:broken:3478' }, TURN],
    });
    expect(servers).toHaveLength(DEFAULT_ICE.length + 1);
  });
});
