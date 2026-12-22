/**
 * Short authentication string for a call.
 *
 * Both sides hash the same two DTLS certificate fingerprints, sorted so the
 * result does not depend on who dialled. If anyone swapped either certificate
 * in transit, the two devices derive different codes and the users can see it.
 */
export async function computeCallSafetyCode(
  localSdp: string,
  remoteSdp: string,
): Promise<string> {
  const fingerprints = [...extractFingerprints(localSdp), ...extractFingerprints(remoteSdp)];
  const unique = [...new Set(fingerprints)].sort();
  if (unique.length < 2) return '';

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(unique.join('|')));

  const hex = Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16)
    .toUpperCase();

  return hex.match(/.{1,4}/g)?.join(' ') ?? hex;
}

function extractFingerprints(sdp: string): string[] {
  const found: string[] = [];
  for (const line of sdp.split(/\r?\n/)) {
    const match = /^a=fingerprint:\s*(\S+)\s+(\S+)\s*$/i.exec(line.trim());
    if (match) found.push(`${match[1].toLowerCase()} ${match[2].toLowerCase()}`);
  }
  return found;
}
