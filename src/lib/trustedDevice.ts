const key = (userId: string) => `mesta:trusted:${userId}`;

/** True when this browser is allowed to remember the recovery phrase. */
export function isTrustedDevice(userId: string): boolean {
  try {
    return Boolean(localStorage.getItem(key(userId)));
  } catch {
    return false;
  }
}

export function trustDevice(userId: string, phrase: string): void {
  try {
    localStorage.setItem(key(userId), phrase);
  } catch {
    /* storage unavailable — the device simply stays untrusted */
  }
}

export function untrustDevice(userId: string): void {
  try {
    localStorage.removeItem(key(userId));
  } catch {
    /* ignore */
  }
}

export function trustedPhrase(userId: string): string | null {
  try {
    return localStorage.getItem(key(userId));
  } catch {
    return null;
  }
}
