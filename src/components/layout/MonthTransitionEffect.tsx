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
          className="fixed inset-0 z-30 pointer-events-none overflow-hidden"
        >
          {/* Hairline expanding wheel-turn wave originating from the selected dial card */}
          <motion.div
            initial={{ scale: 0.25, opacity: 0.4 }}
            animate={{ scale: 3.1, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.58, ease: [0.22, 1, 0.36, 1] }}
            className="hidden min-[1101px]:block absolute -left-24 top-12 w-72 h-72 rounded-full border"
            style={{ borderColor: `${color}45` }}
          />
          <motion.div
            initial={{ scale: 0.25, opacity: 0.4 }}
            animate={{ scale: 2.9, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
            className="min-[1101px]:hidden absolute left-1/2 -translate-x-1/2 top-16 w-64 h-64 rounded-full border"
            style={{ borderColor: `${color}45` }}
          />

          {/* Clean matte month badge stamp */}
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
