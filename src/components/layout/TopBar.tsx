import { SegmentedControl } from '../ui/SegmentedControl';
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
}: TopBarProps) {
  const isSpidey = theme === 'spiderman';

  return (
    <header
      className={`sticky top-0 z-40 min-[700px]:h-[72px] border-b backdrop-blur-xl transition-colors ${
        isSpidey
          ? 'border-[#EF4444]/20 bg-[#070912]/82'
          : 'border-[#EDE8DF]/8 bg-[#0B0B10]/75'
      }`}
    >
      <div className="relative w-full h-[60px] min-[700px]:h-full px-3.5 sm:px-6 flex items-center justify-between gap-3 sm:gap-4">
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
                ? 'bg-[#11172D] border-[#EF4444]/35 group-hover:border-[#3B82F6]/65'
                : 'bg-[#14141F] border-[#EDE8DF]/12 group-hover:border-[#C6FF3D]/40'
            }`}
          >
            <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none" aria-hidden="true">
              <path
                d="M7 23C7 14.16 14.16 7 23 7"
                stroke={isSpidey ? '#EF4444' : '#C6FF3D'}
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M12.5 24.5C12.5 18.15 17.65 13 24 13"
                stroke={isSpidey ? '#3B82F6' : '#EDE8DF'}
                strokeOpacity={isSpidey ? 0.9 : 0.65}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="23" cy="7" r="2.5" fill={isSpidey ? '#EF4444' : '#C6FF3D'} />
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

        {/* Cornermost Right: Profile Avatar */}
        <div className="flex items-center">
          <ProfileMenu profile={profile} onNotify={onNotify} onSignedOut={onSignedOut} />
        </div>
      </div>

      {/* Mobile & Compact Narrow Window Nav (< 700px) */}
      <div className="min-[700px]:hidden px-3.5 pb-2.5 flex items-center justify-center border-t border-[#EDE8DF]/6 pt-2">
        <SegmentedControl
          options={NAV_OPTIONS}
          value={page}
          onChange={(next, rect) =>
            onNavigate(
              next,
              rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : undefined
            )
          }
          layoutId="mobile-top-nav-pill"
          size="sm"
        />
      </div>
    </header>
  );
}
