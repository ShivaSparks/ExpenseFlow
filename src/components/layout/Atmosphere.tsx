import type { AppTheme, BudgetStatus } from '../../types/domain';

interface AtmosphereProps {
  status: BudgetStatus;
  theme?: AppTheme;
}

const GLOW_GRADIENT: Record<BudgetStatus, string> = {
  lime: 'radial-gradient(ellipse 65% 50% at 18% 12%, rgba(198, 255, 61, 0.10), transparent 72%)',
  amber: 'radial-gradient(ellipse 65% 50% at 18% 12%, rgba(255, 176, 32, 0.11), transparent 72%)',
  coral: 'radial-gradient(ellipse 65% 50% at 18% 12%, rgba(255, 90, 95, 0.12), transparent 72%)',
};

export function Atmosphere({ status, theme = 'default' }: AtmosphereProps) {
  const isSpidey = theme === 'spiderman';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden transition-colors duration-500"
      style={{ backgroundColor: isSpidey ? '#070A14' : '#0B0B10' }}
    >
      {/* Primary status-reactive radial glow */}
      <div
        className="absolute inset-0 transition-all duration-700 ease-out"
        style={{
          background: isSpidey
            ? 'radial-gradient(ellipse 65% 50% at 18% 12%, rgba(239, 68, 68, 0.15), transparent 72%)'
            : GLOW_GRADIENT[status],
        }}
      />
      {/* Secondary counter-glow */}
      <div
        className="absolute inset-0 transition-all duration-700 ease-out"
        style={{
          background: isSpidey
            ? 'radial-gradient(ellipse 55% 48% at 85% 84%, rgba(37, 99, 235, 0.16), transparent 72%)'
            : 'radial-gradient(ellipse 50% 45% at 86% 85%, rgba(56, 189, 248, 0.05), transparent 70%)',
        }}
      />
      {/* Faint architectural grid */}
      <div className="absolute inset-0 bg-editorial-grid" />

      {/* Spider-Man corner cobwebs & mask peek */}
      {isSpidey && (
        <>
          <svg
            viewBox="0 0 240 240"
            className="absolute right-0 top-0 w-56 h-56 sm:w-72 sm:h-72 text-[#E2E8F0] opacity-[0.18]"
            fill="none"
          >
            {/* Radial web lines anchored top-right */}
            {[95, 112, 130, 148, 166, 180].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              return (
                <line
                  key={deg}
                  x1={240}
                  y1={0}
                  x2={240 + Math.cos(rad) * 235}
                  y2={Math.sin(rad) * 235}
                  stroke="currentColor"
                  strokeWidth="1.25"
                />
              );
            })}
            {/* Sagging concentric web arcs */}
            {[46, 92, 142, 194].map((r) => (
              <path
                key={r}
                d={`M ${240 - r * 0.08} ${r} Q ${240 - r * 0.56} ${r * 0.56} ${240 - r} ${r * 0.08}`}
                stroke="currentColor"
                strokeWidth="1.1"
              />
            ))}
            {/* Subtle corner Spidey mask silhouette */}
            <g transform="translate(184, 54)" opacity="0.7">
              <ellipse cx="24" cy="24" rx="22" ry="26" fill="#DC2626" fillOpacity="0.65" />
              <path d="M9 19 C15 15, 20 19, 21 25 C15 26, 11 24, 9 19 Z" fill="#F8FAFC" />
              <path d="M39 19 C33 15, 28 19, 27 25 C33 26, 37 24, 39 19 Z" fill="#F8FAFC" />
            </g>
          </svg>

          <svg
            viewBox="0 0 180 180"
            className="absolute left-0 bottom-0 w-40 h-40 text-[#94A3B8] opacity-[0.09]"
            fill="none"
          >
            {[-10, -28, -45, -62, -80].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              return (
                <line
                  key={deg}
                  x1={0}
                  y1={180}
                  x2={Math.cos(rad) * 175}
                  y2={180 + Math.sin(rad) * 175}
                  stroke="currentColor"
                  strokeWidth="1.2"
                />
              );
            })}
            {[45, 92, 138].map((r) => (
              <path
                key={r}
                d={`M ${r} 176 Q ${r * 0.55} ${180 - r * 0.55} 4 ${180 - r}`}
                stroke="currentColor"
                strokeWidth="1.05"
              />
            ))}
          </svg>
        </>
      )}

      {/* Subtle film grain */}
      <svg className="absolute inset-0 w-full h-full opacity-[0.028] mix-blend-overlay">
        <filter id="expenseflow-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#expenseflow-grain)" />
      </svg>
    </div>
  );
}
