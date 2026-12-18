import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import type { MonthComparisonSummary } from '../../lib/calculations';
import { formatINR, formatMonthTitle } from '../../lib/format';
import { resolveDisplayColor } from '../../lib/theme';
import type { AppTheme } from '../../types/domain';
import { GlassCard } from '../ui/GlassCard';

interface MonthCompareCardProps {
  comparison: MonthComparisonSummary;
  theme?: AppTheme;
}

export function MonthCompareCard({ comparison, theme = 'default' }: MonthCompareCardProps) {
  const isSpidey = theme === 'spiderman';
  const isDown = comparison.deltaPaise <= 0;
  const downColor = isSpidey ? '#3B82F6' : '#C6FF3D';
  const upColor = isSpidey ? '#E11D48' : '#FF5A5F';
  const deltaColor = isDown ? downColor : upColor;

  return (
    <GlassCard className="p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="font-serif-display text-2xl sm:text-3xl text-[#EDE8DF]">
          Comparison
        </h2>

        <span
          className="inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono-num text-xs font-semibold"
          style={{ color: deltaColor, backgroundColor: `${deltaColor}1A` }}
        >
          {isDown ? (
            <ArrowDownRight className="w-3.5 h-3.5" />
          ) : (
            <ArrowUpRight className="w-3.5 h-3.5" />
          )}
          {comparison.deltaPct !== null
            ? `${comparison.deltaPct > 0 ? '+' : ''}${comparison.deltaPct}%`
            : formatINR(comparison.deltaPaise, { signed: true })}
        </span>
      </div>

      {/* Side-by-side totals */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-[#0B0B10]/70 border border-[#EDE8DF]/10 p-3.5">
          <p className="text-[11px] text-[#8E92A4] truncate">
            {formatMonthTitle(comparison.currentMonthKey)}
          </p>
          <p className="font-serif-display text-3xl text-[#EDE8DF] mt-1 tabular-nums">
            {formatINR(comparison.currentTotalPaise)}
          </p>
        </div>

        <div className="rounded-2xl bg-[#0B0B10]/45 border border-[#EDE8DF]/8 p-3.5">
          <p className="text-[11px] text-[#8E92A4] truncate">
            {formatMonthTitle(comparison.previousMonthKey)}
          </p>
          <p className="font-serif-display text-3xl text-[#8E92A4] mt-1 tabular-nums">
            {formatINR(comparison.previousTotalPaise)}
          </p>
        </div>
      </div>

      {/* Biggest Movers */}
      <div className="space-y-2.5 pt-2 border-t border-[#EDE8DF]/8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8E92A4]">
          Biggest Shifts
        </p>
        {comparison.topMovers.length === 0 ? (
          <p className="text-xs text-[#8E92A4]">Not enough history across both months yet.</p>
        ) : (
          <div className="space-y-2">
            {comparison.topMovers.map((mover) => {
              const down = mover.deltaPaise <= 0;
              return (
                <div key={mover.id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: resolveDisplayColor(mover.color, theme) }}
                    />
                    <span className="text-[#EDE8DF] font-medium truncate">{mover.name}</span>
                  </span>
                  <span
                    className="font-mono-num font-semibold shrink-0"
                    style={{ color: down ? downColor : upColor }}
                  >
                    {formatINR(mover.deltaPaise, { signed: true })}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </GlassCard>
  );
}
