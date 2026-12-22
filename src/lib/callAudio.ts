/**
 * Remote call audio lives outside the React tree on purpose.
 *
 * The call screen unmounts whenever the user navigates away or minimizes the app.
 * An <audio> element rendered by that screen dies with it, which is why the remote
 * voice went silent. These elements are created once, appended to <body>, and only
 * ever removed when the call itself ends.
 */

type Sink = {
  el: HTMLAudioElement;
  stream: MediaStream | null;
};

const sinks = new Map<string, Sink>();
let speakerOn = false;
let currentSinkId = '';

function createElement(): HTMLAudioElement {
  const el = document.createElement('audio');
  el.autoplay = true;
  el.setAttribute('playsinline', 'true');
  el.setAttribute('webkit-playsinline', 'true');
  // Kept in the layout but invisible: display:none can suspend playback in some
  // browsers, so the element stays rendered at zero size instead.
  el.style.position = 'fixed';
  el.style.width = '0';
  el.style.height = '0';
  el.style.opacity = '0';
  el.style.pointerEvents = 'none';
  el.style.bottom = '0';
  el.style.left = '0';
  document.body.appendChild(el);
  return el;
}

function ensure(peerId: string): Sink {
  const existing = sinks.get(peerId);
  if (existing) return existing;
  const sink: Sink = { el: createElement(), stream: null };
  sinks.set(peerId, sink);
  return sink;
}

export function attachRemoteStream(peerId: string, stream: MediaStream | null): void {
  if (!stream) {
    detachRemoteStream(peerId);
    return;
  }
  const sink = ensure(peerId);
  if (sink.stream === stream && sink.el.srcObject === stream) {
    void sink.el.play().catch(() => undefined);
    return;
  }
  sink.stream = stream;
  sink.el.srcObject = stream;
  sink.el.muted = false;
  sink.el.volume = 1;
  void sink.el.play().catch(() => undefined);
  if (currentSinkId) void applySinkId(sink.el, currentSinkId);
}

export function detachRemoteStream(peerId: string): void {
  const sink = sinks.get(peerId);
  if (!sink) return;
  sink.el.pause();
  sink.el.srcObject = null;
  sink.el.remove();
  sinks.delete(peerId);
}

export function detachAll(): void {
  for (const id of [...sinks.keys()]) detachRemoteStream(id);
  resetRoute();
}

/** Re-attempt playback after backgrounding or an autoplay block. */
export function resumeRemoteAudio(): void {
  for (const sink of sinks.values()) {
    if (!sink.stream) continue;
    if (sink.el.paused) void sink.el.play().catch(() => undefined);
  }
}

/** Mutes one peer's sink without tearing it down. */
export function setRemoteMuted(peerId: string, muted: boolean): void {
  const sink = sinks.get(peerId);
  if (!sink) return;
  sink.el.muted = muted;
}

export function hasRemoteAudio(): boolean {
  return [...sinks.values()].some((s) => Boolean(s.stream));
}

async function applySinkId(el: HTMLAudioElement, sinkId: string): Promise<boolean> {
  const target = el as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> };
  if (typeof target.setSinkId !== 'function') return false;
  try {
    await target.setSinkId(sinkId);
    return true;
  } catch {
    return false;
  }
}

export interface OutputDevice {
  deviceId: string;
  label: string;
}

export function supportsOutputSelection(): boolean {
  return typeof (HTMLMediaElement.prototype as { setSinkId?: unknown }).setSinkId === 'function';
}

export async function listOutputDevices(): Promise<OutputDevice[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === 'audiooutput')
      .map((d) => ({ deviceId: d.deviceId, label: d.label }));
  } catch {
    return [];
  }
}

/**
 * Route remote audio to the loudspeaker (on) or the earpiece (off).
 *
 * Returns whether the route actually changed. A platform that exposes only a
 * single "default" sink — notably Android Chrome — does not let a web page pick
 * between earpiece and loudspeaker, so this returns false and the caller must
 * not claim the switch happened.
 */
export async function setSpeaker(on: boolean): Promise<boolean> {
  if (!supportsOutputSelection()) return false;

  const devices = await listOutputDevices();
  // One sink means earpiece and loudspeaker are not separate routes here.
  if (devices.length < 2) return false;

  // Only switch to a device we can positively identify. Falling back to
  // "default" would be a guess about which physical output that is.
  const pick = on
    ? devices.find((d) => /speaker|loud/i.test(d.label))
    : devices.find((d) => /earpiece|receiver|handset/i.test(d.label));

  if (!pick) return false;
  if (pick.deviceId === currentSinkId) {
    speakerOn = on;
    return true;
  }

  let changed = false;
  for (const sink of sinks.values()) {
    if (await applySinkId(sink.el, pick.deviceId)) changed = true;
  }
  if (changed) {
    currentSinkId = pick.deviceId;
    speakerOn = on;
  }
  return changed;
}

export function isSpeakerOn(): boolean {
  return speakerOn;
}

/** True when the platform exposes more than one real output route. */
export async function canRouteOutput(): Promise<boolean> {
  if (!supportsOutputSelection()) return false;
  const devices = await listOutputDevices();
  return devices.length > 1;
}

/** Clear routing state so a new call never inherits the previous call's route. */
export function resetRoute(): void {
  speakerOn = false;
  currentSinkId = '';
}

/**
 * Apply the default route for a call type.
 *
 * Audio calls should start on the earpiece; video calls on the loudspeaker.
 * Where the platform does not expose selectable sinks this is a no-op and the
 * browser's own default applies — which for video calls is already the
 * loudspeaker, and for audio calls is decided by the OS, not by this page.
 */
export async function initRouteForCall(isVideo: boolean): Promise<boolean> {
  resetRoute();
  return setSpeaker(isVideo);
}
