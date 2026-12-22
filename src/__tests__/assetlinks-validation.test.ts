import { describe, expect, it } from 'vitest';
import { relationList, validateAssetLinks } from '@/lib/assetLinks';

const FP1 = 'C3:2F:4F:9A:F4:0E:41:C9:A9:9D:00:17:01:F8:21:62:E4:12:55:19:E8:69:03:57:2B:6E:98:66:0E:A9:2A:CF';
const FP2 = 'F1:F1:BB:C1:2B:08:84:C1:02:BD:EF:36:23:B4:79:20:59:7C:38:62:C6:C4:E0:09:17:82:24:E2:75:79:1C:E1';

const statement = (relation: unknown, prints: string[] = [FP1]) => [
  {
    relation,
    target: { namespace: 'android_app', package_name: 'com.mestachat.mestatech', sha256_cert_fingerprints: prints },
  },
];

describe('relationList', () => {
  it('accepts a single string', () => {
    expect(relationList('delegate_permission/common.handle_all_urls')).toEqual([
      'delegate_permission/common.handle_all_urls',
    ]);
  });

  it('accepts an array of strings', () => {
    expect(relationList(['a', 'b'])).toEqual(['a', 'b']);
  });

  it('rejects anything else', () => {
    expect(relationList(undefined)).toBeNull();
    expect(relationList(42)).toBeNull();
    expect(relationList(['a', 1])).toBeNull();
  });
});

describe('validateAssetLinks', () => {
  it('accepts the official array form of relation', () => {
    const result = validateAssetLinks(JSON.stringify(statement(['delegate_permission/common.handle_all_urls'])));
    expect(result.ok).toBe(true);
  });

  it('accepts the string form of relation', () => {
    const result = validateAssetLinks(JSON.stringify(statement('delegate_permission/common.handle_all_urls')));
    expect(result.ok).toBe(true);
  });

  it('accepts the required relation alongside others', () => {
    const result = validateAssetLinks(
      JSON.stringify(statement(['delegate_permission/common.get_login_creds', 'delegate_permission/common.handle_all_urls'])),
    );
    expect(result.ok).toBe(true);
  });

  it('accepts multiple fingerprints', () => {
    const result = validateAssetLinks(
      JSON.stringify(statement(['delegate_permission/common.handle_all_urls'], [FP1, FP2])),
    );
    expect(result.ok).toBe(true);
  });

  it('rejects a relation array without the required value', () => {
    const result = validateAssetLinks(JSON.stringify(statement(['delegate_permission/common.get_login_creds'])));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('must include the relation');
  });

  it('rejects a malformed fingerprint', () => {
    const result = validateAssetLinks(
      JSON.stringify(statement(['delegate_permission/common.handle_all_urls'], ['not-a-fingerprint'])),
    );
    expect(result.ok).toBe(false);
  });

  it('rejects a missing package name', () => {
    const bad = [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', sha256_cert_fingerprints: [FP1] } }];
    const result = validateAssetLinks(JSON.stringify(bad));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('package_name');
  });

  it('rejects a wrong namespace', () => {
    const bad = [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'web', package_name: 'x', sha256_cert_fingerprints: [FP1] } }];
    const result = validateAssetLinks(JSON.stringify(bad));
    expect(result.ok).toBe(false);
  });

  it('rejects invalid JSON', () => {
    const result = validateAssetLinks('{ not json');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('Invalid JSON');
  });

  it('rejects an empty array', () => {
    const result = validateAssetLinks('[]');
    expect(result.ok).toBe(false);
  });

  it('pretty-prints on success', () => {
    const result = validateAssetLinks(JSON.stringify(statement(['delegate_permission/common.handle_all_urls'])));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.pretty).toContain('\n  ');
  });
});
