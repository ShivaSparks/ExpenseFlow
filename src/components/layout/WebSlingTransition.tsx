import { useEffect, useRef } from 'react';
import { animate } from 'motion/react';
import { SpiderWebMedallion } from '../ui/SpiderMotifs';

export interface WebSlingShot {
  id: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
  toEnd?: { x: number; y: number };
  bow?: number;
  showMedallion?: boolean;
}

interface WebSlingTransitionProps {
  sling: WebSlingShot | null;
}

function easeOutCubic(x: number): number {
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutQuart(x: number): number {
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
}

export function WebSlingTransition({ sling }: WebSlingTransitionProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const haloRef = useRef<SVGPathElement>(null);
  const midRef = useRef<SVGPathElement>(null);
  const coreRef = useRef<SVGPathElement>(null);
  const medallionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sling) return;

    const { from, to: toStart, toEnd = toStart, bow = 46 } = sling;

    const controls = animate(0, 1, {
      duration: 0.78,
      ease: 'linear',
      onUpdate: (t) => {
        // Phase 1 (0..0.14): rapid web shoot to anchor
        // Phase 2 (0.14..0.78): heavy tension tug & sweep across with damped elastic recoil
        // Phase 3 (0.78..1.0): settle and fade out
        const shootP = Math.min(1, t / 0.14);
        const dragRaw = Math.max(0, Math.min(1, (t - 0.12) / 0.66));
        const dragP = easeInOutQuart(dragRaw);
        const fadeP = t > 0.78 ? Math.max(0, 1 - (t - 0.78) / 0.22) : 1;

        const curAnchorX = toStart.x + (toEnd.x - toStart.x) * dragP;
        const curAnchorY = toStart.y + (toEnd.y - toStart.y) * dragP;

        const tipX = from.x + (curAnchorX - from.x) * easeOutCubic(shootP);
        const tipY = from.y + (curAnchorY - from.y) * easeOutCubic(shootP);

        const dx = tipX - from.x;
        const dy = tipY - from.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;

        // Weighted tension bow followed by subtle snap-back recoil as screen catches
        const tensionEnvelope =
          Math.sin(Math.PI * 1.45 * dragRaw) * Math.exp(-1.1 * dragRaw);
        const arcAmount = bow * tensionEnvelope * shootP;
        const ctrlX = (from.x + tipX) / 2 + nx * arcAmount;
        const ctrlY = (from.y + tipY) / 2 + ny * arcAmount;

        const d = `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${tipX.toFixed(1)} ${tipY.toFixed(1)}`;

        haloRef.current?.setAttribute('d', d);
        midRef.current?.setAttribute('d', d);
        coreRef.current?.setAttribute('d', d);

        if (containerRef.current) {
          containerRef.current.style.opacity = String(fadeP);
        }

        if (medallionRef.current) {
          const medIn = Math.max(0, Math.min(1, (t - 0.06) / 0.14));
          const impactPulse = 1 + 0.22 * Math.sin(Math.PI * Math.min(1, dragRaw * 2)) * (1 - dragRaw);
          const medScale = medIn === 0 ? 0.2 : (0.35 + 0.65 * easeOutCubic(medIn)) * impactPulse;
          const medRot = -40 + dragP * 115;
          medallionRef.current.style.left = `${curAnchorX.toFixed(1)}px`;
          medallionRef.current.style.top = `${curAnchorY.toFixed(1)}px`;
          medallionRef.current.style.opacity = String(medIn * fadeP);
          medallionRef.current.style.transform = `translate(-50%, -50%) scale(${medScale.toFixed(3)}) rotate(${medRot.toFixed(1)}deg)`;
        }
      },
    });

    return () => {
      controls.stop();
    };
  }, [sling]);

  if (!sling) return null;

  return (
    <div
      ref={containerRef}
      key={sling.id}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-50 overflow-hidden"
    >
      <svg className="fixed inset-0 w-full h-full overflow-visible">
        <path
          ref={haloRef}
          d=""
          fill="none"
          stroke="rgba(255, 255, 255, 0.26)"
          strokeWidth={6}
          strokeLinecap="round"
        />
        <path
          ref={midRef}
          d=""
          fill="none"
          stroke="rgba(241, 245, 249, 0.62)"
          strokeWidth={3.1}
          strokeLinecap="round"
        />
        <path
          ref={coreRef}
          d=""
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={1.85}
          strokeLinecap="round"
        />
      </svg>

      {sling.showMedallion !== false && (
        <div
          ref={medallionRef}
          style={{
            left: sling.to.x,
            top: sling.to.y,
            opacity: 0,
          }}
          className="fixed w-12 h-12 text-white/95 drop-shadow-[0_0_12px_rgba(255,255,255,0.55)]"
        >
          <SpiderWebMedallion className="w-full h-full" />
        </div>
      )}
    </div>
  );
}
