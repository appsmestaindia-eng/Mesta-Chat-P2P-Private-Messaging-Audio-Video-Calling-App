import { describe, expect, it } from 'vitest';
import { computeCallSafetyCode } from './callSafety';

const ALICE =
  'sha-256 11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00';
const BOB =
  'sha-256 AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99';
const MALLORY =
  'sha-256 00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00';

const sdp = (fingerprint: string) =>
  `v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\na=fingerprint:${fingerprint}\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n`;

describe('computeCallSafetyCode', () => {
  it('derives the same code on both sides regardless of direction', async () => {
    const caller = await computeCallSafetyCode(sdp(ALICE), sdp(BOB));
    const callee = await computeCallSafetyCode(sdp(BOB), sdp(ALICE));
    expect(caller).toBe(callee);
    expect(caller).toMatch(/^[0-9A-F]{4} [0-9A-F]{4} [0-9A-F]{4} [0-9A-F]{4}$/);
  });

  it('changes when a certificate is substituted', async () => {
    const real = await computeCallSafetyCode(sdp(ALICE), sdp(BOB));
    const intercepted = await computeCallSafetyCode(sdp(ALICE), sdp(MALLORY));
    expect(intercepted).not.toBe(real);
  });

  it('returns empty when a side has no fingerprint', async () => {
    expect(await computeCallSafetyCode('v=0\r\n', sdp(BOB))).toBe('');
  });
});
