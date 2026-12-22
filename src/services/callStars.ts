const KEY = 'mesta:starred-calls';

export function getStarredCalls(): string[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function setStarredCalls(ids: string[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* storage unavailable — the star simply does not persist */
  }
}

export function toggleStarredCall(id: string): string[] {
  const current = getStarredCalls();
  const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
  setStarredCalls(next);
  return next;
}
