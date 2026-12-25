/** Errors that come from the connection, not from the server's answer. */
function isConnectionError(error: unknown): boolean {
  const text = error instanceof Error ? error.message : String(error);
  return /failed to fetch|network|load failed|timeout|timed out|aborted|gateway|temporarily/i.test(text);
}

/**
 * Repeats a read that failed because the connection was not ready yet, which is
 * normal for a moment after the phone wakes up. Offline it fails at once, so
 * saved data is shown without waiting.
 */
export async function withRetry<T>(read: () => Promise<T>, delays = [300, 900, 2000]): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await read();
    } catch (error) {
      if (attempt >= delays.length || !navigator.onLine || !isConnectionError(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
    }
  }
}
