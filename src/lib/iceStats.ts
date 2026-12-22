/**
 * Reads the selected ICE candidate pair from WebRTC statistics.
 *
 * This is the only honest way to answer "is this call actually relayed?".
 * A call can connect over a direct path on one network and need the relay on
 * another, and nothing in the UI can tell them apart without asking the
 * transport which pair it settled on.
 */

export interface IcePathReport {
  /** True when either end of the selected pair is a TURN relay candidate. */
  relayed: boolean;
  localType: string | null;
  remoteType: string | null;
  protocol: string | null;
  localAddress: string | null;
  remoteAddress: string | null;
}

type StatRow = {
  id: string;
  type: string;
  selectedCandidatePairId?: string;
  selected?: boolean;
  nominated?: boolean;
  localCandidateId?: string;
  remoteCandidateId?: string;
  protocol?: string;
  candidateType?: string;
  address?: string;
};

export async function inspectIcePath(pc: RTCPeerConnection): Promise<IcePathReport | null> {
  let report: RTCStatsReport;
  try {
    report = await pc.getStats();
  } catch {
    return null;
  }

  const pairs = new Map<string, StatRow>();
  const candidates = new Map<string, StatRow>();
  let selectedPairId: string | null = null;

  report.forEach((entry) => {
    const row = entry as unknown as StatRow;
    if (row.type === 'transport' && row.selectedCandidatePairId) {
      selectedPairId = row.selectedCandidatePairId;
    } else if (row.type === 'candidate-pair') {
      pairs.set(row.id, row);
    } else if (row.type === 'local-candidate' || row.type === 'remote-candidate') {
      candidates.set(row.id, row);
    }
  });

  // Older WebView builds omit the transport's selectedCandidatePairId, so fall
  // back to the nominated pair.
  if (!selectedPairId) {
    for (const [id, pair] of pairs) {
      if (pair.selected || pair.nominated) {
        selectedPairId = id;
        break;
      }
    }
  }
  if (!selectedPairId) return null;

  const pair = pairs.get(selectedPairId);
  if (!pair) return null;

  const local = pair.localCandidateId ? candidates.get(pair.localCandidateId) : undefined;
  const remote = pair.remoteCandidateId ? candidates.get(pair.remoteCandidateId) : undefined;
  const localType = local?.candidateType ?? null;
  const remoteType = remote?.candidateType ?? null;

  return {
    relayed: localType === 'relay' || remoteType === 'relay',
    localType,
    remoteType,
    protocol: pair.protocol ?? local?.protocol ?? null,
    localAddress: local?.address ?? null,
    remoteAddress: remote?.address ?? null,
  };
}
