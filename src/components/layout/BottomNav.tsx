import { BarChart3, LayoutDashboard, Plus, SlidersHorizontal } from 'lucide-react';
import { motion } from 'motion/react';
import type { AppPage } from '../../hooks/useKeyboardShortcuts';

interface BottomNavProps {
  page: AppPage;
  onNavigate: (page: AppPage, origin?: { x: number; y: number }) => void;
  onOpenQuickAdd: () => void;
}

const ITEMS: { value: AppPage; label: string; Icon: typeof LayoutDashboard }[] = [
  { value: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { value: 'analytics', label: 'Analytics', Icon: BarChart3 },
  { value: 'manage', label: 'Manage', Icon: SlidersHorizontal },
];

export function BottomNav({ page, onNavigate, onOpenQuickAdd }: BottomNavProps) {
  return (
    <>
      {/* Floating + Add FAB (Mobile + Desktop) */}
      <motion.button
        type="button"
        whileTap={{ scale: 0.92 }}
        onClick={onOpenQuickAdd}
        aria-label="Quick add expense"
        title="Add expense (N)"
        className="fixed right-4 bottom-24 min-[700px]:right-7 min-[700px]:bottom-7 z-40 w-14 h-14 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] border border-white/10 hover:brightness-110 flex items-center justify-center cursor-pointer transition-all"
      >
        <Plus className="w-6 h-6" strokeWidth={2.5} />
      </motion.button>

      {/* Bottom Tab Bar (Mobile only) */}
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
    </>
  );
}
