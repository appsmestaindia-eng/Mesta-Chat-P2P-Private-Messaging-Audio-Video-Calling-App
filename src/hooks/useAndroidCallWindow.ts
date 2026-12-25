import { useEffect, useState } from 'react';

/**
 * True while the Android app shows a running call in its small window, so the
 * call view can fill it.
 */
export function useAndroidCallWindow(active: boolean): boolean {
  const [inWindow, setInWindow] = useState(false);

  useEffect(() => {
    if (!active) return;
    const enter = () => setInWindow(true);
    const exit = () => setInWindow(false);
    window.addEventListener('mesta:pip', enter);
    window.addEventListener('mesta:pip-exit', exit);
    return () => {
      setInWindow(false);
      window.removeEventListener('mesta:pip', enter);
      window.removeEventListener('mesta:pip-exit', exit);
    };
  }, [active]);

  return inWindow;
}
