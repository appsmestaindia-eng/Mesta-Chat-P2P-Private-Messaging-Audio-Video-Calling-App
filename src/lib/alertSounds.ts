/**
 * Alert tones for web push notifications.
 *
 * Every tone is synthesised with the Web Audio API rather than shipped as an
 * audio file: nothing to download, nothing to cache, and the volume can be
 * applied precisely at the source. A browser will not start an AudioContext
 * before the user interacts with the page, so `unlockAudio` is called from the
 * first pointer or key event.
 */

export type AlertSoundId = 'chime' | 'ping' | 'bell' | 'drop' | 'pulse' | 'marimba' | 'none';
export type CallSoundId = 'ring' | 'chime' | 'bell' | 'pulse' | 'none';

interface Tone {
  freq: number;
  /** Optional glide target, used by the falling "drop" tone. */
  endFreq?: number;
  start: number;
  duration: number;
  type: OscillatorType;
  gain: number;
}

const TONES: Record<string, Tone[]> = {
  chime: [
    { freq: 880, start: 0, duration: 0.55, type: 'sine', gain: 0.5 },
    { freq: 1318.5, start: 0.11, duration: 0.65, type: 'sine', gain: 0.34 },
  ],
  ping: [{ freq: 1568, start: 0, duration: 0.28, type: 'sine', gain: 0.6 }],
  bell: [
    { freq: 1046.5, start: 0, duration: 1.2, type: 'triangle', gain: 0.38 },
    { freq: 2093, start: 0, duration: 0.85, type: 'sine', gain: 0.14 },
  ],
  drop: [{ freq: 1200, endFreq: 420, start: 0, duration: 0.32, type: 'sine', gain: 0.55 }],
  pulse: [
    { freq: 740, start: 0, duration: 0.1, type: 'triangle', gain: 0.34 },
    { freq: 740, start: 0.16, duration: 0.1, type: 'triangle', gain: 0.34 },
    { freq: 740, start: 0.32, duration: 0.12, type: 'triangle', gain: 0.34 },
  ],
  marimba: [
    { freq: 523.25, start: 0, duration: 0.34, type: 'sine', gain: 0.5 },
    { freq: 783.99, start: 0.1, duration: 0.42, type: 'sine', gain: 0.38 },
  ],
  // Two ring cycles, the way a handset sounds before it is answered.
  ring: [
    { freq: 440, start: 0, duration: 0.9, type: 'sine', gain: 0.3 },
    { freq: 480, start: 0, duration: 0.9, type: 'sine', gain: 0.3 },
    { freq: 440, start: 1.4, duration: 0.9, type: 'sine', gain: 0.3 },
    { freq: 480, start: 1.4, duration: 0.9, type: 'sine', gain: 0.3 },
  ],
};

export const ALERT_SOUND_OPTIONS: { id: AlertSoundId; label: string }[] = [
  { id: 'chime', label: 'Chime' },
  { id: 'ping', label: 'Ping' },
  { id: 'bell', label: 'Bell' },
  { id: 'drop', label: 'Drop' },
  { id: 'pulse', label: 'Pulse' },
  { id: 'marimba', label: 'Marimba' },
  { id: 'none', label: 'Silent' },
];

export const CALL_SOUND_OPTIONS: { id: CallSoundId; label: string }[] = [
  { id: 'ring', label: 'Ring' },
  { id: 'chime', label: 'Chime' },
  { id: 'bell', label: 'Bell' },
  { id: 'pulse', label: 'Pulse' },
  { id: 'none', label: 'Silent' },
];

let ctx: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  return ctx;
}

/** Resumes a suspended context. Safe to call on every interaction. */
export function unlockAudio(): void {
  const c = audioContext();
  if (c && c.state === 'suspended') void c.resume();
}

/**
 * Maps a 0–100 slider value onto gain. The exponent keeps the low end of the
 * slider usable — a linear map makes everything below 40% inaudible.
 */
function gainFor(volume: number): number {
  const clamped = Math.max(0, Math.min(100, volume));
  return Math.pow(clamped / 100, 1.6);
}

export function playAlertSound(id: string, volume = 70): void {
  if (id === 'none') return;
  const tones = TONES[id];
  if (!tones) return;

  const c = audioContext();
  if (!c) return;
  if (c.state === 'suspended') void c.resume();

  const master = c.createGain();
  master.gain.value = gainFor(volume);
  master.connect(c.destination);

  const base = c.currentTime + 0.02;

  for (const tone of tones) {
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = tone.type;
    osc.frequency.setValueAtTime(tone.freq, base + tone.start);
    if (tone.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(tone.endFreq, base + tone.start + tone.duration);
    }

    const peak = tone.gain;
    env.gain.setValueAtTime(0.0001, base + tone.start);
    env.gain.exponentialRampToValueAtTime(peak, base + tone.start + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, base + tone.start + tone.duration);

    osc.connect(env);
    env.connect(master);
    osc.start(base + tone.start);
    osc.stop(base + tone.start + tone.duration + 0.05);
  }

  // Release the master node once the longest tone has finished.
  const longest = Math.max(...tones.map((t) => t.start + t.duration));
  window.setTimeout(() => master.disconnect(), (longest + 0.5) * 1000);
}

/** True where the browser exposes the Vibration API (Android; not iOS). */
export function vibrationSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

/**
 * Fires the device vibration that accompanies an alert tone.
 *
 * Chrome only honours this while the page is visible and the user has already
 * interacted with it, so a hidden tab stays silent rather than buzzing in a
 * pocket for a message the user cannot see.
 */
export function vibrateAlert(kind: 'message' | 'call'): boolean {
  if (!vibrationSupported()) return false;
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return false;
  const pattern = kind === 'call' ? [400, 200, 400, 200, 400] : [90, 60, 90];
  try {
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
}
