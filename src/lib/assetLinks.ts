/**
 * Android Digital Asset Links validation.
 *
 * The official format allows `relation` to be either a single string or an array of
 * strings, and real files from Android Studio use the array form. Both are accepted
 * here; the required relation only has to be present, not to be the only entry.
 */

export const LIVE_URL = 'https://chat.mesta.in/.well-known/assetlinks.json';

export const REQUIRED_RELATION = 'delegate_permission/common.handle_all_urls';

const FINGERPRINT = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/i;

export type Validation = { ok: true; pretty: string } | { ok: false; error: string };

/** Normalise `relation` to a list. Returns null when it is neither a string nor an array. */
export function relationList(value: unknown): string[] | null {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value) && value.every((entry) => typeof entry === 'string')) {
    return value as string[];
  }
  return null;
}

export function validateAssetLinks(raw: string): Validation {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: 'The file is empty.' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    return { ok: false, error: `Invalid JSON: ${err instanceof Error ? err.message : 'could not parse'}` };
  }

  if (!Array.isArray(parsed)) {
    return { ok: false, error: 'The top level must be a JSON array of statements.' };
  }
  if (parsed.length === 0) {
    return { ok: false, error: 'The array is empty. Add at least one statement.' };
  }

  for (let i = 0; i < parsed.length; i += 1) {
    const statement = parsed[i];
    const at = `Statement ${i + 1}`;
    if (!statement || typeof statement !== 'object' || Array.isArray(statement)) {
      return { ok: false, error: `${at} is not an object.` };
    }
    const entry = statement as Record<string, unknown>;

    const relations = relationList(entry.relation);
    if (!relations) {
      return { ok: false, error: `${at} has no relation. Use a string or an array of strings.` };
    }
    if (!relations.includes(REQUIRED_RELATION)) {
      return { ok: false, error: `${at} must include the relation "${REQUIRED_RELATION}".` };
    }

    const target = entry.target;
    if (!target || typeof target !== 'object' || Array.isArray(target)) {
      return { ok: false, error: `${at} has no target object.` };
    }
    const t = target as Record<string, unknown>;
    if (t.namespace !== 'android_app') {
      return { ok: false, error: `${at} target.namespace must be "android_app".` };
    }
    if (typeof t.package_name !== 'string' || !t.package_name.trim()) {
      return { ok: false, error: `${at} target.package_name is missing.` };
    }
    const prints = t.sha256_cert_fingerprints;
    if (!Array.isArray(prints) || prints.length === 0) {
      return { ok: false, error: `${at} target.sha256_cert_fingerprints is missing or empty.` };
    }
    for (const print of prints) {
      if (typeof print !== 'string' || !FINGERPRINT.test(print)) {
        return {
          ok: false,
          error: `${at} has a malformed SHA-256 fingerprint. Expected 32 colon-separated hex pairs.`,
        };
      }
    }
  }

  return { ok: true, pretty: JSON.stringify(parsed, null, 2) };
}
