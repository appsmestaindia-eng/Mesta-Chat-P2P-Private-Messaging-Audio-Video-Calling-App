/**
 * Keeps the app shell sized to the area the user can actually see.
 *
 * `100dvh` is not trustworthy inside an Android WebView: depending on whether
 * the wrapper is edge-to-edge it either includes the system navigation bar or
 * lags behind a keyboard resize. The visual viewport is the only measurement
 * that reflects what is on screen, so the shell height is published as a CSS
 * variable and the layout reads it.
 *
 * Insets follow the same rule. A plain WebView reports `env(safe-area-inset-*)`
 * as 0, so an edge-to-edge wrapper has to publish real values through the
 * bridge. Those replace the env() values instead of adding to them — that is
 * what prevents the double bottom padding.
 */

import { getPlatform } from '@/lib/platform';

export interface NativeInsets {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
}

interface ViewportBridge {
  /** An object, or the same thing as JSON: Java methods can only return strings. */
  getInsets?: () => NativeInsets | string | null | undefined;
}

function bridge(): ViewportBridge | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { MestaNative?: ViewportBridge }).MestaNative ?? null;
}

function setPx(root: HTMLElement, name: string, value: number | undefined): void {
  if (typeof value !== 'number' || !Number.isFinite(value)) return;
  root.style.setProperty(name, `${Math.max(0, Math.round(value))}px`);
}

/** Reads the wrapper's insets, if it publishes any. */
export function applyNativeInsets(root: HTMLElement = document.documentElement): boolean {
  const raw = bridge()?.getInsets?.();
  if (!raw) return false;
  let insets: NativeInsets;
  try {
    insets = typeof raw === 'string' ? (JSON.parse(raw) as NativeInsets) : raw;
  } catch {
    return false;
  }
  setPx(root, '--native-inset-top', insets.top);
  setPx(root, '--native-inset-bottom', insets.bottom);
  setPx(root, '--native-inset-left', insets.left);
  setPx(root, '--native-inset-right', insets.right);
  return true;
}

/** The height the shell should occupy, in CSS pixels. */
export function measureViewportHeight(): number {
  if (typeof window === 'undefined') return 0;
  const visual = window.visualViewport;
  const height = visual?.height ?? window.innerHeight;
  return Math.round(height);
}

/**
 * Starts tracking the viewport. Returns a teardown for tests and hot reload.
 */
export function installViewportSync(): () => void {
  if (typeof window === 'undefined') return () => undefined;

  const root = document.documentElement;
  let platform = getPlatform();
  root.dataset.platform = platform;

  let frame = 0;

  const apply = () => {
    frame = 0;

    // A wrapper may inject its bridge after the first paint, so the platform is
    // re-read on every pass instead of being frozen at startup.
    const next = getPlatform();
    if (next !== platform) {
      platform = next;
      root.dataset.platform = platform;
    }

    applyNativeInsets(root);

    // A browser tab keeps `100dvh`: the URL bar collapsing should not resize
    // the shell.
    if (platform === 'browser') {
      root.style.removeProperty('--app-height');
      return;
    }

    // Only shrink for a keyboard. A small delta between the visual and layout
    // viewports is a measurement artifact — status-bar rounding, or a visual
    // viewport that lags the WebView — and applying it leaves a blank strip at
    // the bottom of the screen. `100dvh` already equals the full WebView area,
    // so anything under the threshold is discarded.
    const height = measureViewportHeight();
    const layoutHeight = window.innerHeight;
    const keyboardOpen = layoutHeight - height > 100;

    if (keyboardOpen && height > 0) {
      root.style.setProperty('--app-height', `${height}px`);
    } else {
      root.style.removeProperty('--app-height');
    }
  };

  const schedule = () => {
    if (frame) return;
    frame = window.requestAnimationFrame(apply);
  };

  apply();

  const visual = window.visualViewport;
  window.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', schedule);
  window.addEventListener('pageshow', schedule);
  window.addEventListener('focus', schedule);
  window.addEventListener('mesta:native-ready', schedule);
  window.addEventListener('mesta:native-ready-insets', schedule);
  document.addEventListener('visibilitychange', schedule);
  visual?.addEventListener('resize', schedule);
  visual?.addEventListener('scroll', schedule);

  return () => {
    if (frame) window.cancelAnimationFrame(frame);
    window.removeEventListener('resize', schedule);
    window.removeEventListener('orientationchange', schedule);
    window.removeEventListener('pageshow', schedule);
    window.removeEventListener('focus', schedule);
    window.removeEventListener('mesta:native-ready', schedule);
    window.removeEventListener('mesta:native-ready-insets', schedule);
    document.removeEventListener('visibilitychange', schedule);
    visual?.removeEventListener('resize', schedule);
    visual?.removeEventListener('scroll', schedule);
  };
}
