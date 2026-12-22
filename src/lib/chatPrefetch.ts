import { fetchConversation, fetchMembers, fetchMessages, fetchTombstonedMessages } from '@/services/api';
import { readMessages, readMeta, writeConversation, writeMembers, writeMessages } from '@/lib/chatCache';

/**
 * Warms the cache for a conversation the user is likely to open next.
 *
 * Runs entirely in the background and swallows every error — a failed prefetch
 * must never surface to the user, it just means the chat opens the old way.
 *
 * Two triggers use this: an idle pass over the most recent conversations after
 * the list renders, and a pointer/focus pass when the user hovers or tabs to a
 * row. The hover pass is what makes a tap feel instant: by the time the finger
 * lands, the messages are already on disk.
 */

const PREFETCH_LIMIT = 40;
/** Skip conversations refreshed this recently — they are already warm. */
const FRESH_MS = 60 * 1000;
/** Cap concurrent prefetches so a long list cannot saturate a slow connection. */
const MAX_CONCURRENT = 2;

const inFlight = new Set<string>();
let active = 0;
const queue: Array<() => void> = [];

function schedule(task: () => Promise<void>): void {
  const run = () => {
    active += 1;
    void task().finally(() => {
      active -= 1;
      const next = queue.shift();
      if (next) next();
    });
  };
  if (active < MAX_CONCURRENT) run();
  else queue.push(run);
}

export function prefetchConversation(accountId: string, conversationId: string): void {
  if (!accountId || !conversationId) return;
  const key = `${accountId}:${conversationId}`;
  if (inFlight.has(key)) return;
  inFlight.add(key);

  schedule(async () => {
    try {
      const meta = await readMeta(accountId, conversationId);
      if (meta && Date.now() - meta.updated_at < FRESH_MS) return;

      const since = meta?.newest_at ?? null;
      const cached = since ? await readMessages(accountId, conversationId, PREFETCH_LIMIT) : [];
      const [rows, tombstones] = await Promise.all([
        fetchMessages(
          conversationId,
          since ? { since, limit: PREFETCH_LIMIT } : { limit: PREFETCH_LIMIT },
        ),
        cached.length > 0
          ? fetchTombstonedMessages(conversationId, cached.map((m) => m.id))
          : Promise.resolve([]),
      ]);
      if (rows.length) {
        await writeMessages(accountId, conversationId, rows, {
          hasMore: rows.length >= PREFETCH_LIMIT,
        });
      }
      if (tombstones.length) {
        await writeMessages(accountId, conversationId, tombstones);
      }

      // Header and member list are needed for the first paint too, but only
      // fetch them when the cache has nothing — otherwise the chat's own
      // revalidation handles it.
      if (!meta) {
        const [conv, members] = await Promise.all([
          fetchConversation(conversationId).catch(() => null),
          fetchMembers(conversationId).catch(() => []),
        ]);
        if (conv) await writeConversation(accountId, conversationId, conv);
        if (members.length) await writeMembers(accountId, conversationId, members);
      }
    } catch {
      /* prefetch is best-effort */
    } finally {
      inFlight.delete(key);
    }
  });
}

/** Prefetches the first few conversations once the browser is idle. */
export function prefetchRecent(accountId: string, conversationIds: string[], count = 3): void {
  if (!accountId || !conversationIds.length) return;
  const run = () => {
    conversationIds.slice(0, count).forEach((id) => prefetchConversation(accountId, id));
  };
  if (typeof window === 'undefined') return;
  const idle = (window as unknown as { requestIdleCallback?: (cb: () => void) => number })
    .requestIdleCallback;
  if (idle) idle(run);
  else window.setTimeout(run, 1200);
}
