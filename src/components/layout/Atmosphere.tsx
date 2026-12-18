import type { AppTheme, BudgetStatus } from '../../types/domain';
import { CornerCobweb } from '../ui/SpiderMotifs';

interface AtmosphereProps {
  status: BudgetStatus;
  theme?: AppTheme;
}

export function Atmosphere({ status, theme = 'default' }: AtmosphereProps) {
  const isSpidey = theme === 'spiderman';
  void status;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden transition-colors duration-500"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      {/* Faint architectural grid on default matte canvas; pure obsidian in Spider-Man mode */}
      {!isSpidey && <div className="absolute inset-0 bg-editorial-grid opacity-80" />}

      {isSpidey && (
        <>
          {/* Subtle top-right crimson & bottom electric-blue Spider-Verse ambient glow */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 52% 38% at 94% 4%, rgba(225, 29, 72, 0.21), transparent 72%), radial-gradient(ellipse 60% 30% at 50% 102%, rgba(59, 130, 246, 0.13), transparent 70%)',
            }}
          />

          {/* Crisp top-right corner cobweb */}
          <CornerCobweb className="absolute right-0 top-0 w-36 h-36 sm:w-48 sm:h-48 text-[#E2E8F0] opacity-[0.26]" />
        </>
      )}

      {/* Subtle film grain */}
      <svg className="absolute inset-0 w-full h-full opacity-[0.024] mix-blend-overlay">
        <filter id="expenseflow-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#expenseflow-grain)" />
      </svg>
    </div>
  );
}
