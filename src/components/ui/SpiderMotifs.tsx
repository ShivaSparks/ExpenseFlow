interface MotifProps {
  className?: string;
}

/**
 * Circular crimson Spider-Man mask emblem inspired by the header badge.
 */
export function SpiderManMaskBadge({ className = '' }: MotifProps) {
  return (
    <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="spidey-mask-grad" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="45%" stopColor="#E11D48" />
          <stop offset="100%" stopColor="#881337" />
        </radialGradient>
      </defs>
      <circle cx="20" cy="20" r="18.5" fill="url(#spidey-mask-grad)" stroke="#F43F5E" strokeOpacity="0.65" strokeWidth="1.2" />
      {/* Subtle classic mask web contour */}
      <path
        d="M20 2 V38 M6 9 L34 31 M34 9 L6 31 M3.5 20 H36.5"
        stroke="#09090D"
        strokeOpacity="0.34"
        strokeWidth="0.95"
      />
      <circle cx="20" cy="20" r="9.5" stroke="#09090D" strokeOpacity="0.26" strokeWidth="0.9" />
      <circle cx="20" cy="20" r="14.5" stroke="#09090D" strokeOpacity="0.22" strokeWidth="0.85" />
      {/* Expressive sharp white eyes with black rims */}
      <path
        d="M7.5 16.5 C11.5 14, 16.2 17, 17.5 22.8 C12.5 24, 8.8 21.8, 7.5 16.5 Z"
        fill="#FFFFFF"
        stroke="#09090D"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M32.5 16.5 C28.5 14, 23.8 17, 22.5 22.8 C27.5 24, 31.2 21.8, 32.5 16.5 Z"
        fill="#FFFFFF"
        stroke="#09090D"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Symmetrical 8-spoke circular spiderweb medallion used at silk anchor points.
 */
export function SpiderWebMedallion({ className = '' }: MotifProps) {
  const spokes = Array.from({ length: 8 }, (_, i) => i * 45);
  const radii = [5.5, 10.5, 15.5, 20.5];

  return (
    <svg viewBox="-24 -24 48 48" className={className} fill="none" aria-hidden="true">
      {spokes.map((deg) => {
        const rad = (deg * Math.PI) / 180;
        return (
          <line
            key={deg}
            x1={0}
            y1={0}
            x2={Math.cos(rad) * 22}
            y2={Math.sin(rad) * 22}
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
        );
      })}
      {radii.map((r) => {
        const segs = spokes.map((deg, idx) => {
          const nextDeg = spokes[(idx + 1) % spokes.length];
          const a1 = (deg * Math.PI) / 180;
          const a2 = (nextDeg * Math.PI) / 180;
          const aMid = ((deg + 22.5) * Math.PI) / 180;
          const x1 = Math.cos(a1) * r;
          const y1 = Math.sin(a1) * r;
          const x2 = Math.cos(a2) * r;
          const y2 = Math.sin(a2) * r;
          const cx = Math.cos(aMid) * (r * 0.78);
          const cy = Math.sin(aMid) * (r * 0.78);
          return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        });
        return (
          <path
            key={r}
            d={segs.join(' ')}
            stroke="currentColor"
            strokeWidth="1.05"
            strokeLinecap="round"
          />
        );
      })}
      <circle cx={0} cy={0} r={2} fill="currentColor" />
    </svg>
  );
}

/**
 * Minimal spider mark for badges, modals, and theme cards.
 */
export function TinySpiderIcon({ className = '' }: MotifProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="9.8" r="2.1" fill="currentColor" />
      <ellipse cx="12" cy="14.6" rx="2.7" ry="3.4" fill="currentColor" />
      <path
        d="M9.6 10.3L5.2 6.6M9.3 12L4.3 11.2M9.5 13.9L4.7 16.8M10.4 15.8L7.3 20.1M14.4 10.3L18.8 6.6M14.7 12L19.7 11.2M14.5 13.9L19.3 16.8M13.6 15.8L16.7 20.1"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Delicate corner cobweb anchored at top-right (0..180 viewBox). Rotate/flip via CSS for other corners.
 */
export function CornerCobweb({ className = '' }: MotifProps) {
  const angles = [98, 114, 130, 146, 162, 176];
  const rings = [34, 68, 104, 142];

  return (
    <svg viewBox="0 0 180 180" className={className} fill="none" aria-hidden="true">
      {angles.map((deg) => {
        const rad = (deg * Math.PI) / 180;
        return (
          <line
            key={deg}
            x1={180}
            y1={0}
            x2={180 + Math.cos(rad) * 176}
            y2={Math.sin(rad) * 176}
            stroke="currentColor"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
        );
      })}
      {rings.map((r) => (
        <path
          key={r}
          d={`M ${180 - r * 0.08} ${r} Q ${180 - r * 0.56} ${r * 0.56} ${180 - r} ${r * 0.08}`}
          stroke="currentColor"
          strokeWidth="1"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}
