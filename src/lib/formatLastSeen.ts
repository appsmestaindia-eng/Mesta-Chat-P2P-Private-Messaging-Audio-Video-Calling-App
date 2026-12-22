function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/**
 * Formats a stored timestamp in the viewer's own timezone. The value comes
 * straight from `public_profiles.last_seen_at`, which the database has already
 * nulled when the owner's `last_seen` privacy setting excludes this viewer.
 */
export function formatLastSeen(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return 'Last seen recently';

  const diffMs = now.getTime() - then.getTime();
  if (diffMs < 0) return 'Last seen just now';

  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Last seen just now';

  // Calendar days decide "yesterday", not elapsed hours: 22 hours ago can still
  // be yesterday, and 2 hours ago can be today.
  const dayDelta = Math.round((startOfDay(now) - startOfDay(then)) / 86400000);
  if (dayDelta === 0) {
    if (minutes === 1) return 'Last seen 1 minute ago';
    if (minutes < 60) return `Last seen ${minutes} minutes ago`;
    const hours = Math.floor(minutes / 60);
    return hours === 1 ? 'Last seen 1 hour ago' : `Last seen ${hours} hours ago`;
  }
  if (dayDelta === 1) return 'Last seen yesterday';
  if (dayDelta < 7) return `Last seen ${dayDelta} days ago`;

  const date = then.toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
  const time = then.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return `Last seen on ${date} at ${time}`;
}
