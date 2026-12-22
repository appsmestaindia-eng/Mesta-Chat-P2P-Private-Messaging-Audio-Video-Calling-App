import { describe, expect, it } from 'vitest';
import { buildInvite, shareTarget } from '@/lib/inviteMessage';
import { isReferralCode, referralUrl } from '@/services/referrals';
import { resolveWindow } from '@/pages/admin/AdminFeedbackPage';

describe('referral codes', () => {
  it('accepts exactly eight alphanumerics', () => {
    expect(isReferralCode('AB12CD34')).toBe(true);
    expect(isReferralCode('ab12cd34')).toBe(true);
    expect(isReferralCode('AB12CD3')).toBe(false);
    expect(isReferralCode('AB12CD345')).toBe(false);
    expect(isReferralCode('AB12-CD34')).toBe(false);
    expect(isReferralCode('')).toBe(false);
  });

  it('builds the invite URL from the running origin', () => {
    expect(referralUrl('AB12CD34')).toBe(`${window.location.origin}/invite/AB12CD34`);
  });
});

describe('invite message', () => {
  const invite = buildInvite('Ada', 'https://example.test/invite/AB12CD34');

  it('carries the referral link and the sender name', () => {
    expect(invite.plain).toContain('https://example.test/invite/AB12CD34');
    expect(invite.plain).toContain('Ada invited you');
  });

  it('uses the approved marketing lines', () => {
    expect(invite.plain).toContain('Real Privacy. Meaningful Connections.');
    expect(invite.plain).toContain('Your conversations deserve privacy.');
  });

  it('makes no unverified claims about phone numbers or absolute security', () => {
    const lower = invite.plain.toLowerCase();
    expect(lower).not.toContain('no phone number');
    expect(lower).not.toContain('without a phone');
    expect(lower).not.toContain('100% secure');
    expect(lower).not.toContain('guaranteed');
  });

  it('falls back to a neutral sender when the name is blank', () => {
    expect(buildInvite('   ', 'https://x.test/invite/AB12CD34').plain).toContain(
      'A friend invited you',
    );
  });

  it('formats per channel', () => {
    expect(shareTarget('whatsapp', invite)).toContain('wa.me');
    expect(shareTarget('telegram', invite)).toContain('t.me/share/url');
    expect(shareTarget('sms', invite)).toContain('sms:');
    expect(shareTarget('email', invite)).toContain('mailto:');
    expect(shareTarget('native', invite)).toBe(invite.link);
  });
});

describe('feedback date windows', () => {
  it('returns null for all time', () => {
    expect(resolveWindow('all', '', '')).toBeNull();
  });

  it('covers today only', () => {
    const window = resolveWindow('today', '', '');
    expect(window).not.toBeNull();
    const now = new Date();
    expect(window!.from.getDate()).toBe(now.getDate());
    expect(window!.to.getHours()).toBe(23);
  });

  it('spans seven inclusive days', () => {
    const window = resolveWindow('7d', '', '')!;
    const days = Math.round((window.to.getTime() - window.from.getTime()) / 86_400_000);
    expect(days).toBe(7);
  });

  it('spans thirty inclusive days', () => {
    const window = resolveWindow('30d', '', '')!;
    const days = Math.round((window.to.getTime() - window.from.getTime()) / 86_400_000);
    expect(days).toBe(30);
  });

  it('honours a custom range', () => {
    const window = resolveWindow('custom', '2026-01-01', '2026-01-31')!;
    expect(window.from.getFullYear()).toBe(2026);
    expect(window.from.getMonth()).toBe(0);
    expect(window.from.getDate()).toBe(1);
    expect(window.to.getDate()).toBe(31);
  });

  it('treats an empty custom range as all time', () => {
    expect(resolveWindow('custom', '', '')).toBeNull();
  });
});
