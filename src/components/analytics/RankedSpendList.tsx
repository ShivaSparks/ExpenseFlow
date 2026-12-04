import { AnimatePresence, motion } from 'motion/react';
import { formatINR } from '../../lib/format';
import { CategoryIcon } from '../../lib/icons';
import { resolveDisplayColor } from '../../lib/theme';
import type { AppTheme, BreakdownMode, RankedItem } from '../../types/domain';
import { EmptyState } from '../ui/EmptyState';
import { GlassCard } from '../ui/GlassCard';

interface RankedSpendListProps {
  items: RankedItem[];
  mode: BreakdownMode;
  totalPaise: number;
  theme?: AppTheme;
}

export function RankedSpendList({
  items,
  mode,
  totalPaise,
  theme = 'default',
}: RankedSpendListProps) {
  return (
    <GlassCard className="p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif-display text-2xl sm:text-3xl text-[#EDE8DF]">
          Where It Went?
        </h2>
        <span className="font-mono-num text-sm text-[#EDE8DF]">
          Total {formatINR(totalPaise)}
        </span>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Nothing logged in this range"
          description="Widen your date range or toggle Rare Purchases to inspect historical totals."
        />
      ) : (
        <div className="space-y-3">
          <AnimatePresence mode="popLayout">
            {items.map((item, idx) => {
              const pct = Math.round(item.share * 100);
              const color = resolveDisplayColor(item.color, theme);
              return (
                <motion.div
                  key={`${mode}-${item.id}`}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 30, delay: idx * 0.025 }}
                  className="rounded-2xl bg-[#0B0B10]/65 border border-[#EDE8DF]/8 p-3.5 sm:p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono-num text-xs text-[#8E92A4] w-5 shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>

                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
                        style={{
                          backgroundColor: `${color}18`,
                          borderColor: `${color}40`,
                          color,
                        }}
                      >
                        {item.icon ? (
                          <CategoryIcon name={item.icon} className="w-4 h-4" />
                        ) : (
                          <span
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                        )}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm sm:text-base font-semibold text-[#EDE8DF] truncate">
                            {item.name}
                          </span>
                          {item.lumpy && (
                            <span className="rounded-full bg-[#A78BFA]/15 border border-[#A78BFA]/30 px-2 py-0.5 text-[10px] text-[#A78BFA]">
                              Rare
                            </span>
                          )}
                        </div>
                        <p className="font-mono-num text-[11px] text-[#8E92A4] whitespace-nowrap">
                          {item.count} {item.count === 1 ? 'entry' : 'entries'} · {pct}%
                        </p>
                      </div>
                    </div>

                    <span className="font-mono-num text-base sm:text-lg font-semibold text-[#EDE8DF] shrink-0">
                      {formatINR(item.amountPaise)}
                    </span>
                  </div>

                  {/* Proportional Share Bar */}
                  <div className="h-1.5 rounded-full bg-[#14141F] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(4, pct)}%` }}
                      transition={{ duration: 0.55, ease: 'easeOut' }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: color }}
                    />
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </GlassCard>
  );
}
