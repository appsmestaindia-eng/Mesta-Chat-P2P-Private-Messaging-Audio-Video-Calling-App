import type { PublicProfile } from '@/types/types';

/**
 * Session-scoped profile cache.
 *
 * `fetchMembers()` used to issue a second query for every member's profile on
 * every chat open. Switching back and forth between two chats re-fetched the
 * same handful of profiles each time. Profiles change rarely, so a short TTL
 * cache removes those requests entirely without risking stale names.
 *
 * Scoped by account: `reset()` runs on sign-out so a second user on the same
 * device never sees the first user's cached profiles.
 */

const TTL_MS = 5 * 60 * 1000;

interface Entry {
  profile: PublicProfile;
  at: number;
}

let cache = new Map<string, Entry>();

export function getCachedProfile(userId: string): PublicProfile | null {
  const entry = cache.get(userId);
  if (!entry) return null;
  if (Date.now() - entry.at > TTL_MS) {
    cache.delete(userId);
    return null;
  }
  return entry.profile;
}

export function getCachedProfiles(userIds: string[]): {
  found: PublicProfile[];
  missing: string[];
} {
  const found: PublicProfile[] = [];
  const missing: string[] = [];
  for (const id of userIds) {
    const profile = getCachedProfile(id);
    if (profile) found.push(profile);
    else missing.push(id);
  }
  return { found, missing };
}

export function putProfiles(profiles: PublicProfile[]): void {
  const at = Date.now();
  for (const profile of profiles) {
    // `public_profiles` is a view, so `id` is nullable in the generated types.
    if (!profile.id) continue;
    cache.set(profile.id, { profile, at });
  }
}

export function reset(): void {
  cache = new Map();
}
