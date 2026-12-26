type Checked = Window & { __mestaShareCheck?: () => boolean };

/**
 * Ends a screen share nobody can see any more. When the network drops, or the
 * other phone dies in the middle of a call, no "call ended" ever arrives. A
 * short dropout is tolerated; the call itself may still reconnect.
 *
 * Android also runs the check from its capture service, because timers in a
 * page behind another app can be slowed down to once a minute.
 */
export function watchShare(
  isConnected: () => boolean,
  stop: () => void,
  { wasConnected = false, graceMs = 5000 } = {},
): () => void {
  let seen = wasConnected;
  let lostAt: number | null = null;
  let over = false;

  const check = (): boolean => {
    if (over) return false;
    if (isConnected()) {
      seen = true;
      lostAt = null;
      return true;
    }
    // In a group someone can share before the first person joins.
    if (!seen && navigator.onLine) return true;
    lostAt ??= Date.now();
    if (Date.now() - lostAt < graceMs) return true;
    over = true;
    stop();
    return false;
  };

  const timer = window.setInterval(check, 1000);
  (window as Checked).__mestaShareCheck = check;
  return () => {
    over = true;
    window.clearInterval(timer);
    if ((window as Checked).__mestaShareCheck === check) delete (window as Checked).__mestaShareCheck;
  };
}
