/**
 * Live state for every direct transfer in this tab.
 *
 * The transfer engine used to live inside the dialog component, so closing or
 * minimizing the dialog destroyed it. Ownership now sits here: the dialog is a
 * view, the store is the source of truth, and a transfer keeps running while
 * the user navigates, minimizes or reopens the panel.
 */

import type { P2PTransfer, TransferProgress } from '@/lib/p2pTransfer';

export type TransferPhase =
  | 'consent'
  | 'connecting'
  | 'transferring'
  | 'paused'
  | 'reconnecting'
  | 'verifying'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface ActiveTransfer {
  id: string;
  messageId: string | null;
  conversationId: string;
  role: 'sender' | 'receiver';
  fileName: string;
  fileSize: number;
  mime: string;
  phase: TransferPhase;
  bytes: number;
  total: number;
  speed: number;
  relay: boolean;
  error?: string;
  minimized: boolean;
  startedAt: number;
  engine: P2PTransfer | null;
}

const transfers = new Map<string, ActiveTransfer>();
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      /* a broken subscriber must not stop the others */
    }
  });
}

export function subscribeTransfers(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function registerTransfer(transfer: ActiveTransfer): void {
  transfers.set(transfer.id, transfer);
  emit();
}

export function updateTransfer(id: string, patch: Partial<ActiveTransfer>): void {
  const current = transfers.get(id);
  if (!current) return;
  transfers.set(id, { ...current, ...patch });
  emit();
}

export function applyProgress(id: string, progress: TransferProgress): void {
  updateTransfer(id, {
    phase: progress.state as TransferPhase,
    bytes: progress.bytes,
    total: progress.total,
    speed: progress.speed,
    relay: progress.relay,
    error: progress.error,
  });
}

export function getTransfer(id: string): ActiveTransfer | null {
  return transfers.get(id) ?? null;
}

export function getTransferByMessage(messageId: string): ActiveTransfer | null {
  for (const transfer of transfers.values()) {
    if (transfer.messageId === messageId) return transfer;
  }
  return null;
}

export function listTransfers(): ActiveTransfer[] {
  return [...transfers.values()].sort((a, b) => a.startedAt - b.startedAt);
}

export function listMinimized(): ActiveTransfer[] {
  return listTransfers().filter((t) => t.minimized && isRunning(t));
}

export function isRunning(transfer: ActiveTransfer): boolean {
  return (
    transfer.phase === 'connecting' ||
    transfer.phase === 'transferring' ||
    transfer.phase === 'paused' ||
    transfer.phase === 'reconnecting' ||
    transfer.phase === 'verifying'
  );
}

export function setMinimized(id: string, minimized: boolean): void {
  updateTransfer(id, { minimized });
}

export function cancelTransfer(id: string): void {
  const transfer = transfers.get(id);
  if (!transfer) return;
  transfer.engine?.cancel();
  updateTransfer(id, { phase: 'cancelled', engine: null });
}

/** Drops a finished transfer from the dock. Never touches the stored file. */
export function dismissTransfer(id: string): void {
  const transfer = transfers.get(id);
  if (transfer && isRunning(transfer)) return;
  transfers.delete(id);
  emit();
}

export function percentOf(transfer: ActiveTransfer): number {
  if (transfer.total <= 0) return 0;
  return Math.min(100, Math.round((transfer.bytes / transfer.total) * 100));
}
