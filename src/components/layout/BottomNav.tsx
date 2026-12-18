import { BarChart3, LayoutDashboard, Plus, SlidersHorizontal } from 'lucide-react';
import { motion } from 'motion/react';
import type { AppPage } from '../../hooks/useKeyboardShortcuts';
import type { AppTheme } from '../../types/domain';
import { CornerCobweb } from '../ui/SpiderMotifs';

interface BottomNavProps {
  page: AppPage;
  onNavigate: (page: AppPage, origin?: { x: number; y: number }) => void;
  onOpenQuickAdd: () => void;
  theme?: AppTheme;
}

const ITEMS: { value: AppPage; label: string; Icon: typeof LayoutDashboard }[] = [
  { value: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { value: 'analytics', label: 'Analytics', Icon: BarChart3 },
  { value: 'manage', label: 'Manage', Icon: SlidersHorizontal },
];

export function BottomNav({ page, onNavigate, onOpenQuickAdd, theme = 'default' }: BottomNavProps) {
  const isSpidey = theme === 'spiderman';

  return (
    <>
      {/* Floating + Add FAB (Mobile + Desktop) */}
      <motion.button
        type="button"
        whileTap={{ scale: 0.92 }}
        onClick={onOpenQuickAdd}
        aria-label="Quick add expense"
        title="Add expense (N)"
        className={`fixed right-4 min-[700px]:right-7 min-[700px]:bottom-7 z-40 w-14 h-14 rounded-full flex items-center justify-center cursor-pointer transition-all ${
          isSpidey
            ? 'bottom-[92px] bg-gradient-to-br from-[#E11D48] to-[#9F1239] text-white border border-[#3B82F6]/45 ring-2 ring-[#E11D48]/30 shadow-[0_0_26px_rgba(225,29,72,0.45)] hover:brightness-110'
            : 'bottom-24 bg-[var(--accent)] text-[var(--accent-ink)] border border-white/10 hover:brightness-110'
        }`}
      >
        <Plus className="w-6 h-6" strokeWidth={2.5} />
      </motion.button>

      {/* Bottom Tab Bar (Mobile only) */}
      {isSpidey ? (
        <nav
          aria-label="Primary navigation"
          className="min-[700px]:hidden fixed bottom-3 inset-x-3 z-40 rounded-2xl bg-[#0B0C11]/95 backdrop-blur-xl border border-white/10 shadow-[0_14px_40px_rgba(0,0,0,0.88)] overflow-hidden pb-[env(safe-area-inset-bottom)]"
        >
          {/* Spider-Verse dual-tone neon rim along top & bottom */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px]"
            style={{
              background:
                'linear-gradient(90deg, rgba(59,130,246,0.75) 0%, rgba(139,92,246,0.55) 45%, rgba(225,29,72,0.8) 100%)',
            }}
          />

          {/* Decorative corner cobwebs draped over the floating dock */}
          <CornerCobweb className="pointer-events-none absolute left-0 bottom-0 w-16 h-16 text-[#3B82F6] opacity-35 -scale-x-100 -scale-y-100" />
          <CornerCobweb className="pointer-events-none absolute right-0 bottom-0 w-16 h-16 text-[#E11D48] opacity-35 -scale-y-100" />

          <div className="relative grid grid-cols-3 h-[64px] px-2 gap-1">
            {ITEMS.map(({ value, label, Icon }) => {
              const active = page === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    onNavigate(value, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
                  }}
                  className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] my-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
                    active ? 'text-[#FB7185]' : 'text-[#8E93A6]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-bottom-indicator"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 -z-10 rounded-xl bg-[#E11D48]/14 border border-[#E11D48]/45 shadow-[0_0_18px_rgba(225,29,72,0.22)]"
                    />
                  )}
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.85} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      ) : (
        <nav
          aria-label="Primary navigation"
          className="min-[700px]:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#EDE8DF]/10 bg-[#090B12] pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-3 h-16 px-2">
            {ITEMS.map(({ value, label, Icon }) => {
              const active = page === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    onNavigate(value, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
                  }}
                  className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-medium transition-colors cursor-pointer ${
                    active ? 'text-[var(--accent)]' : 'text-[#8E92A4]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-bottom-indicator"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute top-0 w-10 h-0.5 rounded-full bg-[var(--accent)]"
                    />
                  )}
                  <Icon className="w-5 h-5" strokeWidth={1.9} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}
