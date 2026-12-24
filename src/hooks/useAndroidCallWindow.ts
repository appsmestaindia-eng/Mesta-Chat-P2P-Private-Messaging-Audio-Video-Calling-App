import { useEffect, useState } from 'react';
import { setCallActive } from '@/lib/androidApp';

/**
 * Lets the Android app keep a running call in a small window when the user
 * leaves. True while in that window, so the call view can fill it.
 */
export function useAndroidCallWindow(active: boolean): boolean {
  const [inWindow, setInWindow] = useState(false);

  useEffect(() => {
    if (!active) return;
    setCallActive(true);
    const enter = () => setInWindow(true);
    const exit = () => setInWindow(false);
    window.addEventListener('mesta:pip', enter);
    window.addEventListener('mesta:pip-exit', exit);
    return () => {
      setCallActive(false);
      setInWindow(false);
      window.removeEventListener('mesta:pip', enter);
      window.removeEventListener('mesta:pip-exit', exit);
    };
  }, [active]);

  return inWindow;
}
