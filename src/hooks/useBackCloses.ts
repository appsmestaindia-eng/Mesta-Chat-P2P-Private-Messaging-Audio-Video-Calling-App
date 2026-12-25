import { useEffect, useRef } from 'react';

/** Lets Android's back button close a full-screen layer instead of the page under it. */
export function useBackCloses(active: boolean, close: () => void): void {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!active) return;
    const onBack = (event: Event) => {
      // One press closes one layer.
      if (event.defaultPrevented) return;
      event.preventDefault();
      closeRef.current();
    };
    window.addEventListener('mesta:back', onBack);
    return () => window.removeEventListener('mesta:back', onBack);
  }, [active]);
}
