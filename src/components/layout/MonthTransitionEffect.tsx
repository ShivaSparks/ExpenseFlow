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
          {/* Radial wheel-turn ripple expanding from the top-left dial */}
          <motion.div
            initial={{ scale: 0.2, opacity: 0.45 }}
            animate={{ scale: 2.8, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="absolute -left-24 top-10 w-80 h-80 rounded-full"
            style={{
              background: `radial-gradient(circle, ${color}33 0%, ${color}0A 45%, transparent 70%)`,
            }}
          />

          {/* Floating editorial month stamp */}
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.92 }}
            animate={{ opacity: [0, 1, 1, 0], y: [-16, 0, 0, -8], scale: [0.92, 1, 1, 0.97] }}
            transition={{ duration: 1.05, times: [0, 0.16, 0.72, 1], ease: 'easeOut' }}
            className="fixed top-22 left-1/2 -translate-x-1/2 rounded-full bg-[#13141C]/95 border px-5 py-2 shadow-[0_20px_50px_rgba(0,0,0,0.85)] backdrop-blur-xl flex items-center gap-2.5"
            style={{ borderColor: `${color}55` }}
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: color, boxShadow: `0 0 10px ${color}` }}
            />
            <span className="font-serif-display text-lg text-[#EDE8DF] tracking-wide">
              {formatMonthTitle(selectedMonth)}
            </span>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
