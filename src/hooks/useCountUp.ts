import { useEffect, useRef, useState } from 'react';

export function useCountUp(target: number, durationMs = 650): number {
  const [display, setDisplay] = useState(target);
  const previousRef = useRef(target);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || durationMs <= 0) {
      previousRef.current = target;
      setDisplay(target);
      return;
    }

    const startValue = previousRef.current;
    const delta = target - startValue;
    if (delta === 0) {
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(startValue + delta * eased);
      setDisplay(current);

      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        previousRef.current = target;
        setDisplay(target);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      previousRef.current = target;
    };
  }, [target, durationMs]);

  return display;
}
