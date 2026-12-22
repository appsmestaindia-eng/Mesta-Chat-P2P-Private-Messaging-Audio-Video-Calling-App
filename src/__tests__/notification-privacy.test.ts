import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  LOCKED_NOTIFICATION_BODY,
  LOCKED_NOTIFICATION_TITLE,
  isMessageCategory,
  resolveNotificationCopy,
} from '@/lib/notificationPrivacy';

const swSource = readFileSync(resolve(process.cwd(), 'public/sw.js'), 'utf8');
const pushSource = readFileSync(
  resolve(process.cwd(), 'supabase/functions/push-send/index.ts'),
  'utf8',
);

describe('locked notification copy', () => {
  it('uses the exact required wording', () => {
    expect(LOCKED_NOTIFICATION_TITLE).toBe('New message received');
    expect(LOCKED_NOTIFICATION_BODY).toBe('Please unlock to see');
  });
});

describe('message categories', () => {
  it('covers text, media, voice and groups', () => {
    for (const category of ['messages', 'media', 'voice', 'groups']) {
      expect(isMessageCategory(category)).toBe(true);
    }
  });

  it('leaves calls and movements alone', () => {
    expect(isMessageCategory('audio_calls')).toBe(false);
    expect(isMessageCategory('video_calls')).toBe(false);
    expect(isMessageCategory('movements')).toBe(false);
  });
});

describe('resolveNotificationCopy', () => {
  const copy = { title: 'Ada', body: 'see you at 8' };

  it('redacts every message category when App Lock is on', () => {
    for (const category of ['messages', 'media', 'voice', 'groups']) {
      const result = resolveNotificationCopy(copy, category, true);
      expect(result).toEqual({
        title: 'New message received',
        body: 'Please unlock to see',
        redacted: true,
      });
    }
  });

  it('keeps the original copy when App Lock is off', () => {
    expect(resolveNotificationCopy(copy, 'messages', false)).toEqual({
      ...copy,
      redacted: false,
    });
  });

  it('never leaks the sender or the text while redacted', () => {
    const result = resolveNotificationCopy(copy, 'messages', true);
    expect(result.title).not.toContain('Ada');
    expect(result.body).not.toContain('8');
  });
});

describe('service worker guard', () => {
  it('forces the privacy copy when the payload is marked redacted', () => {
    expect(swSource).toContain("const redacted = data.redacted === true;");
    expect(swSource).toContain("redacted ? 'New message received'");
    expect(swSource).toContain("redacted ? 'Please unlock to see'");
  });

  it('drops actions and forces private visibility when redacted', () => {
    expect(swSource).toContain("visibility: redacted ? 'private'");
    expect(swSource).toContain('actions: redacted ? []');
  });

  it('shows the computed title, not the raw payload title', () => {
    expect(swSource).toContain('showNotification(title, options)');
  });
});

describe('push-send redaction', () => {
  it('reads the per-account App Lock flag', () => {
    expect(pushSource).toContain("select('app_lock_enabled')");
  });

  it('redacts before the payload is built', () => {
    expect(pushSource).toContain('const redacted = MESSAGE_CATEGORIES.has(copy.pref)');
    expect(pushSource).toContain('const title = redacted ? LOCKED_TITLE : baseTitle;');
    expect(pushSource).toContain('const body = redacted ? LOCKED_BODY : baseBody;');
  });

  it('marks the payload and strips actions', () => {
    expect(pushSource).toContain('redacted,');
    expect(pushSource).toContain('actions: redacted ? []');
  });

  it('keeps Secret Chat suppression ahead of the copy', () => {
    const vaultIndex = pushSource.indexOf("skipped: 'secret-chat'");
    const redactIndex = pushSource.indexOf('const redacted = MESSAGE_CATEGORIES');
    expect(vaultIndex).toBeGreaterThan(-1);
    expect(redactIndex).toBeGreaterThan(vaultIndex);
  });
});
