import { memo } from 'react';
import { motion } from 'motion/react';
import { useCountUp } from '../../hooks/useCountUp';
import { formatINR, formatMonthTitle } from '../../lib/format';
import type { AppTheme, BudgetStatus, MonthMetrics } from '../../types/domain';
import { GlassCard } from '../ui/GlassCard';

interface BudgetRingCardProps {
  metrics: MonthMetrics;
  excludeLumpy: boolean;
  theme?: AppTheme;
}

const STATUS_META: Record<
  BudgetStatus,
  { color: string; pillBg: string; pillBorder: string; label: string }
> = {
  lime: {
    color: '#C6FF3D',
    pillBg: 'rgba(198, 255, 61, 0.12)',
    pillBorder: 'rgba(198, 255, 61, 0.35)',
    label: 'On Pace',
  },
  amber: {
    color: '#FFB020',
    pillBg: 'rgba(255, 176, 32, 0.12)',
    pillBorder: 'rgba(255, 176, 32, 0.38)',
    label: 'Watch Pace',
  },
  coral: {
    color: '#FF5A5F',
    pillBg: 'rgba(255, 90, 95, 0.14)',
    pillBorder: 'rgba(255, 90, 95, 0.40)',
    label: 'Over Budget',
  },
};

export const BudgetRingCard = memo(function BudgetRingCard({ metrics, excludeLumpy, theme = 'default' }: BudgetRingCardProps) {
  const animatedSpent = useCountUp(metrics.spentPaise, 420);
  const animatedBudget = useCountUp(metrics.monthlyBudgetPaise, 420);
  const pct = Math.round(metrics.ringFill * 100);
  const animatedPct = useCountUp(pct, 420);
  const remainingPaise = metrics.monthlyBudgetPaise - metrics.spentPaise;
  const animatedRemainingAbs = useCountUp(Math.abs(remainingPaise), 420);
  const animatedDailyLimit = useCountUp(Math.max(0, metrics.dailyLimitPaise), 420);
  const animatedLumpy = useCountUp(metrics.rawLumpySpentPaise, 420);

  const rawMeta = STATUS_META[metrics.status];
  const meta =
    theme === 'spiderman' && metrics.status === 'lime'
      ? {
          color: '#EF4444',
          pillBg: 'rgba(239, 68, 68, 0.14)',
          pillBorder: 'rgba(59, 130, 246, 0.42)',
          label: 'On Pace',
        }
      : rawMeta;
  const isActuallyOverBudget = metrics.spentPaise > metrics.monthlyBudgetPaise;
  const statusLabel =
    metrics.status === 'coral' && !isActuallyOverBudget ? 'Over 90% Used' : meta.label;

  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const clampedFill = Math.max(0, Math.min(1, metrics.ringFill));
  const strokeDashoffset = circumference * (1 - clampedFill);

  const tickAngles = Array.from({ length: 36 }, (_, i) => i * 10);

  return (
    <GlassCard
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="p-4 sm:p-6 min-[700px]:p-8 flex flex-col min-[700px]:flex-row items-center gap-5 sm:gap-9 relative overflow-hidden"
    >
      {/* Custom SVG Budget Ring */}
      <div className="relative w-[172px] h-[172px] sm:w-[220px] sm:h-[220px] shrink-0 flex items-center justify-center">
        <svg viewBox="0 0 220 220" className="w-full h-full -rotate-90">
          {/* Perimeter instrument tick marks */}
          {tickAngles.map((deg) => {
            const isMajor = deg % 90 === 0;
            return (
              <line
                key={deg}
                x1="110"
                y1={isMajor ? '6' : '9'}
                x2="110"
                y2={isMajor ? '15' : '13'}
                stroke="rgba(237, 232, 223, 0.16)"
                strokeWidth={isMajor ? '1.75' : '1'}
                transform={`rotate(${deg} 110 110)`}
              />
            );
          })}

          {/* Track circle */}
          <circle
            cx="110"
            cy="110"
            r={radius}
            fill="none"
            stroke="rgba(237, 232, 223, 0.08)"
            strokeWidth="12"
          />

          {/* Progress arc */}
          <motion.circle
            cx="110"
            cy="110"
            r={radius}
            fill="none"
            stroke={meta.color}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span
            className="font-mono-num text-3xl sm:text-4xl font-semibold tracking-tight"
            style={{ color: meta.color }}
          >
            {animatedPct}%
          </span>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#8E92A4] mt-1">
            of budget
          </span>
        </div>
      </div>

      {/* Hero Figures & Daily Telemetry */}
      <div className="flex-1 min-w-0 w-full space-y-5 text-center min-[700px]:text-left">
        <div className="flex flex-wrap items-center justify-center min-[700px]:justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8E92A4]">
            {formatMonthTitle(metrics.monthKey)} · Spent
          </span>
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border"
            style={{
              color: meta.color,
              backgroundColor: meta.pillBg,
              borderColor: meta.pillBorder,
            }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: meta.color }}
            />
            {statusLabel}
          </span>
        </div>

        <div>
          <p className="font-serif-display text-[clamp(3rem,5vw,4.5rem)] leading-[0.95] text-[#EDE8DF] tabular-nums">
            {formatINR(animatedSpent)}
          </p>
          <p className="text-xs sm:text-sm text-[#8E92A4] mt-2">
            of{' '}
            <span className="font-mono-num text-[#EDE8DF]">
              {formatINR(animatedBudget)}
            </span>{' '}
            monthly budget
          </p>
        </div>

        {/* 3 crisp telemetry metrics */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-4 border-t border-[#EDE8DF]/8">
          <div>
            <p className="text-[9px] sm:text-[10px] uppercase tracking-[0.06em] sm:tracking-[0.12em] text-[#8E92A4]">
              {remainingPaise >= 0 ? 'Remaining' : 'Over Budget'}
            </p>
            <p
              className="font-mono-num text-sm sm:text-base font-semibold mt-0.5"
              style={{ color: remainingPaise >= 0 ? '#EDE8DF' : '#FF5A5F' }}
            >
              {formatINR(animatedRemainingAbs)}
            </p>
          </div>
          <div>
            <p className="text-[9px] sm:text-[10px] uppercase tracking-[0.06em] sm:tracking-[0.12em] text-[#8E92A4]">Daily Limit</p>
            <p className="font-mono-num text-sm sm:text-base font-semibold text-[#EDE8DF] mt-0.5">
              {formatINR(animatedDailyLimit)}
            </p>
          </div>
          <div>
            <p className="text-[9px] sm:text-[10px] uppercase tracking-[0.06em] sm:tracking-[0.12em] text-[#8E92A4]">Rare Purchases</p>
            <p className="font-mono-num text-sm sm:text-base font-semibold text-[#A78BFA] mt-0.5">
              {formatINR(animatedLumpy)}
            </p>
          </div>
        </div>

        {metrics.rawLumpySpentPaise > 0 && (
          <p className="text-[11px] text-[#8E92A4]">
            Rare purchases ({formatINR(metrics.rawLumpySpentPaise)}) are currently{' '}
            <span className="text-[#EDE8DF]">
              {excludeLumpy ? 'excluded from daily pace' : 'included in daily pace'}
            </span>
            .
          </p>
        )}
      </div>
    </GlassCard>
  );
});
