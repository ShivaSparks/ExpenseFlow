import { useEffect, useRef, type ReactNode } from 'react';
import { useAnimate } from 'motion/react';

interface WaveStageProps {
  children: ReactNode;
  pulse: number;
  leanDir: 1 | -1;
  strength: number;
  reducedMotion: boolean;
  className?: string;
}

/**
 * Wraps a dashboard element so that when the invisible month wave reaches it,
 * it receives a slight directional push away from the wheel pill, a tiny
 * scale-up, and a springy settle back to rest. Draws no lines, rings, or glows.
 */
export function WaveStage({
  children,
  pulse,
  leanDir,
  strength,
  reducedMotion,
  className = '',
}: WaveStageProps) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const lastPulseRef = useRef(pulse);
  const animTokenRef = useRef(0);

  useEffect(() => {
    if (pulse === lastPulseRef.current || pulse <= 0) return;
    lastPulseRef.current = pulse;

    const el = scope.current;
    if (!el) return;

    const token = ++animTokenRef.current;

    if (reducedMotion) {
      void animate(el, { opacity: [0.55, 1] }, { duration: 0.14, ease: 'easeOut' });
      return;
    }

    const pushY = 4 + strength * 6; // 5.5px calm -> 10px fast flick downward away from pill
    const pushX = leanDir * (2 + strength * 4); // leans slightly right (+1) or left (-1)
    const peakScale = 1.012 + strength * 0.018; // subtle swell: 1.016 .. 1.030
    const tiltDeg = leanDir * (0.35 + strength * 0.45);
    const kickDuration = Math.max(0.055, 0.08 - strength * 0.02);

    void (async () => {
      try {
        await animate(
          el,
          { x: pushX, y: pushY, scale: peakScale, rotate: tiltDeg },
          { duration: kickDuration, ease: 'easeOut' }
        );
        if (animTokenRef.current !== token) return;
        await animate(
          el,
          { x: 0, y: 0, scale: 1, rotate: 0 },
          {
            type: 'spring',
            stiffness: 430 + strength * 110,
            damping: 21,
            mass: 0.72,
          }
        );
      } catch {
        // Element unmounted mid-animation; ignore cleanly
      }
    })();
  }, [pulse, leanDir, strength, reducedMotion, animate, scope]);

  return (
    <div ref={scope} className={`will-change-transform ${className}`}>
      {children}
    </div>
  );
}
