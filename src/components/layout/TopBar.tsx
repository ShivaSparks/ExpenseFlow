import { SegmentedControl } from '../ui/SegmentedControl';
import { SpiderManMaskBadge, TinySpiderIcon } from '../ui/SpiderMotifs';
import { ProfileMenu } from './ProfileMenu';
import type { AppPage } from '../../hooks/useKeyboardShortcuts';
import type { AppTheme, UserProfile } from '../../types/domain';

interface TopBarProps {
  page: AppPage;
  onNavigate: (page: AppPage, origin?: { x: number; y: number }) => void;
  profile: UserProfile;
  theme?: AppTheme;
  onNotify: (message: string, tone?: 'lime' | 'neutral' | 'coral') => void;
  onSignedOut?: () => void;
  onSpideyBadgeClick?: (origin: { x: number; y: number }) => void;
}

const NAV_OPTIONS: { value: AppPage; label: string }[] = [
  { value: 'dashboard', label: 'Dashboard' },
  { value: 'analytics', label: 'Analytics' },
  { value: 'manage', label: 'Manage' },
];

export function TopBar({
  page,
  onNavigate,
  profile,
  theme = 'default',
  onNotify,
  onSignedOut,
  onSpideyBadgeClick,
}: TopBarProps) {
  const isSpidey = theme === 'spiderman';

  return (
    <header
      className={`sticky top-0 z-40 h-[64px] sm:h-[72px] border-b transition-colors ${
        isSpidey
          ? 'bg-[#050507]/90 backdrop-blur-xl border-white/[0.08]'
          : 'bg-[#090B12] border-[#EDE8DF]/8'
      }`}
    >
      {/* Subtle Spider-Verse crimson-to-cobalt bottom edge shimmer */}
      {isSpidey && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[1px]"
          style={{
            background:
              'linear-gradient(90deg, transparent 5%, rgba(225,29,72,0.5) 35%, rgba(59,130,246,0.45) 70%, transparent 95%)',
          }}
        />
      )}

      <div className="relative w-full h-full px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Cornermost Left: Enlarged Brand Logo */}
        <button
          type="button"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            onNavigate('dashboard', { x: r.left + r.width / 2, y: r.top + r.height / 2 });
          }}
          className="inline-flex items-center gap-3 min-h-[44px] cursor-pointer group focus:outline-none"
        >
          <span
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shadow-inner transition-colors ${
              isSpidey
                ? 'bg-[#101116] border-[#E11D48]/40 group-hover:border-[#3B82F6]/65'
                : 'bg-[#14141F] border-[#EDE8DF]/12 group-hover:border-[#C6FF3D]/40'
            }`}
          >
            <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none" aria-hidden="true">
              <path
                d="M7 23C7 14.16 14.16 7 23 7"
                stroke={isSpidey ? '#E11D48' : '#C6FF3D'}
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M12.5 24.5C12.5 18.15 17.65 13 24 13"
                stroke={isSpidey ? '#3B82F6' : '#EDE8DF'}
                strokeOpacity={isSpidey ? 0.92 : 0.65}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="23" cy="7" r="2.5" fill={isSpidey ? '#E11D48' : '#C6FF3D'} />
            </svg>
          </span>
          <span className="font-serif-display text-[1.7rem] sm:text-3xl tracking-tight text-[#EDE8DF] leading-none">
            Expense<span className="text-[var(--accent)]">FLOW</span>
          </span>
        </button>

        {/* Center: Desktop & Tablet Nav (>= 700px) */}
        <div className="hidden min-[700px]:flex items-center min-[700px]:absolute min-[700px]:left-1/2 min-[700px]:-translate-x-1/2">
          <SegmentedControl
            options={NAV_OPTIONS}
            value={page}
            onChange={(next, rect) =>
              onNavigate(
                next,
                rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : undefined
              )
            }
            layoutId="top-nav-pill"
          />
        </div>

        {/* Cornermost Right: Neighbour Pill + Crimson Spidey Emblem + Profile Avatar */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {isSpidey && (
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-[#101116] border border-[#E11D48]/30 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FB7185]">
              <TinySpiderIcon className="w-3 h-3 text-[#E11D48]" />
              Neighbour
            </span>
          )}

          {isSpidey && (
            <button
              type="button"
              aria-label="Spider-Man theme emblem"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                onSpideyBadgeClick?.({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
              }}
              className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center shadow-[0_0_18px_rgba(225,29,72,0.45)] hover:scale-105 active:scale-95 transition-transform cursor-pointer focus:outline-none"
            >
              <SpiderManMaskBadge className="w-9 h-9" />
            </button>
          )}

          <ProfileMenu profile={profile} onNotify={onNotify} onSignedOut={onSignedOut} />
        </div>
      </div>
    </header>
  );
}
