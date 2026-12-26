/**
 * Original MestaChat tones, synthesised with the Web Audio API.
 * No sampled or third-party audio is used, so nothing is copied from
 * another messenger and no asset download is required.
 */

type SoundKey =
  | 'incomingCall'
  | 'ringback'
  | 'outgoingMessage'
  | 'incomingMessage'
  | 'recordStart'
  | 'recordStop'
  | 'recordCancel';

interface SoundPrefs {
  enabled: boolean;
  muted: boolean;
  volume: number;
}

const PREFS_KEY = 'mesta:sounds';

let ctx: AudioContext | null = null;
let loopTimer: number | null = null;
let activeNodes: AudioScheduledSourceNode[] = [];
let activeMaster: GainNode | null = null;
let currentLoop: 'incoming' | 'ringback' | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function readSoundPrefs(): SoundPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SoundPrefs>;
      return {
        enabled: parsed.enabled !== false,
        muted: parsed.muted === true,
        volume: typeof parsed.volume === 'number' ? parsed.volume : 0.7,
      };
    }
  } catch {
    /* fall through to defaults */
  }
  return { enabled: true, muted: false, volume: 0.7 };
}

export function writeSoundPrefs(next: Partial<SoundPrefs>): SoundPrefs {
  const merged = { ...readSoundPrefs(), ...next };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(merged));
  } catch {
    /* ignore */
  }
  return merged;
}

function gainFor(): number {
  const prefs = readSoundPrefs();
  if (!prefs.enabled || prefs.muted) return 0;
  return Math.max(0, Math.min(1, prefs.volume));
}

function tone(
  context: AudioContext,
  destination: AudioNode,
  frequency: number,
  start: number,
  duration: number,
  peak: number,
  type: OscillatorType = 'sine',
): void {
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(peak, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
  activeNodes.push(osc);
}

/** Incoming call: a warm two-note chime that repeats until stopped. */
export function playIncomingCall(): void {
  if (currentLoop === 'incoming') return;
  const context = audio();
  const level = gainFor();
  if (!context || level === 0) return;
  stopSounds();
  currentLoop = 'incoming';

  const master = context.createGain();
  master.gain.value = level * 0.62;
  master.connect(context.destination);
  activeMaster = master;

  const cycle = () => {
    const now = context.currentTime;
    tone(context, master, 880, now, 0.5, 0.5);
    tone(context, master, 1174.66, now + 0.22, 0.6, 0.42);
    tone(context, master, 880, now + 0.9, 0.5, 0.5);
    tone(context, master, 1174.66, now + 1.12, 0.7, 0.42);
  };

  cycle();
  loopTimer = window.setInterval(cycle, 2600);
}

const RINGBACK_SECONDS = 3;

/**
 * The network's own "tring tring": 400 Hz trembling at 25 Hz, two bursts of
 * 0.4 s with 0.2 s between them, then two seconds of quiet.
 */
export function ringbackSample(t: number): number {
  const at = t % RINGBACK_SECONDS;
  const inBurst = at < 0.4 ? at : at >= 0.6 && at < 1 ? at - 0.6 : -1;
  if (inBurst < 0) return 0;
  // Soft edges keep the bursts from clicking.
  const edge = Math.min(1, inBurst / 0.01, (0.4 - inBurst) / 0.01);
  const tremble = 0.6 + 0.4 * Math.sin(2 * Math.PI * 25 * t);
  return Math.sin(2 * Math.PI * 400 * t) * tremble * Math.max(0, edge);
}

/** Ringback: what the caller hears while the other phone rings. */
export function playRingback(): void {
  if (currentLoop === 'ringback') return;
  const context = audio();
  const level = gainFor();
  if (!context || level === 0) return;
  stopSounds();
  currentLoop = 'ringback';

  const master = context.createGain();
  master.gain.value = level * 0.6;
  master.connect(context.destination);
  activeMaster = master;

  // One looping buffer, so a throttled timer cannot make it stutter.
  const buffer = context.createBuffer(1, context.sampleRate * RINGBACK_SECONDS, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = ringbackSample(i / context.sampleRate);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(master);
  source.start();
  activeNodes.push(source);
}

/** Outgoing message: a short rising confirmation blip. */
export function playOutgoingMessage(): void {
  const context = audio();
  const level = gainFor();
  if (!context || level === 0) return;
  const master = context.createGain();
  master.gain.value = level * 0.22;
  master.connect(context.destination);
  const now = context.currentTime;
  tone(context, master, 1046.5, now, 0.09, 0.5);
  tone(context, master, 1568, now + 0.06, 0.12, 0.4);
}

/** Incoming message: a soft descending two-note bell. */
export function playIncomingMessage(): void {
  const context = audio();
  const level = gainFor();
  if (!context || level === 0) return;
  const master = context.createGain();
  master.gain.value = level * 0.26;
  master.connect(context.destination);
  const now = context.currentTime;
  tone(context, master, 1318.5, now, 0.22, 0.45);
  tone(context, master, 987.77, now + 0.14, 0.34, 0.38);
}

/** Voice recording started: a short rising blip. */
export function playRecordStart(): void {
  const context = audio();
  const level = gainFor();
  if (!context || level === 0) return;
  const master = context.createGain();
  master.gain.value = level * 0.2;
  master.connect(context.destination);
  const now = context.currentTime;
  tone(context, master, 659.25, now, 0.07, 0.4);
  tone(context, master, 987.77, now + 0.05, 0.1, 0.34);
}

/** Voice recording stopped and held for preview: a short falling blip. */
export function playRecordStop(): void {
  const context = audio();
  const level = gainFor();
  if (!context || level === 0) return;
  const master = context.createGain();
  master.gain.value = level * 0.2;
  master.connect(context.destination);
  const now = context.currentTime;
  tone(context, master, 987.77, now, 0.07, 0.4);
  tone(context, master, 659.25, now + 0.05, 0.12, 0.34);
}

/** Voice recording discarded: a muted low double thud. */
export function playRecordCancel(): void {
  const context = audio();
  const level = gainFor();
  if (!context || level === 0) return;
  const master = context.createGain();
  master.gain.value = level * 0.18;
  master.connect(context.destination);
  const now = context.currentTime;
  tone(context, master, 329.63, now, 0.09, 0.4);
  tone(context, master, 246.94, now + 0.07, 0.13, 0.32);
}

export function stopSounds(): void {
  currentLoop = null;
  if (loopTimer !== null) {
    window.clearInterval(loopTimer);
    loopTimer = null;
  }
  if (activeMaster) {
    try {
      activeMaster.disconnect();
    } catch {
      /* already disconnected */
    }
    activeMaster = null;
  }
  for (const node of activeNodes) {
    try {
      node.stop();
    } catch {
      /* already stopped */
    }
  }
  activeNodes = [];
}

export type CallEvent = 'accepted' | 'rejected' | 'ended' | 'joined' | 'left';

const CALL_EVENTS: Record<CallEvent, Array<[number, number]>> = {
  accepted: [
    [659.25, 0],
    [987.77, 0.11],
  ],
  rejected: [
    [440, 0],
    [329.63, 0.13],
  ],
  ended: [
    [523.25, 0],
    [392, 0.13],
  ],
  joined: [
    [783.99, 0],
    [1046.5, 0.09],
  ],
  left: [
    [523.25, 0],
    [392, 0.11],
  ],
};

/** Short two-note cue for a call lifecycle event. */
export function playCallEvent(kind: CallEvent): void {
  const context = audio();
  const level = gainFor();
  if (!context || level === 0) return;
  const master = context.createGain();
  master.gain.value = level * 0.24;
  master.connect(context.destination);
  const now = context.currentTime;
  for (const [freq, offset] of CALL_EVENTS[kind]) {
    tone(context, master, freq, now + offset, 0.12, 0.45);
  }
  window.setTimeout(() => {
    try {
      master.disconnect();
    } catch {
      /* already disconnected */
    }
  }, 600);
}

export function playSound(key: SoundKey): void {
  if (key === 'incomingCall') playIncomingCall();
  else if (key === 'ringback') playRingback();
  else if (key === 'outgoingMessage') playOutgoingMessage();
  else if (key === 'recordStart') playRecordStart();
  else if (key === 'recordStop') playRecordStop();
  else if (key === 'recordCancel') playRecordCancel();
  else playIncomingMessage();
}
