/**
 * Direct peer-to-peer file transfer over a WebRTC data channel.
 *
 * Files above the 25 MB storage limit never touch a MestaChat bucket. The sender
 * reads the file slice by slice, encrypts each slice with the conversation's
 * end-to-end key (AES-GCM, fresh IV per chunk) and pushes it straight to the peer.
 * The server only ever sees signalling metadata and progress counters.
 *
 * TURN is used only when a direct host/srflx path cannot be established; the
 * `relay` flag reports which path won so the UI can label it honestly.
 */

import type { RealtimeChannel } from '@supabase/supabase-js';
import { getConversationKey } from '@/lib/e2ee';
import { hashBlob } from '@/lib/sha256';
import { db } from '@/services/db';
import { fetchSettings } from '@/services/api';
import { DEFAULT_ICE, loadIceServers } from '@/lib/iceServers';

export const STORAGE_LIMIT = 25 * 1024 * 1024;
export const DIRECT_LIMIT = 2 * 1024 * 1024 * 1024;

const CHUNK_SIZE = 64 * 1024;
const HIGH_WATER = 8 * 1024 * 1024;
const LOW_WATER = 1 * 1024 * 1024;
const IV_LENGTH = 12;
const HEADER_LENGTH = 4 + IV_LENGTH;

export type TransferState =
  | 'idle'
  | 'connecting'
  | 'waiting'
  | 'transferring'
  | 'paused'
  | 'reconnecting'
  | 'verifying'
  | 'completed'
  | 'cancelled'
  | 'failed';

export interface TransferProgress {
  state: TransferState;
  bytes: number;
  total: number;
  speed: number;
  relay: boolean;
  error?: string;
}

export interface TransferMeta {
  name: string;
  size: number;
  mime: string;
  sha256: string;
}

type Signal =
  | { kind: 'offer'; sdp: RTCSessionDescriptionInit }
  | { kind: 'answer'; sdp: RTCSessionDescriptionInit }
  | { kind: 'ice'; candidate: RTCIceCandidateInit }
  | { kind: 'ready' }
  | { kind: 'decline' };

type Control =
  | ({ t: 'meta' } & TransferMeta)
  | { t: 'pause' }
  | { t: 'resume' }
  | { t: 'cancel'; reason?: string }
  | { t: 'progress'; index: number }
  | { t: 'done' }
  | { t: 'ack'; ok: boolean; sha256?: string };

interface Sink {
  write(chunk: Uint8Array): Promise<void>;
  finish(): Promise<Blob | null>;
  abort(): Promise<void>;
}

/** Streams straight to disk where the File System Access API exists (desktop Chrome/Edge). */
class FileSystemSink implements Sink {
  private stream: FileSystemWritableFileStream;
  private handle: FileSystemFileHandle;

  constructor(handle: FileSystemFileHandle, stream: FileSystemWritableFileStream) {
    this.handle = handle;
    this.stream = stream;
  }

  async write(chunk: Uint8Array): Promise<void> {
    await this.stream.write(chunk as unknown as BufferSource);
  }

  async finish(): Promise<Blob | null> {
    await this.stream.close();
    return this.handle.getFile();
  }

  async abort(): Promise<void> {
    try {
      await this.stream.abort();
    } catch {
      /* already closed */
    }
  }
}

/** Fallback for browsers without a disk sink. Holds the file in memory. */
class MemorySink implements Sink {
  private parts: Uint8Array[] = [];

  async write(chunk: Uint8Array): Promise<void> {
    this.parts.push(chunk);
  }

  async finish(): Promise<Blob | null> {
    const blob = new Blob(this.parts as unknown as BlobPart[]);
    this.parts = [];
    return blob;
  }

  async abort(): Promise<void> {
    this.parts = [];
  }
}

export function canStreamToDisk(): boolean {
  return typeof window !== 'undefined' && 'showSaveFilePicker' in window;
}

/** Ask the user where to save, then open a streaming sink. Must run inside a user gesture. */
export async function openSink(fileName: string): Promise<Sink> {
  if (canStreamToDisk()) {
    try {
      const picker = (
        window as unknown as {
          showSaveFilePicker: (options: unknown) => Promise<FileSystemFileHandle>;
        }
      ).showSaveFilePicker;
      const handle = await picker({ suggestedName: fileName });
      const stream = await handle.createWritable();
      return new FileSystemSink(handle, stream);
    } catch (err) {
      // A cancelled picker must not silently fall back to memory.
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
    }
  }
  return new MemorySink();
}

export interface P2PTransferOptions {
  transferId: string;
  conversationId: string;
  role: 'sender' | 'receiver';
  file?: File;
  sink?: Sink;
  onProgress: (progress: TransferProgress) => void;
  onComplete: (result: { blob: Blob | null; sha256: string }) => void;
  onError: (message: string) => void;
}

export class P2PTransfer {
  private opts: P2PTransferOptions;
  private pc: RTCPeerConnection | null = null;
  private channel: RTCDataChannel | null = null;
  private signal: RealtimeChannel | null = null;
  private key: CryptoKey | null = null;
  private sink: Sink | null = null;
  private meta: TransferMeta | null = null;

  private state: TransferState = 'idle';
  private bytes = 0;
  private total = 0;
  private relay = false;
  private paused = false;
  private cancelled = false;
  private pauseGate: (() => void) | null = null;
  private startedAt = 0;
  private lastSampleAt = 0;
  private lastSampleBytes = 0;
  private speed = 0;
  private iceServers: RTCIceServer[] = DEFAULT_ICE;

  /** Highest chunk index the receiver has confirmed writing to its sink. */
  private ackedIndex = -1;
  private reconnectAttempts = 0;
  private readonly maxReconnects = 5;
  private reconnecting = false;

  constructor(options: P2PTransferOptions) {
    this.opts = options;
    this.total = options.file?.size ?? 0;
    // A receiver always needs somewhere to put the bytes. Without an explicit
    // sink it buffers in memory, which is what the IndexedDB path uses: the
    // blob is persisted once the transfer verifies.
    this.sink = options.sink ?? (options.role === 'receiver' ? new MemorySink() : null);
  }

  async start(): Promise<void> {
    this.setState('connecting');

    try {
      this.key = await getConversationKey(this.opts.conversationId);
    } catch {
      this.key = null;
    }
    if (!this.key) {
      this.fail('The conversation key is unavailable on this device, so the file cannot be encrypted.');
      return;
    }

    try {
      this.iceServers = await loadIceServers();
    } catch {
      /* STUN-only is still a valid attempt; TURN is the fallback, not the default */
    }

    this.signal = db.channel(`transfer:${this.opts.transferId}`, {
      config: { broadcast: { self: false } },
    });
    this.signal.on('broadcast', { event: 'signal' }, ({ payload }) => {
      void this.onSignal(payload as Signal);
    });
    await this.signal.subscribe();

    this.pc = new RTCPeerConnection({ iceServers: this.iceServers });
    this.pc.onicecandidate = (event) => {
      if (event.candidate) {
        void this.sendSignal({ kind: 'ice', candidate: event.candidate.toJSON() });
      }
    };
    this.pc.oniceconnectionstatechange = () => {
      const connection = this.pc?.iceConnectionState;
      if (connection === 'failed' && !this.cancelled) {
        // Recover the path without losing the data channel.
        this.pc?.restartIce();
        if (this.opts.role === 'sender') void this.sendOffer();
      }
    };
    this.pc.onconnectionstatechange = () => {
      if (this.pc?.connectionState === 'failed' && !this.cancelled) {
        this.fail('The direct connection dropped. Retry to reconnect.');
      }
    };

    if (this.opts.role === 'sender') {
      this.channel = this.pc.createDataChannel('mesta-file', { ordered: true });
      this.wireChannel();
      await this.sendOffer();
    } else {
      this.pc.ondatachannel = (event) => {
        this.channel = event.channel;
        this.wireChannel();
      };
      // Broadcast is ephemeral: the sender's first offer may have fired before this
      // side joined the channel, so ask for a fresh one.
      await this.sendSignal({ kind: 'ready' });
    }

    this.setState('waiting');
  }

  private async sendOffer() {
    if (!this.pc || this.pc.signalingState === 'closed') return;
    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    await this.sendSignal({ kind: 'offer', sdp: offer });
  }

  private async sendSignal(payload: Signal) {
    await this.signal?.send({ type: 'broadcast', event: 'signal', payload });
  }

  private async onSignal(payload: Signal) {
    if (this.cancelled || !this.pc) return;

    if (payload.kind === 'offer' && this.opts.role === 'receiver') {
      await this.pc.setRemoteDescription(payload.sdp);
      const answer = await this.pc.createAnswer();
      await this.pc.setLocalDescription(answer);
      await this.sendSignal({ kind: 'answer', sdp: answer });
      return;
    }

    if (payload.kind === 'answer' && this.opts.role === 'sender') {
      if (this.pc.signalingState === 'have-local-offer') {
        await this.pc.setRemoteDescription(payload.sdp);
      }
      return;
    }

    if (payload.kind === 'ice') {
      try {
        await this.pc.addIceCandidate(payload.candidate);
      } catch {
        /* candidates that arrive before the remote description are dropped */
      }
      return;
    }

    if (payload.kind === 'ready' && this.opts.role === 'sender') {
      if (!this.pc || this.pc.signalingState === 'closed') {
        this.reconnectAttempts = 0;
        await this.handleDrop();
      } else {
        await this.sendOffer();
      }
      return;
    }

    if (payload.kind === 'decline') {
      this.fail('The recipient declined the transfer.');
    }
  }

  private wireChannel() {
    const channel = this.channel;
    if (!channel) return;

    channel.binaryType = 'arraybuffer';
    channel.bufferedAmountLowThreshold = LOW_WATER;

    channel.onopen = () => {
      this.detectRelay();
      if (this.opts.role === 'sender') {
        // A reconnect resumes from the last confirmed chunk instead of restarting.
        if (this.meta) void this.resumeSending();
        else void this.beginSending();
      } else {
        this.setState('transferring');
      }
    };

    channel.onclose = () => {
      if (!this.cancelled && this.state !== 'completed') {
        void this.handleDrop();
      }
    };

    channel.onerror = () => {
      if (!this.cancelled && this.state !== 'completed') {
        void this.handleDrop();
      }
    };

    channel.onmessage = (event) => {
      if (typeof event.data === 'string') {
        this.onControl(JSON.parse(event.data) as Control);
      } else {
        void this.onChunk(event.data as ArrayBuffer);
      }
    };
  }

  /** Inspect the winning candidate pair to tell the user whether TURN relayed the bytes. */
  private async detectRelay() {
    if (!this.pc) return;
    try {
      const stats = await this.pc.getStats();
      stats.forEach((report) => {
        if (report.type === 'candidate-pair' && report.state === 'succeeded') {
          const local = stats.get(report.localCandidateId);
          const remote = stats.get(report.remoteCandidateId);
          this.relay = local?.candidateType === 'relay' || remote?.candidateType === 'relay';
        }
      });
      this.emit();
    } catch {
      /* stats are diagnostic only */
    }
  }

  private async beginSending() {
    const file = this.opts.file;
    if (!file || !this.key) {
      this.fail('The file is no longer available.');
      return;
    }

    this.setState('transferring');
    this.startedAt = performance.now();
    this.lastSampleAt = this.startedAt;

    const sha256 = await hashBlob(file);
    this.meta = { name: file.name, size: file.size, mime: file.type || 'application/octet-stream', sha256 };
    this.channel?.send(JSON.stringify({ t: 'meta', ...this.meta }));

    await this.pump(file, 0);
  }

  /** Continue from the first chunk the receiver has not confirmed. */
  private async resumeSending() {
    const file = this.opts.file;
    if (!file || !this.key) return;
    this.setState('transferring');
    await this.pump(file, this.ackedIndex + 1);
  }

  private async pump(file: File, startIndex: number) {
    const key = this.key;
    if (!key) return;

    let index = startIndex;
    let offset = startIndex * CHUNK_SIZE;

    while (offset < file.size) {
      if (this.cancelled) return;
      await this.waitIfPaused();
      if (this.cancelled) return;

      const end = Math.min(offset + CHUNK_SIZE, file.size);
      const plain = await file.slice(offset, end).arrayBuffer();
      const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
      const cipher = new Uint8Array(
        await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain),
      );

      const frame = new Uint8Array(HEADER_LENGTH + cipher.length);
      new DataView(frame.buffer).setUint32(0, index, false);
      frame.set(iv, 4);
      frame.set(cipher, HEADER_LENGTH);

      await this.waitForDrain();
      if (this.cancelled) return;

      this.channel?.send(frame);
      offset = end;
      index += 1;
      this.bytes = offset;
      this.emit();
    }

    this.channel?.send(JSON.stringify({ t: 'done' }));
    this.setState('verifying');
  }

  private waitForDrain(): Promise<void> {
    const channel = this.channel;
    if (!channel || channel.bufferedAmount < HIGH_WATER) return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        channel.removeEventListener('bufferedamountlow', done);
        resolve();
      };
      channel.addEventListener('bufferedamountlow', done);
    });
  }

  private waitIfPaused(): Promise<void> {
    if (!this.paused) return Promise.resolve();
    return new Promise((resolve) => {
      this.pauseGate = resolve;
    });
  }

  private async onChunk(data: ArrayBuffer) {
    if (!this.key || !this.sink) return;
    try {
      const index = new DataView(data).getUint32(0, false);
      const iv = new Uint8Array(data, 4, IV_LENGTH);
      const cipher = new Uint8Array(data, HEADER_LENGTH);
      const plain = new Uint8Array(
        await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, this.key, cipher),
      );
      await this.sink.write(plain);
      this.bytes += plain.length;
      this.emit();

      // Confirm roughly every 2 MB so a reconnect resumes near the break, not at zero.
      if (index % 32 === 0) {
        this.channel?.send(JSON.stringify({ t: 'progress', index }));
      }
    } catch {
      this.fail('A chunk failed to decrypt. The transfer was stopped to protect the file.');
    }
  }

  private async onControl(message: Control) {
    if (message.t === 'meta') {
      this.meta = { name: message.name, size: message.size, mime: message.mime, sha256: message.sha256 };
      this.total = message.size;
      this.emit();
      return;
    }

    if (message.t === 'pause') {
      this.paused = true;
      this.setState('paused');
      return;
    }

    if (message.t === 'resume') {
      this.paused = false;
      this.pauseGate?.();
      this.pauseGate = null;
      this.setState('transferring');
      return;
    }

    if (message.t === 'cancel') {
      this.cancelled = true;
      await this.sink?.abort();
      this.setState('cancelled');
      this.teardown();
      return;
    }

    if (message.t === 'progress' && this.opts.role === 'sender') {
      if (message.index > this.ackedIndex) {
        this.ackedIndex = message.index;
        // Real forward progress resets the retry budget.
        this.reconnectAttempts = 0;
      }
      return;
    }

    if (message.t === 'done' && this.opts.role === 'receiver') {
      await this.verifyAndFinish();
      return;
    }

    if (message.t === 'ack' && this.opts.role === 'sender') {
      if (message.ok) {
        this.setState('completed');
        this.opts.onComplete({ blob: null, sha256: this.meta?.sha256 ?? '' });
        void this.markRow('completed');
      } else {
        this.fail('The recipient reported a checksum mismatch.');
      }
      this.teardown();
    }
  }

  private async verifyAndFinish() {
    if (!this.sink || !this.meta) return;
    this.setState('verifying');

    const blob = await this.sink.finish();
    if (!blob) {
      this.fail('The file could not be assembled.');
      return;
    }

    const digest = await hashBlob(blob);
    const ok = digest === this.meta.sha256;

    this.channel?.send(JSON.stringify({ t: 'ack', ok, sha256: digest }));

    if (!ok) {
      this.fail('The checksum did not match, so the file was discarded.');
      return;
    }

    this.setState('completed');
    this.opts.onComplete({ blob, sha256: digest });
    void this.markRow('completed');
    this.teardown();
  }

  /**
   * Rebuild the peer connection after a drop and resume from the last confirmed
   * chunk. Retries back off exponentially; real forward progress resets the budget.
   */
  private async handleDrop() {
    if (this.cancelled || this.state === 'completed' || this.reconnecting) return;

    if (this.reconnectAttempts >= this.maxReconnects) {
      this.fail('The connection could not be restored after several attempts.');
      return;
    }

    this.reconnecting = true;
    this.reconnectAttempts += 1;
    this.setState('reconnecting');

    const delay = Math.min(1000 * 2 ** (this.reconnectAttempts - 1), 16000);
    await new Promise((resolve) => setTimeout(resolve, delay));

    if (this.cancelled) {
      this.reconnecting = false;
      return;
    }

    try {
      this.channel?.close();
      this.pc?.close();
    } catch {
      /* already closed */
    }

    this.pc = new RTCPeerConnection({ iceServers: this.iceServers });
    this.pc.onicecandidate = (event) => {
      if (event.candidate) {
        void this.sendSignal({ kind: 'ice', candidate: event.candidate.toJSON() });
      }
    };
    this.pc.onconnectionstatechange = () => {
      if (this.pc?.connectionState === 'failed' && !this.cancelled) void this.handleDrop();
    };

    if (this.opts.role === 'sender') {
      this.channel = this.pc.createDataChannel('mesta-file', { ordered: true });
      this.wireChannel();
      await this.sendOffer();
    } else {
      this.pc.ondatachannel = (event) => {
        this.channel = event.channel;
        this.wireChannel();
      };
      await this.sendSignal({ kind: 'ready' });
    }

    this.reconnecting = false;
  }

  pause() {
    if (this.state !== 'transferring') return;
    this.paused = true;
    this.channel?.send(JSON.stringify({ t: 'pause' }));
    this.setState('paused');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.paused = false;
    this.pauseGate?.();
    this.pauseGate = null;
    this.channel?.send(JSON.stringify({ t: 'resume' }));
    this.setState('transferring');
  }

  async cancel() {
    if (this.cancelled) return;
    this.cancelled = true;
    try {
      this.channel?.send(JSON.stringify({ t: 'cancel' }));
    } catch {
      /* channel may already be gone */
    }
    await this.sink?.abort();
    this.setState('cancelled');
    void this.markRow('cancelled');
    this.teardown();
  }

  private async markRow(status: string) {
    try {
      await db
        .from('file_transfers')
        .update({ status, bytes_transferred: this.bytes, relay_used: this.relay })
        .eq('id', this.opts.transferId);
    } catch {
      /* progress bookkeeping must never break the transfer itself */
    }
  }

  private setState(state: TransferState) {
    this.state = state;
    this.emit();
  }

  private emit() {
    const now = performance.now();
    if (now - this.lastSampleAt >= 500) {
      const deltaBytes = this.bytes - this.lastSampleBytes;
      const deltaSeconds = (now - this.lastSampleAt) / 1000;
      if (deltaSeconds > 0) this.speed = deltaBytes / deltaSeconds;
      this.lastSampleAt = now;
      this.lastSampleBytes = this.bytes;
    }

    this.opts.onProgress({
      state: this.state,
      bytes: this.bytes,
      total: this.total,
      speed: this.speed,
      relay: this.relay,
    });
  }

  private fail(message: string) {
    this.setState('failed');
    this.opts.onError(message);
    void this.markRow('failed');
    this.teardown();
  }

  private teardown() {
    try {
      this.channel?.close();
    } catch {
      /* already closed */
    }
    try {
      this.pc?.close();
    } catch {
      /* already closed */
    }
    if (this.signal) {
      void this.signal.unsubscribe();
      this.signal = null;
    }
    this.channel = null;
    this.pc = null;
  }
}
