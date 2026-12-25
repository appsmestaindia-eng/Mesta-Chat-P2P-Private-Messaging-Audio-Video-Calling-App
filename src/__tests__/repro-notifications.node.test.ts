import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Notification Pipeline Specs', () => {
  it('public/sw.js configures options required for Android heads-up banner', () => {
    const swPath = path.resolve(__dirname, '../../public/sw.js');
    const swContent = fs.readFileSync(swPath, 'utf8');

    // Must have vibrate pattern
    expect(swContent).toMatch(/vibrate:\s*silent\s*\?\s*undefined/);
    // Must NOT force requireInteraction: true for messages (requireInteraction: true makes notifications persistent/sticky on Android, docking them into drawer)
    expect(swContent).not.toMatch(/requireInteraction:\s*data\.requireInteraction\s*!==\s*false/);
    // Must support heads-up interaction options (defaulting to false for non-calls)
    expect(swContent).toMatch(/requireInteraction:\s*Boolean\(data\.requireInteraction\)/);
  });

  it('push-send Edge Function configures high urgency and TTL for prompt Android delivery', () => {
    const edgeFnPath = path.resolve(__dirname, '../../supabase/functions/push-send/index.ts');
    const fnContent = fs.readFileSync(edgeFnPath, 'utf8');

    expect(fnContent).toMatch(/urgency:\s*'high'/);
    expect(fnContent).toMatch(/TTL:\s*3600/);
    // Calls can require interaction, but general messages must not set requireInteraction to true
    expect(fnContent).toMatch(/requireInteraction:\s*copy\.requireInteraction\s*\?\?\s*false/);
  });

  it('push-send Edge Function distinguishes plain text vs encrypted preview modes', () => {
    const edgeFnPath = path.resolve(__dirname, '../../supabase/functions/push-send/index.ts');
    const fnContent = fs.readFileSync(edgeFnPath, 'utf8');

    expect(fnContent).toMatch(/previewMode\s*===\s*'encrypted'/);
    expect(fnContent).toMatch(/Encrypted Message Received\./);
  });

  it('migration extends mark_conversation_read and creates mark_notification_read RPC', () => {
    const migrationPath = path.resolve(
      __dirname,
      '../../supabase/migrations-medo/20261218125000_mark_notifications_read_rpc.sql',
    );
    const sqlContent = fs.readFileSync(migrationPath, 'utf8');

    expect(sqlContent).toMatch(/create or replace function public\.mark_conversation_read/);
    expect(sqlContent).toMatch(/update public\.notification_events/);
    expect(sqlContent).toMatch(/create or replace function public\.mark_notification_read/);
  });
});
