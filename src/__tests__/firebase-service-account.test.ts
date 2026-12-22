import { describe, expect, it } from 'vitest';
import { readServiceAccount } from '@/lib/firebaseServiceAccount';

const KEY = '-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASC\n-----END PRIVATE KEY-----\n';

const valid = {
  type: 'service_account',
  project_id: 'mesta-chat',
  private_key_id: 'abc123',
  private_key: KEY,
  client_email: 'firebase-adminsdk-abc@mesta-chat.iam.gserviceaccount.com',
  client_id: '1234567890',
  auth_uri: 'https://accounts.google.com/o/oauth2/auth',
  token_uri: 'https://oauth2.googleapis.com/token',
};

describe('service account file', () => {
  it('reads the three fields the server needs', () => {
    const result = readServiceAccount(valid);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.fields.projectId).toBe('mesta-chat');
    expect(result.fields.clientEmail).toBe('firebase-adminsdk-abc@mesta-chat.iam.gserviceaccount.com');
    expect(result.fields.privateKey).toBe(KEY);
  });

  it('accepts a file without the optional type field', () => {
    const { type: _type, ...rest } = valid;
    expect(readServiceAccount(rest).ok).toBe(true);
  });

  it('rejects google-services.json with an explanation of the difference', () => {
    const result = readServiceAccount({
      project_info: { project_id: 'mesta-chat', project_number: '123' },
      client: [{ client_info: { mobilesdk_app_id: '1:123:android:abc' } }],
      configuration_version: '1',
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('google-services.json');
    expect(result.error).toContain('service account JSON');
  });

  it('rejects a different credential type', () => {
    const result = readServiceAccount({ ...valid, type: 'authorized_user' });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('authorized_user');
  });

  it('rejects a missing project_id', () => {
    const { project_id: _p, ...rest } = valid;
    const result = readServiceAccount(rest);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('project_id');
  });

  it('rejects a project_id containing spaces', () => {
    const result = readServiceAccount({ ...valid, project_id: 'mesta chat' });
    expect(result.ok).toBe(false);
  });

  it('rejects a missing client_email', () => {
    const { client_email: _e, ...rest } = valid;
    const result = readServiceAccount(rest);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('client_email');
  });

  it('rejects a malformed client_email', () => {
    const result = readServiceAccount({ ...valid, client_email: 'not-an-email' });
    expect(result.ok).toBe(false);
  });

  it('rejects a missing private_key', () => {
    const { private_key: _k, ...rest } = valid;
    const result = readServiceAccount(rest);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('private_key');
  });

  it('rejects a private_key that is not PEM', () => {
    const result = readServiceAccount({ ...valid, private_key: 'hunter2' });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('PEM');
  });

  it('rejects a private_key with only the opening marker', () => {
    const result = readServiceAccount({
      ...valid,
      private_key: '-----BEGIN PRIVATE KEY-----\nMIIE\n',
    });
    expect(result.ok).toBe(false);
  });

  it('rejects non-objects', () => {
    expect(readServiceAccount(null).ok).toBe(false);
    expect(readServiceAccount('{}').ok).toBe(false);
    expect(readServiceAccount([]).ok).toBe(false);
    expect(readServiceAccount(42).ok).toBe(false);
  });

  it('never echoes the key in an error message', () => {
    const result = readServiceAccount({ ...valid, project_id: '' });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).not.toContain('MIIEvQIBADANBgkqhkiG9w0BAQEFAASC');
  });
});
