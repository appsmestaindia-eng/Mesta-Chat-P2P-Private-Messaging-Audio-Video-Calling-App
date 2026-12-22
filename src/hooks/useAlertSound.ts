import { useEffect, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { fetchNotificationPreferences } from '@/services/privacy';
import { playAlertSound, unlockAudio, vibrateAlert } from '@/lib/alertSounds';

interface AlertPrefs {
  sound: string;
  call: string;
  volume: number;
  enabled: boolean;
  vibration: boolean;
}

const DEFAULTS: AlertPrefs = {
  sound: 'chime',
  call: 'ring',
  volume: 70,
  enabled: true,
  vibration: true,
};

/** Fired by the settings screen after a tone or volume change. */
export const ALERT_PREFS_EVENT = 'mesta:alert-prefs-changed';

/**
 * Plays the user's chosen alert tone when a push reaches an open tab.
 *
 * The service worker cannot play audio, so it forwards each push to the page
 * and the tone is synthesised here. When the app is closed the operating
 * system plays its own notification sound — that one cannot be replaced.
 */
export function useAlertSound(): void {
  const { user } = useAuth();
  const prefs = useRef<AlertPrefs>(DEFAULTS);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    const load = async () => {
      const row = await fetchNotificationPreferences(user.id);
      if (cancelled || !row) return;
      prefs.current = {
        sound: row.alert_sound ?? DEFAULTS.sound,
        call: row.call_sound ?? DEFAULTS.call,
        volume: row.alert_volume ?? DEFAULTS.volume,
        enabled: row.sound_enabled,
        vibration: row.vibration_enabled,
      };
    };

    void load();
    const reload = () => void load();
    window.addEventListener(ALERT_PREFS_EVENT, reload);
    document.addEventListener('visibilitychange', reload);
    return () => {
      cancelled = true;
      window.removeEventListener(ALERT_PREFS_EVENT, reload);
      document.removeEventListener('visibilitychange', reload);
    };
  }, [user]);

  // Browsers keep an AudioContext suspended until the page has been interacted
  // with, so the first tap or keypress unlocks it for later alerts.
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as
        | { type?: string; category?: string; silent?: boolean; soundId?: string | null }
        | null;
      if (!data || data.type !== 'mesta:push') return;
      if (data.silent) return;
      const current = prefs.current;
      if (!current.enabled) return;
      // The backend now names the exact category, so a video call rings with
      // the call tone while a Movement like uses the message tone.
      const isCall = data.category === 'audio_calls' || data.category === 'video_calls';
      const tone = isCall ? current.call : (data.soundId ?? current.sound);
      playAlertSound(tone, current.volume);
      if (current.vibration) vibrateAlert(isCall ? 'call' : 'message');
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, []);
}
