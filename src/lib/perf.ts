/**
 * Lightweight performance instrumentation for chat open / switch.
 *
 * Every measurement is a real `performance.now()` delta taken in the browser.
 * Nothing here is estimated. Samples are kept in memory and exposed on
 * `window.__mestaPerf` so a real device can be measured without a debugger:
 *
 *   __mestaPerf.summary()   // table of median / p95 per metric
 *   __mestaPerf.samples()   // raw samples
 *   __mestaPerf.reset()
 *
 * The harness is intentionally tiny — it must not itself become the cost it is
 * trying to measure.
 */

export type ChatOpenSource = 'cache' | 'network' | 'empty';

export interface ChatOpenSample {
  conversationId: string;
  source: ChatOpenSource;
  /** Route change -> first message painted. */
  openMs: number;
  /** Route change -> messages decrypted and visible. */
  decryptMs: number;
  /** Route change -> latest message visible. */
  latestVisibleMs: number;
  /** Network requests issued for this open. */
  requests: number;
  /** True when the realtime channel was already subscribed (reused). */
  channelReused: boolean;
  at: number;
}

const MAX_SAMPLES = 200;
const samples: ChatOpenSample[] = [];

/** Marks the moment a conversation switch was requested. */
let switchStartedAt = 0;

export function markSwitchStart(): void {
  switchStartedAt = performance.now();
}

export function switchElapsed(): number {
  return switchStartedAt ? performance.now() - switchStartedAt : 0;
}

/**
 * Returns the time since the switch was requested and clears the mark, so a
 * later navigation that never called `markSwitchStart` cannot inherit a stale
 * start time and report a nonsense duration.
 */
export function consumeSwitchElapsed(): number {
  const elapsed = switchStartedAt ? performance.now() - switchStartedAt : 0;
  switchStartedAt = 0;
  return elapsed;
}

export function recordChatOpen(sample: Omit<ChatOpenSample, 'at'>): void {
  samples.push({ ...sample, at: Date.now() });
  if (samples.length > MAX_SAMPLES) samples.shift();
}

function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
}

function stats(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    n: sorted.length,
    median: +percentile(sorted, 0.5).toFixed(1),
    p95: +percentile(sorted, 0.95).toFixed(1),
    min: +(sorted[0] ?? 0).toFixed(1),
    max: +(sorted[sorted.length - 1] ?? 0).toFixed(1),
  };
}

export function summary() {
  const bySource = (source: ChatOpenSource) => samples.filter((s) => s.source === source);
  const build = (rows: ChatOpenSample[]) => ({
    count: rows.length,
    openMs: stats(rows.map((r) => r.openMs)),
    decryptMs: stats(rows.map((r) => r.decryptMs)),
    latestVisibleMs: stats(rows.map((r) => r.latestVisibleMs)),
    requests: stats(rows.map((r) => r.requests)),
    channelReused: rows.filter((r) => r.channelReused).length,
  });
  return {
    all: build(samples),
    cache: build(bySource('cache')),
    network: build(bySource('network')),
  };
}

export function reset(): void {
  samples.length = 0;
}

if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__mestaPerf = {
    summary,
    samples: () => [...samples],
    reset,
  };
}
