import { memo } from 'react';
import { Flame } from 'lucide-react';
import { motion } from 'motion/react';
import { useCountUp } from '../../hooks/useCountUp';
import { formatINR } from '../../lib/format';
import { CategoryIcon } from '../../lib/icons';
import { resolveDisplayColor } from '../../lib/theme';
import type { AppTheme, BreakdownMode, RankedItem } from '../../types/domain';
import { GlassCard } from '../ui/GlassCard';

interface TopLeakCardProps {
  topLeak: RankedItem | null;
  mode: BreakdownMode;
  theme?: AppTheme;
}

export const TopLeakCard = memo(function TopLeakCard({ topLeak, mode, theme = 'default' }: TopLeakCardProps) {
  const animatedAmount = useCountUp(topLeak?.amountPaise ?? 0, 420);
  const pct = topLeak ? Math.round(topLeak.share * 100) : 0;
  const animatedPct = useCountUp(pct, 420);
  const accentColor = topLeak ? resolveDisplayColor(topLeak.color, theme) : '#8E92A4';

  return (
    <GlassCard
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.1, ease: 'easeOut' }}
      className="p-5 sm:p-6 flex flex-col justify-between gap-4"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8E92A4]">
          {mode === 'categories' ? 'Top Category' : 'Top Group'}
        </span>
        {topLeak && (
          <span className="font-mono-num text-xs font-semibold text-[#EDE8DF] rounded-full bg-[#EDE8DF]/8 px-2.5 py-0.5">
            {animatedPct}% share
          </span>
        )}
      </div>

      {!topLeak ? (
        <div className="py-2">
          <p className="font-serif-display text-2xl text-[#EDE8DF]">No spending yet</p>
          <p className="text-xs text-[#8E92A4] mt-1">
            Log an expense to see your top {mode === 'categories' ? 'category' : 'group'}.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: `${accentColor}1A`,
                  borderColor: `${accentColor}40`,
                  color: accentColor,
                }}
              >
                {topLeak.icon ? (
                  <CategoryIcon name={topLeak.icon} className="w-4 h-4" />
                ) : (
                  <Flame className="w-4 h-4" />
                )}
              </span>
              <div className="min-w-0">
                <p className="font-serif-display text-2xl sm:text-[1.75rem] leading-tight text-[#EDE8DF] truncate">
                  {topLeak.name}
                </p>
                <p className="font-mono-num text-[11px] text-[#8E92A4]">
                  {topLeak.count} {topLeak.count === 1 ? 'entry' : 'entries'}
                </p>
              </div>
            </div>

            <p className="font-mono-num text-xl sm:text-2xl font-semibold text-[#EDE8DF] shrink-0">
              {formatINR(animatedAmount)}
            </p>
          </div>

          {/* Share Bar */}
          <div className="h-2 rounded-full bg-[#0B0B10] overflow-hidden border border-[#EDE8DF]/8">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(6, pct)}%` }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="h-full rounded-full"
              style={{ backgroundColor: accentColor }}
            />
          </div>
        </div>
      )}
    </GlassCard>
  );
});
