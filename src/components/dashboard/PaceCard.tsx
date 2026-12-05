import { memo } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { useCountUp } from '../../hooks/useCountUp';
import { formatINR } from '../../lib/format';
import type { AppTheme, MonthMetrics } from '../../types/domain';
import { GlassCard } from '../ui/GlassCard';

interface PaceCardProps {
  metrics: MonthMetrics;
  theme?: AppTheme;
}

const STATUS_COLOR = {
  lime: '#C6FF3D',
  amber: '#FFB020',
  coral: '#FF5A5F',
} as const;

export const PaceCard = memo(function PaceCard({ metrics, theme = 'default' }: PaceCardProps) {
  const animatedProjected = useCountUp(metrics.projectedPaise, 420);
  const animatedDeltaAbs = useCountUp(Math.abs(metrics.paceDeltaPaise), 420);
  const animatedDailyAvg = useCountUp(metrics.dailyAvgPaise, 420);
  const color =
    theme === 'spiderman' && metrics.status === 'lime' ? '#EF4444' : STATUS_COLOR[metrics.status];
  const isUnder = metrics.paceDeltaPaise <= 0;

  return (
    <GlassCard
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.05, ease: 'easeOut' }}
      className="p-5 sm:p-6 flex flex-col justify-between gap-4"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8E92A4]">
          Pace Projection
        </span>
        <span
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono-num text-[11px] font-semibold"
          style={{
            color,
            backgroundColor: `${color}1A`,
          }}
        >
          {isUnder ? (
            <TrendingDown className="w-3.5 h-3.5" />
          ) : (
            <TrendingUp className="w-3.5 h-3.5" />
          )}
          {formatINR(animatedDeltaAbs)} {isUnder ? 'under' : 'over'}
        </span>
      </div>

      <div>
        <p className="font-serif-display text-4xl sm:text-[2.75rem] leading-none text-[#EDE8DF] tabular-nums">
          {formatINR(animatedProjected)}
        </p>
        <p className="text-xs text-[#8E92A4] mt-1.5">
          projected by day {metrics.daysInMonth} at{' '}
          <span className="font-mono-num text-[#EDE8DF]">
            {formatINR(animatedDailyAvg)}/day
          </span>
        </p>
      </div>
    </GlassCard>
  );
});
