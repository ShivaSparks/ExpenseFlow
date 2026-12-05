import { AnimatePresence, motion } from 'motion/react';
import { formatMonthTitle } from '../../lib/format';
import type { AppTheme, BudgetStatus } from '../../types/domain';

interface MonthTransitionEffectProps {
  pulseKey: number;
  selectedMonth: string;
  status: BudgetStatus;
  theme?: AppTheme;
}

const GLOW_HEX: Record<BudgetStatus, string> = {
  lime: '#C6FF3D',
  amber: '#FFB020',
  coral: '#FF5A5F',
};

export function MonthTransitionEffect({
  pulseKey,
  selectedMonth,
  status,
  theme = 'default',
}: MonthTransitionEffectProps) {
  const color = theme === 'spiderman' && status === 'lime' ? '#EF4444' : GLOW_HEX[status];

  return (
    <AnimatePresence>
      {pulseKey > 0 && (
        <div
          key={pulseKey}
          aria-hidden="true"
          className="hidden min-[1101px]:block fixed inset-0 z-30 pointer-events-none overflow-hidden"
        >
          {/* Desktop matte month badge stamp */}
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.94 }}
            animate={{ opacity: [0, 1, 1, 0], y: [-14, 0, 0, -6], scale: [0.94, 1, 1, 0.97] }}
            transition={{ duration: 0.95, times: [0, 0.16, 0.72, 1], ease: 'easeOut' }}
            className="fixed top-20 left-1/2 -translate-x-1/2 rounded-full bg-[#111420] border px-4 py-1.5 flex items-center gap-2"
            style={{ borderColor: `${color}55` }}
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: color }}
            />
            <span className="font-serif-display text-base sm:text-lg text-[#EDE8DF] tracking-wide">
              {formatMonthTitle(selectedMonth)}
            </span>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
