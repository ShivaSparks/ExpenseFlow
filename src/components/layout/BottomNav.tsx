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
    <div className="min-[700px]:hidden">
      {/* Floating + Add FAB */}
      <motion.button
        type="button"
        whileTap={{ scale: 0.92 }}
        onClick={onOpenQuickAdd}
        aria-label="Quick add expense"
        className="fixed right-4 bottom-24 z-40 w-14 h-14 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] shadow-[0_12px_36px_var(--accent-glow)] flex items-center justify-center cursor-pointer"
      >
        <Plus className="w-6 h-6" strokeWidth={2.5} />
      </motion.button>

      {/* Bottom Tab Bar */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-[#EDE8DF]/10 bg-[#0B0B10]/90 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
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
    </div>
  );
}
