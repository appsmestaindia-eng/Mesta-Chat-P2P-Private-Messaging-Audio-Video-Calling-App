import { SpeakerTracker } from '@/lib/activeSpeaker';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/db/supabase';
import { ensureRealtimeAuth } from '@/lib/realtimeAuth';
import { db } from '@/services/db';
import { SCREEN_SHARE_CONSTRAINTS } from '@/lib/screenShare';

export type GroupCallType = 'audio' | 'video';
export type ParticipantStatus = 'joining' | 'connected' | 'reconnecting' | 'left';

export interface GroupParticipant {
  participantId: string;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  status: ParticipantStatus;
  audioEnabled: boolean;
  videoEnabled: boolean;
  stream: MediaStream | null;
  speaking: boolean;
  isSelf: boolean;
  connectionState: RTCPeerConnectionState | 'idle';
}

type Signal =
  | {
      kind: 'hello';
      from: string;
      to?: string;
      name: string;
      avatar: string | null;
      audio: boolean;
      video: boolean;
    }
  | { kind: 'offer'; from: string; to: string; sdp: RTCSessionDescriptionInit }
  | { kind: 'answer'; from: string; to: string; sdp: RTCSessionDescriptionInit }
  | { kind: 'ice'; from: string; to: string; candidate: RTCIceCandidateInit }
  | { kind: 'leave'; from: string }
  | { kind: 'media'; from: string; audio: boolean; video: boolean }
  | { kind: 'ended'; from: string };

interface PeerEntry {
  pc: RTCPeerConnection;
  stream: MediaStream | null;
  state: RTCPeerConnectionState | 'idle';
  retries: number;
  retryTimer: number | null;
  name: string;
  avatar: string | null;
  audio: boolean;
  video: boolean;
  speaking: boolean;
  pendingCandidates: RTCIceCandidateInit[];
}

export interface GroupCallEngineOptions {
  groupCallId: string;
  selfId: string;
  selfName: string;
  selfAvatar: string | null;
  callType: GroupCallType;
  iceServers: RTCIceServer[];
  onParticipants: (list: GroupParticipant[]) => void;
  onEnded: (reason: string) => void;
  onError: (message: string) => void;
}

const MAX_RECONNECT_ATTEMPTS = 5;
const HEARTBEAT_MS = 10_000;
const SPEAKING_MS = 200;

/**
 * Full-mesh group call engine.
 *
 * Each remote participant gets its own RTCPeerConnection, so a peer leaving,
 * dropping or failing never touches anyone else's media path. Signalling runs
 * over a Supabase broadcast channel scoped to the group call id; every message
 * is addressed to a single participant.
 *
 * Mesh is used because this stack has no media server. That is a real
 * constraint, not a shortcut: mesh upload cost grows with participant count,
 * so quality is scaled down as the room fills.
 */
export class GroupCallEngine {
  private opts: GroupCallEngineOptions;
  private channel: RealtimeChannel | null = null;
  private peers = new Map<string, PeerEntry>();
  private localStream: MediaStream | null = null;
  private audioMuted = false;
  private videoMuted = false;
  private stopped = false;
  private heartbeatTimer: number | null = null;
  private speakingTimer: number | null = null;
  private speakerTracker = new SpeakerTracker();
  private audioCtx: AudioContext | null = null;
  private analysers = new Map<string, { analyser: AnalyserNode; data: Uint8Array<ArrayBuffer> }>();
  private announced = new Set<string>();
  private selfSpeaking = false;

  constructor(options: GroupCallEngineOptions) {
    this.opts = options;
  }

  get stream(): MediaStream | null {
    return this.localStream;
  }

  get isAudioMuted(): boolean {
    return this.audioMuted;
  }

  get isVideoMuted(): boolean {
    return this.videoMuted;
  }

  async start(): Promise<void> {
    this.localStream = await this.openLocalMedia();
    this.videoMuted = this.localStream.getVideoTracks().length === 0;

    // Analyse the local mic too, otherwise the person speaking never gets the
    // highlight on their own screen.
    this.attachAnalyser('self', this.localStream);
    void this.audioCtx?.resume().catch(() => undefined);

    await this.openChannel();
    this.broadcastHello();
    this.startHeartbeat();
    this.startSpeakingLoop();
    this.emit();
  }

  /**
   * Open the camera and mic.
   *
   * A denied camera must not kill the call: the participant still needs to hear
   * and be heard. Video is retried on its own so a WebView that grants the mic
   * but not the camera degrades to an audio call instead of failing outright.
   */
  private async openLocalMedia(): Promise<MediaStream> {
    const wantsVideo = this.opts.callType === 'video';
    const video: MediaTrackConstraints = {
      width: { ideal: 1280 },
      height: { ideal: 720 },
      facingMode: 'user',
    };

    try {
      return await navigator.mediaDevices.getUserMedia({ audio: true, video: wantsVideo ? video : false });
    } catch (error) {
      if (!wantsVideo) throw error;
      this.opts.onError('Camera unavailable — joining with audio only.');
      return navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    }
  }

  /**
   * Live WebRTC counters, so "I cannot see them" can be answered with numbers
   * instead of a guess: bytesReceived and framesDecoded per remote peer.
   */
  async stats(): Promise<
    Array<{
      userId: string;
      connectionState: RTCPeerConnectionState | 'idle';
      inboundVideo: { bytesReceived: number; framesDecoded: number; width: number; height: number } | null;
      inboundAudio: { bytesReceived: number } | null;
      outboundVideo: { bytesSent: number; framesEncoded: number } | null;
    }>
  > {
    const out: Array<{
      userId: string;
      connectionState: RTCPeerConnectionState | 'idle';
      inboundVideo: { bytesReceived: number; framesDecoded: number; width: number; height: number } | null;
      inboundAudio: { bytesReceived: number } | null;
      outboundVideo: { bytesSent: number; framesEncoded: number } | null;
    }> = [];

    for (const [userId, entry] of this.peers) {
      const row = {
        userId,
        connectionState: entry.state,
        inboundVideo: null as { bytesReceived: number; framesDecoded: number; width: number; height: number } | null,
        inboundAudio: null as { bytesReceived: number } | null,
        outboundVideo: null as { bytesSent: number; framesEncoded: number } | null,
      };
      if (entry.pc) {
        const report = await entry.pc.getStats().catch(() => null);
        report?.forEach((item) => {
          const stat = item as unknown as Record<string, number | string>;
          if (stat.type === 'inbound-rtp' && stat.kind === 'video') {
            row.inboundVideo = {
              bytesReceived: Number(stat.bytesReceived ?? 0),
              framesDecoded: Number(stat.framesDecoded ?? 0),
              width: Number(stat.frameWidth ?? 0),
              height: Number(stat.frameHeight ?? 0),
            };
          }
          if (stat.type === 'inbound-rtp' && stat.kind === 'audio') {
            row.inboundAudio = { bytesReceived: Number(stat.bytesReceived ?? 0) };
          }
          if (stat.type === 'outbound-rtp' && stat.kind === 'video') {
            row.outboundVideo = {
              bytesSent: Number(stat.bytesSent ?? 0),
              framesEncoded: Number(stat.framesEncoded ?? 0),
            };
          }
        });
      }
      out.push(row);
    }
    return out;
  }

  private async openChannel(): Promise<void> {
    // Private channel: only members of the group's conversation may join.
    await ensureRealtimeAuth();
    const channel = supabase.channel(`groupcall:${this.opts.groupCallId}`, {
      config: { private: true, broadcast: { self: false } },
    });

    channel.on('broadcast', { event: 'signal' }, ({ payload }) => {
      void this.handleSignal(payload as Signal);
    });

    await new Promise<void>((resolve) => {
      channel.subscribe((status) => {
        if (status === 'SUBSCRIBED') resolve();
      });
    });

    this.channel = channel;
  }

  private send(signal: Signal): void {
    this.channel?.send({ type: 'broadcast', event: 'signal', payload: signal });
  }

  private broadcastHello(): void {
    this.send({
      kind: 'hello',
      from: this.opts.selfId,
      name: this.opts.selfName,
      avatar: this.opts.selfAvatar,
      audio: !this.audioMuted,
      video: !this.videoMuted,
    });
  }

  private async handleSignal(signal: Signal): Promise<void> {
    if (this.stopped) return;
    if (signal.from === this.opts.selfId) return;
    if ('to' in signal && signal.to && signal.to !== this.opts.selfId) return;

    if (signal.kind === 'hello') {
      const known = this.peers.get(signal.from);
      if (known) {
        known.name = signal.name;
        known.avatar = signal.avatar;
        known.audio = signal.audio;
        known.video = signal.video;
      } else {
        this.peers.set(signal.from, {
          pc: null as unknown as RTCPeerConnection,
          stream: null,
          state: 'idle',
          retries: 0,
          retryTimer: null,
          name: signal.name,
          avatar: signal.avatar,
          audio: signal.audio,
          video: signal.video,
          speaking: false,
          pendingCandidates: [],
        });
      }

      // Answer with a directed hello so the newcomer learns about us too.
      if (!this.announced.has(signal.from)) {
        this.announced.add(signal.from);
        this.send({
          kind: 'hello',
          from: this.opts.selfId,
          to: signal.from,
          name: this.opts.selfName,
          avatar: this.opts.selfAvatar,
          audio: !this.audioMuted,
          video: !this.videoMuted,
        });
      }

      // Deterministic tie-break: the lower user id offers, so two peers never
      // create an offer at the same time.
      if (this.opts.selfId < signal.from) {
        await this.offerTo(signal.from);
      }
      this.emit();
      return;
    }

    if (signal.kind === 'offer') {
      const pc = this.ensurePeer(signal.from);
      // Glare: both sides offered at once. The lower id wins, so the higher id
      // rolls its own offer back and answers instead of throwing and leaving
      // the pair with no media at all.
      if (pc.signalingState === 'have-local-offer') {
        if (this.opts.selfId < signal.from) return;
        await pc.setLocalDescription({ type: 'rollback' }).catch(() => undefined);
      }
      await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
      await this.flushCandidates(signal.from);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.send({ kind: 'answer', from: this.opts.selfId, to: signal.from, sdp: answer });
      return;
    }

    if (signal.kind === 'answer') {
      const entry = this.peers.get(signal.from);
      if (entry?.pc && entry.pc.signalingState !== 'stable') {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        await this.flushCandidates(signal.from);
      }
      return;
    }

    if (signal.kind === 'ice') {
      const entry = this.peers.get(signal.from);
      if (!entry) return;
      // Candidates routinely arrive before the offer/answer is applied. Dropping
      // them loses the only viable pair on strict NATs, so hold them until the
      // remote description exists and replay in order.
      if (!entry.pc || !entry.pc.remoteDescription) {
        entry.pendingCandidates.push(signal.candidate);
        return;
      }
      try {
        await entry.pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
      } catch {
        entry.pendingCandidates.push(signal.candidate);
      }
      return;
    }

    if (signal.kind === 'media') {
      const entry = this.peers.get(signal.from);
      if (entry) {
        entry.audio = signal.audio;
        entry.video = signal.video;
        this.emit();
      }
      return;
    }

    if (signal.kind === 'leave') {
      // Only this participant's connection is torn down.
      this.closePeer(signal.from);
      return;
    }

    if (signal.kind === 'ended') {
      this.opts.onEnded('The host ended the call for everyone.');
    }
  }

  private ensurePeer(userId: string): RTCPeerConnection {
    const existing = this.peers.get(userId);
    if (existing?.pc) return existing.pc;

    const pc = new RTCPeerConnection({ iceServers: this.opts.iceServers });
    const entry: PeerEntry = existing ?? {
      pc,
      stream: null,
      state: 'idle',
      retries: 0,
      retryTimer: null,
      name: 'Participant',
      avatar: null,
      audio: true,
      // Assume the call's own type until the peer's hello arrives. Defaulting to
      // false hid every remote camera behind an avatar on the first frames.
      video: this.opts.callType === 'video',
      speaking: false,
      pendingCandidates: [],
    };
    entry.pc = pc;
    this.peers.set(userId, entry);

    this.syncSenders(pc);

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.send({
          kind: 'ice',
          from: this.opts.selfId,
          to: userId,
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (event) => {
      // A remote track can arrive with no stream attached (the sender called
      // addTrack without one, or the browser splits tracks across streams).
      // Dropping those events is what made video silently never appear, so the
      // track is merged into one stable per-peer stream instead.
      const incoming = event.streams[0] ?? null;
      if (!entry.stream) entry.stream = incoming ?? new MediaStream();
      if (incoming && incoming !== entry.stream) {
        incoming.getTracks().forEach((track) => {
          if (!entry.stream?.getTracks().includes(track)) entry.stream?.addTrack(track);
        });
      }
      if (!entry.stream.getTracks().includes(event.track)) {
        entry.stream.addTrack(event.track);
      }
      // A track that unmutes later (camera re-enabled) must repaint the tile.
      event.track.onunmute = () => this.emit();
      event.track.onmute = () => this.emit();
      event.track.onended = () => this.emit();
      this.attachAnalyser(userId, entry.stream);
      this.emit();
    };

    pc.onconnectionstatechange = () => {
      entry.state = pc.connectionState;
      if (pc.connectionState === 'connected') {
        entry.retries = 0;
        if (entry.retryTimer) {
          window.clearTimeout(entry.retryTimer);
          entry.retryTimer = null;
        }
        // Encodings only exist once negotiation has completed, so the bitrate
        // cap has to be applied here rather than at construction time.
        this.applySenderQuality();
      }
      if (pc.connectionState === 'failed') {
        // A failed pair with no TURN configured cannot be repaired by retrying:
        // both peers are behind a NAT that will never accept the other's
        // candidate. Say so instead of leaving a black tile on screen.
        const hasTurn = this.opts.iceServers.some((server) =>
          (Array.isArray(server.urls) ? server.urls : [server.urls]).some((url) =>
            url.startsWith('turn:') || url.startsWith('turns:'),
          ),
        );
        if (!hasTurn) {
          this.opts.onError(
            'Video could not connect: no TURN server is configured, so peers behind mobile networks cannot reach each other.',
          );
        }
      }
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
        this.scheduleReconnect(userId);
      }
      this.emit();
    };

    return pc;
  }

  /**
   * Make the local tracks match what this peer connection is sending.
   *
   * addTrack is only correct the first time: calling it again for a track that
   * is already being sent creates a second transceiver and a duplicate stream.
   * replaceTrack reuses the existing sender, which is what a camera re-enable
   * and a reconnect both need.
   */
  private syncSenders(pc: RTCPeerConnection): void {
    const stream = this.localStream;
    if (!stream) return;
    // While sharing, the video sender carries the screen, also for people who
    // join later. The camera returns when sharing stops.
    const screen = this.screenStream?.getVideoTracks()[0];
    const tracks = screen
      ? [...stream.getAudioTracks(), screen]
      : stream.getTracks();
    for (const track of tracks) {
      const sender = pc.getSenders().find((item) => item.track?.kind === track.kind);
      if (sender) {
        if (sender.track !== track) void sender.replaceTrack(track).catch(() => undefined);
      } else {
        pc.addTrack(track, stream);
      }
    }
  }

  private async flushCandidates(userId: string): Promise<void> {
    const entry = this.peers.get(userId);
    if (!entry?.pc) return;
    const queued = entry.pendingCandidates.splice(0);
    for (const candidate of queued) {
      try {
        await entry.pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // A candidate the browser rejects is not recoverable; ICE still has the
        // rest of the batch plus the re-offer path.
      }
    }
  }

  private async offerTo(userId: string): Promise<void> {
    const pc = this.ensurePeer(userId);
    if (pc.signalingState !== 'stable') return;
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    this.send({ kind: 'offer', from: this.opts.selfId, to: userId, sdp: offer });
  }

  /**
   * Reconnect a single peer. Other participants are untouched: their
   * connections keep running while this one is rebuilt.
   */
  private scheduleReconnect(userId: string): void {
    const entry = this.peers.get(userId);
    if (!entry || entry.retryTimer) return;

    if (entry.retries >= MAX_RECONNECT_ATTEMPTS) {
      this.closePeer(userId);
      this.opts.onError('A participant could not be reconnected and was removed from the call.');
      return;
    }

    entry.retries += 1;
    const delay = Math.min(1000 * 2 ** (entry.retries - 1), 16_000);

    entry.retryTimer = window.setTimeout(() => {
      entry.retryTimer = null;
      if (this.stopped) return;
      // A failed connection cannot be revived by another offer: its ICE
      // transport is gone. Rebuild it, keeping the retry counter so a peer that
      // keeps failing is eventually dropped.
      const retries = entry.retries;
      const name = entry.name;
      const avatar = entry.avatar;
      const audio = entry.audio;
      const video = entry.video;
      entry.pc?.close();
      this.peers.delete(userId);
      const fresh = this.ensurePeer(userId);
      const next = this.peers.get(userId);
      if (next) {
        next.retries = retries;
        next.name = name;
        next.avatar = avatar;
        next.audio = audio;
        next.video = video;
      }
      void fresh;
      void this.offerTo(userId).catch(() => this.scheduleReconnect(userId));
    }, delay);
  }

  private closePeer(userId: string): void {
    const entry = this.peers.get(userId);
    if (!entry) return;
    if (entry.retryTimer) window.clearTimeout(entry.retryTimer);
    entry.pc?.close();
    // Stop the remote tracks too, otherwise the tile keeps its last frame and
    // the audio sink keeps playing a participant who already left.
    entry.stream?.getTracks().forEach((track) => track.stop());
    this.analysers.delete(userId);
    this.peers.delete(userId);
    this.announced.delete(userId);
    this.emit();
  }

  /**
   * Mesh upload cost grows with the room size, so cap each outgoing video
   * stream lower as more participants join.
   */
  private applySenderQuality(): void {
    const count = this.peers.size + 1;
    const maxBitrate = count <= 2 ? 1_200_000 : count <= 4 ? 700_000 : 400_000;
    const scale = count <= 2 ? 1 : count <= 4 ? 1.5 : 2;

    this.peers.forEach((entry) => {
      if (!entry.pc) return;
      entry.pc.getSenders().forEach((sender) => {
        if (sender.track?.kind !== 'video') return;
        const params = sender.getParameters();
        // Before negotiation encodings is empty and setParameters rejects with
        // InvalidModificationError, so there is nothing to cap yet.
        if (!params.encodings || params.encodings.length === 0) return;
        params.encodings[0].maxBitrate = maxBitrate;
        params.encodings[0].scaleResolutionDownBy = scale;
        void sender.setParameters(params).catch(() => undefined);
      });
    });
  }

  private attachAnalyser(userId: string, stream: MediaStream): void {
    if (stream.getAudioTracks().length === 0) return;
    try {
      if (!this.audioCtx) {
        this.audioCtx = new AudioContext();
        // Android suspends the context when the page is hidden. Without this
        // the analysers stop producing data and the speaker indicator freezes
        // until the screen comes back on.
        this.audioCtx.addEventListener('statechange', () => {
          if (this.audioCtx?.state === 'suspended') {
            void this.audioCtx.resume().catch(() => undefined);
          }
        });
      }
      const source = this.audioCtx.createMediaStreamSource(stream);
      const analyser = this.audioCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      this.analysers.set(userId, {
        analyser,
        data: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)),
      });
    } catch {
      // Audio analysis is a nicety; media keeps flowing without it.
    }
  }

  private startSpeakingLoop(): void {
    this.speakingTimer = window.setInterval(() => {
      const levels = new Map<string, number>();

      this.analysers.forEach(({ analyser, data }, userId) => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          const value = (data[i] - 128) / 128;
          sum += value * value;
        }
        levels.set(userId, Math.sqrt(sum / data.length));
      });

      // Per-participant hysteresis, so two people talking at once both light up
      // and a single noise spike cannot steal the indicator.
      const active = this.speakerTracker.update(levels, performance.now());

      let changed = false;
      const selfSpeaking = active.has('self');
      if (this.selfSpeaking !== selfSpeaking) {
        this.selfSpeaking = selfSpeaking;
        changed = true;
      }
      this.peers.forEach((entry, userId) => {
        const speaking = active.has(userId);
        if (entry.speaking !== speaking) {
          entry.speaking = speaking;
          changed = true;
        }
      });
      if (changed) this.emit();
    }, SPEAKING_MS);
  }

  private startHeartbeat(): void {
    const beat = () => {
      void db
        .rpc('heartbeat_group_call', { p_group_call_id: this.opts.groupCallId })
        .then(() => undefined, () => undefined);
    };
    beat();
    this.heartbeatTimer = window.setInterval(beat, HEARTBEAT_MS);
  }

  toggleAudio(): boolean {
    this.audioMuted = !this.audioMuted;
    this.localStream?.getAudioTracks().forEach((track) => {
      track.enabled = !this.audioMuted;
    });
    this.send({
      kind: 'media',
      from: this.opts.selfId,
      audio: !this.audioMuted,
      video: !this.videoMuted,
    });
    this.emit();
    return this.audioMuted;
  }

  private screenStream: MediaStream | null = null;
  private screenSharing = false;

  /** At least one other person receives what this device sends. */
  get isConnected(): boolean {
    return Array.from(this.peers.values()).some((entry) => entry.pc?.connectionState === 'connected');
  }

  get isScreenSharing(): boolean {
    return this.screenSharing;
  }

  /**
   * Swap the outgoing video track for a display capture, and back again.
   *
   * replaceTrack reuses the existing sender, so sharing never renegotiates and
   * never disturbs audio. The camera track keeps running but detached, so
   * stopping the share restores it instantly.
   */
  async toggleScreenShare(): Promise<boolean> {
    if (this.screenSharing) {
      this.stopScreenShare();
      return false;
    }
    if (typeof navigator.mediaDevices?.getDisplayMedia !== 'function') return false;


    let display: MediaStream;
    try {
      display = await navigator.mediaDevices.getDisplayMedia(SCREEN_SHARE_CONSTRAINTS);
    } catch {
      return false;
    }
    const track = display.getVideoTracks()[0];
    // The call can end while the system is still asking what to share.
    if (!track || this.stopped) {
      display.getTracks().forEach((item) => item.stop());
      return false;
    }

    this.screenStream = display;
    this.screenSharing = true;
    // The browser's own "Stop sharing" bar ends the track without telling us.
    track.onended = () => this.stopScreenShare();

    this.peers.forEach((entry, userId) => {
      if (!entry.pc) return;
      const sender = entry.pc.getSenders().find((item) => item.track?.kind === 'video');
      if (sender) {
        void sender.replaceTrack(track).catch(() => undefined);
        return;
      }
      // Audio-only group call: there is no video sender to reuse, so add the
      // track and renegotiate this peer only. Other peers are untouched.
      try {
        entry.pc.addTrack(track, display);
      } catch {
        return;
      }
      void this.offerTo(userId).catch(() => undefined);
    });
    this.emit();
    return true;
  }

  private stopScreenShare(): void {
    if (!this.screenSharing) return;
    this.screenStream?.getTracks().forEach((track) => track.stop());
    this.screenStream = null;
    this.screenSharing = false;
    const camera = this.localStream?.getVideoTracks()[0] ?? null;
    this.peers.forEach((entry, userId) => {
      if (!entry.pc) return;
      const sender = entry.pc.getSenders().find((item) => item.track?.kind === 'video');
      if (!sender) return;
      if (camera) {
        void sender.replaceTrack(camera).catch(() => undefined);
        return;
      }
      // No camera to restore: drop the sender and renegotiate so the peer
      // stops expecting a video track from us.
      try {
        entry.pc.removeTrack(sender);
      } catch {
        return;
      }
      void this.offerTo(userId).catch(() => undefined);
    });
    this.emit();
  }

  async toggleVideo(): Promise<boolean> {
    this.videoMuted = !this.videoMuted;
    const stream = this.localStream;
    if (!stream) return this.videoMuted;

    if (this.videoMuted) {
      stream.getVideoTracks().forEach((track) => {
        track.enabled = false;
      });
    } else if (stream.getVideoTracks().length === 0) {
      const fresh = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      });
      const track = fresh.getVideoTracks()[0];
      if (track) {
        stream.addTrack(track);
        // replaceTrack reuses the existing video sender, so no renegotiation and
        // no duplicate track. Only a peer that never had a video sender needs a
        // fresh offer.
        const needsOffer: string[] = [];
        this.peers.forEach((entry, userId) => {
          if (!entry.pc || this.screenSharing) return;
          const sender = entry.pc.getSenders().find((item) => item.track?.kind === 'video');
          if (sender) void sender.replaceTrack(track).catch(() => undefined);
          else needsOffer.push(userId);
        });
        this.applySenderQuality();
        await Promise.all(
          needsOffer.map((userId) => this.offerTo(userId).catch(() => undefined)),
        );
      }
    } else {
      stream.getVideoTracks().forEach((track) => {
        track.enabled = true;
      });
    }

    this.send({
      kind: 'media',
      from: this.opts.selfId,
      audio: !this.audioMuted,
      video: !this.videoMuted,
    });
    this.emit();
    return this.videoMuted;
  }

  /** Leave the call. Only this participant's session is closed. */
  async leave(): Promise<void> {
    this.stopScreenShare();
    if (this.stopped) return;
    this.stopped = true;
    this.send({ kind: 'leave', from: this.opts.selfId });
    await new Promise((resolve) => window.setTimeout(resolve, 200));
    await this.teardown();
  }

  /** End the call for everyone. Server-side permission is re-checked. */
  async endForAll(): Promise<void> {
    this.stopScreenShare();
    if (this.stopped) return;
    this.stopped = true;
    this.send({ kind: 'ended', from: this.opts.selfId });
    await new Promise((resolve) => window.setTimeout(resolve, 200));
    await this.teardown();
  }

  private async teardown(): Promise<void> {
    if (this.heartbeatTimer) window.clearInterval(this.heartbeatTimer);
    if (this.speakingTimer) window.clearInterval(this.speakingTimer);
    this.heartbeatTimer = null;
    this.speakingTimer = null;
    this.speakerTracker.reset();

    this.peers.forEach((entry) => {
      if (entry.retryTimer) window.clearTimeout(entry.retryTimer);
      entry.pc?.close();
    });
    this.peers.clear();
    this.analysers.clear();

    this.localStream?.getTracks().forEach((track) => track.stop());
    this.localStream = null;

    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => undefined);
      this.audioCtx = null;
    }

    if (this.channel) {
      await supabase.removeChannel(this.channel);
      this.channel = null;
    }
  }

  private emit(): void {
    const list: GroupParticipant[] = [
      {
        participantId: 'self',
        userId: this.opts.selfId,
        displayName: this.opts.selfName,
        avatarUrl: this.opts.selfAvatar,
        status: 'connected',
        audioEnabled: !this.audioMuted,
        videoEnabled: !this.videoMuted,
        stream: this.localStream,
        speaking: this.selfSpeaking,
        isSelf: true,
        connectionState: 'connected',
      },
    ];

    this.peers.forEach((entry, userId) => {
      list.push({
        participantId: userId,
        userId,
        displayName: entry.name,
        avatarUrl: entry.avatar,
        status:
          entry.state === 'connected'
            ? 'connected'
            : entry.state === 'idle'
              ? 'joining'
              : 'reconnecting',
        audioEnabled: entry.audio,
        videoEnabled: entry.video,
        stream: entry.stream,
        speaking: entry.speaking,
        isSelf: false,
        connectionState: entry.state,
      });
    });

    this.opts.onParticipants(list);
  }
}
