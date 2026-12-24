import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = readFileSync(resolve(process.cwd(), 'supabase/functions/push-send/index.ts'), 'utf8');
const shared = readFileSync(
  resolve(process.cwd(), 'supabase/functions/_shared/onesignal.ts'),
  'utf8',
);

describe('direct message payload', () => {
  it('titles the alert with the sender and bodies it with the message text', () => {
    expect(src).toContain('title: isGroup ? pushGroupName : senderName,');
    expect(src).toContain('body: contentPreview,');
  });

  it('opens the conversation the message belongs to', () => {
    expect(src).toContain('url: `/app/chats/${msg.conversation_id}?m=${msg.id}&reply=1`');
  });

  it('falls back to a type label when there is no text', () => {
    expect(src).toContain('mediaPreviewPhrase(String(msg.msg_type)');
  });
});

describe('group message payload', () => {
  it('titles the alert with the group name', () => {
    expect(src).toContain("pushGroupName = isGroup ? conv?.title?.trim() || 'Group' : '';");
  });

  it('prefixes the body with the sender name', () => {
    expect(src).toContain('? `${pushSenderName}: ${body}`');
  });

  it('keeps the bare preview in the data payload for the Android banner', () => {
    expect(src).toContain('bodyPreview: showPreview ? body : ');
  });
});

describe('call notification payload', () => {
  it('rings at high priority and cannot be swiped away', () => {
    expect(shared).toContain('priority: input.priority ?? 10,');
    expect(src).toContain('requireInteraction: true,');
    expect(src).toContain('alwaysSound: true,');
  });

  it('names the caller and the call type', () => {
    expect(src).toContain('title: isGroupCall ? groupTitle : callerName,');
    expect(src).toContain("`is calling you – ${isVideo ? 'Video' : 'Audio'} Call`");
  });

  it('collapses repeated rings for the same call', () => {
    expect(src).toContain('tag: `call:${callRow.id}`,');
    expect(src).toContain('collapseId = callId ?? undefined;');
  });
});

describe('call end dismissal', () => {
  it('dismisses the ringing alert by the same tag it was raised with', () => {
    expect(src).toContain('dismissTag = `call:${callRow.id}`;');
  });

  it('still notifies the callee about a missed call', () => {
    expect(src).toContain("eventKey = `call:${callRow.id}:missed`;");
    expect(src).toContain('recipients = callRow.callee_id ? [callRow.callee_id] : [];');
  });

  it('stops every ringing device except the one that acted', () => {
    expect(src).toContain('id !== actorId,');
  });
});

describe('self exclusion', () => {
  it('never sends a message alert to its own sender', () => {
    expect(src).toContain(".neq('user_id', msg.sender_id);");
  });

  it('never sends any alert to the actor', () => {
    expect(src).toContain('if (actorId && userId === actorId) continue;');
  });
});
