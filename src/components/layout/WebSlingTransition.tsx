import { AnimatePresence, motion } from 'motion/react';

export interface WebSlingShot {
  id: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

interface WebSlingTransitionProps {
  sling: WebSlingShot | null;
}

const ORGANIC_SPOKES: { deg: number; len: number; fork: number }[] = [
  { deg: -90, len: 38, fork: 6 },
  { deg: -54, len: 34, fork: 5 },
  { deg: -16, len: 40, fork: 7 },
  { deg: 22, len: 33, fork: 5 },
  { deg: 58, len: 39, fork: 6 },
  { deg: 94, len: 35, fork: 5 },
  { deg: 132, len: 38, fork: 6 },
  { deg: 168, len: 32, fork: 4 },
  { deg: 204, len: 40, fork: 7 },
  { deg: 240, len: 34, fork: 5 },
];

const RING_RADII = [9, 16.5, 24, 31.5];

function buildBraidedStrands(
  from: { x: number; y: number },
  to: { x: number; y: number }
): { strandA: string; strandB: string; core: string } {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  const steps = Math.max(40, Math.min(96, Math.round(len / 9)));
  const cycles = Math.max(8, Math.round(len / 44));

  const ptsA: string[] = [];
  const ptsB: string[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const envelope = Math.sin(Math.PI * Math.min(1, t * 4)) * Math.sin(Math.PI * Math.min(1, (1 - t) * 4));
    const amp = 2.35 * (0.35 + 0.65 * envelope);
    const wave = Math.sin(t * cycles * Math.PI * 2) * amp;

    const bx = from.x + dx * t;
    const by = from.y + dy * t;

    const ax = (bx + nx * wave).toFixed(1);
    const ay = (by + ny * wave).toFixed(1);
    const cx = (bx - nx * wave).toFixed(1);
    const cy = (by - ny * wave).toFixed(1);

    ptsA.push(`${i === 0 ? 'M' : 'L'} ${ax} ${ay}`);
    ptsB.push(`${i === 0 ? 'M' : 'L'} ${cx} ${cy}`);
  }

  return {
    strandA: ptsA.join(' '),
    strandB: ptsB.join(' '),
    core: `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} L ${to.x.toFixed(1)} ${to.y.toFixed(1)}`,
  };
}

export function WebSlingTransition({ sling }: WebSlingTransitionProps) {
  return (
    <AnimatePresence>
      {sling && (() => {
        const { strandA, strandB, core } = buildBraidedStrands(sling.from, sling.to);

        return (
          <motion.svg
            key={sling.id}
            initial={{ opacity: 1 }}
            animate={{ opacity: [1, 1, 1, 0] }}
            transition={{ duration: 1.15, times: [0, 0.25, 0.82, 1], ease: 'easeOut' }}
            aria-hidden="true"
            className="fixed inset-0 w-screen h-screen pointer-events-none z-50 overflow-visible"
          >
            {/* Subtle dark drop-shadow contour for physical 3D cable depth (no neon glow) */}
            <motion.path
              d={core}
              fill="none"
              stroke="rgba(2, 6, 23, 0.72)"
              strokeWidth={5.2}
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.17, ease: [0.18, 1, 0.32, 1] }}
            />

            {/* Inner taut silk core */}
            <motion.path
              d={core}
              fill="none"
              stroke="#94A3B8"
              strokeWidth={1.3}
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.17, ease: [0.18, 1, 0.32, 1] }}
            />

            {/* Braided twisted under-strand */}
            <motion.path
              d={strandA}
              fill="none"
              stroke="#CBD5E1"
              strokeWidth={1.65}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.17, ease: [0.18, 1, 0.32, 1] }}
            />

            {/* Braided twisted primary bright silk over-strand */}
            <motion.path
              d={strandB}
              fill="none"
              stroke="#F8FAFC"
              strokeWidth={1.75}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.17, ease: [0.18, 1, 0.32, 1] }}
            />

            {/* Literal sticky spiderweb splatted right onto the clicked button */}
            <motion.g
              transform={`translate(${sling.to.x}, ${sling.to.y})`}
              initial={{ scale: 0.2, opacity: 0 }}
              animate={{ scale: [0.2, 1.06, 1], opacity: [0, 1, 1] }}
              transition={{ delay: 0.13, duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* Dark silk backing so web reads clearly over bright crimson/navy button */}
              {ORGANIC_SPOKES.map((sp) => {
                const rad = (sp.deg * Math.PI) / 180;
                const x2 = Math.cos(rad) * sp.len;
                const y2 = Math.sin(rad) * sp.len;
                return (
                  <line
                    key={`shadow-${sp.deg}`}
                    x1={0}
                    y1={0}
                    x2={x2}
                    y2={y2}
                    stroke="rgba(2, 6, 23, 0.65)"
                    strokeWidth={2.4}
                    strokeLinecap="round"
                  />
                );
              })}

              {/* Radial silk anchor spokes + tiny sticky forked tips */}
              {ORGANIC_SPOKES.map((sp) => {
                const rad = (sp.deg * Math.PI) / 180;
                const x2 = Math.cos(rad) * sp.len;
                const y2 = Math.sin(rad) * sp.len;
                const forkA = ((sp.deg - 24) * Math.PI) / 180;
                const forkB = ((sp.deg + 24) * Math.PI) / 180;
                const bx = Math.cos(rad) * (sp.len - sp.fork);
                const by = Math.sin(rad) * (sp.len - sp.fork);

                return (
                  <g key={sp.deg}>
                    <line
                      x1={0}
                      y1={0}
                      x2={x2}
                      y2={y2}
                      stroke="#F1F5F9"
                      strokeWidth={1.3}
                      strokeLinecap="round"
                    />
                    <line
                      x1={bx}
                      y1={by}
                      x2={bx + Math.cos(forkA) * sp.fork}
                      y2={by + Math.sin(forkA) * sp.fork}
                      stroke="#CBD5E1"
                      strokeWidth={1.0}
                      strokeLinecap="round"
                    />
                    <line
                      x1={bx}
                      y1={by}
                      x2={bx + Math.cos(forkB) * sp.fork}
                      y2={by + Math.sin(forkB) * sp.fork}
                      stroke="#CBD5E1"
                      strokeWidth={1.0}
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}

              {/* 4 Irregular scalloped concentric spiderweb rings */}
              {RING_RADII.map((baseR, rIdx) => {
                const segments = ORGANIC_SPOKES.map((sp, idx, arr) => {
                  const nextSp = arr[(idx + 1) % arr.length];
                  const r1 = baseR + ((idx + rIdx) % 2 === 0 ? 1.1 : -1.1);
                  const r2 = baseR + ((idx + 1 + rIdx) % 2 === 0 ? 1.1 : -1.1);
                  const a1 = (sp.deg * Math.PI) / 180;
                  const a2 = (nextSp.deg * Math.PI) / 180;
                  const midDeg = idx === arr.length - 1 ? sp.deg + 18 : (sp.deg + nextSp.deg) / 2;
                  const aMid = (midDeg * Math.PI) / 180;

                  const x1 = Math.cos(a1) * r1;
                  const y1 = Math.sin(a1) * r1;
                  const x2 = Math.cos(a2) * r2;
                  const y2 = Math.sin(a2) * r2;
                  const cx = Math.cos(aMid) * (baseR * 0.76);
                  const cy = Math.sin(aMid) * (baseR * 0.76);

                  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
                });

                const pathStr = segments.join(' ');
                return (
                  <g key={baseR}>
                    <path
                      d={pathStr}
                      fill="none"
                      stroke="rgba(2, 6, 23, 0.55)"
                      strokeWidth={2.0}
                    />
                    <path
                      d={pathStr}
                      fill="none"
                      stroke="#E2E8F0"
                      strokeWidth={1.15}
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}

              {/* Tight woven web hub knot */}
              <circle cx={0} cy={0} r={3.4} fill="#0F172A" />
              <circle cx={0} cy={0} r={2.3} fill="#F8FAFC" />
            </motion.g>
          </motion.svg>
        );
      })()}
    </AnimatePresence>
  );
}
