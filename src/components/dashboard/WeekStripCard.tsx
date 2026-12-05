import { memo } from 'react';
import { motion } from 'motion/react';
import { useCountUp } from '../../hooks/useCountUp';
import { formatINR } from '../../lib/format';
import type { AppTheme } from '../../types/domain';
import type { WeekStripDay } from '../../lib/calculations';
import { GlassCard } from '../ui/GlassCard';

interface WeekStripCardProps {
  days: WeekStripDay[];
  title?: string;
  theme?: AppTheme;
}

function DayAmountLabel({
  amountPaise,
  isToday,
  todayAccent,
}: {
  amountPaise: number;
  isToday: boolean;
  todayAccent: string;
}) {
  const animated = useCountUp(amountPaise, 380);
  return (
    <span
      className={`font-mono-num text-[9px] sm:text-[11px] truncate max-w-full ${
        isToday
          ? 'font-semibold'
          : amountPaise > 0
            ? 'text-[#EDE8DF]'
            : 'text-[#5B5F71]'
      }`}
      style={isToday ? { color: todayAccent } : undefined}
    >
      {amountPaise === 0 && animated === 0 ? '—' : formatINR(animated)}
    </span>
  );
}

export const WeekStripCard = memo(function WeekStripCard({
  days,
  title = 'This Week · Mon–Sun',
  theme = 'default',
}: WeekStripCardProps) {
  const isSpidey = theme === 'spiderman';
  const todayAccent = isSpidey ? '#EF4444' : '#C6FF3D';
  const weekTotalPaise = days.reduce((sum, d) => sum + d.amountPaise, 0);
  const animatedWeekTotal = useCountUp(weekTotalPaise, 420);
  const maxDayPaise = Math.max(1, ...days.map((d) => d.amountPaise));

  return (
    <GlassCard
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.18, ease: 'easeOut' }}
      className="p-4 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5"
    >
      <div>
        <span className="text-xs sm:text-sm font-semibold uppercase tracking-[0.12em] text-[#EDE8DF]/90">
          {title}
        </span>
        <h2 className="font-serif-display text-3xl sm:text-4xl text-[#EDE8DF] mt-1 tabular-nums">
          {formatINR(animatedWeekTotal)}
        </h2>
      </div>

      {/* 7 Proportional Capsule Columns (stable weekday keys so bars morph smoothly across months) */}
      <div className="grid grid-cols-7 gap-1 sm:gap-3 items-end pt-2">
        {days.map((day, idx) => {
          const heightPct =
            day.amountPaise > 0 ? Math.max(12, Math.round((day.amountPaise / maxDayPaise) * 100)) : 6;
          const isPeak = day.amountPaise > 0 && day.amountPaise === maxDayPaise;

          return (
            <div key={idx} className="flex flex-col items-center gap-2">
              <DayAmountLabel
                amountPaise={day.amountPaise}
                isToday={day.isToday}
                todayAccent={todayAccent}
              />

              <div
                className={`w-full h-24 sm:h-32 rounded-xl sm:rounded-2xl p-0.5 sm:p-1 flex items-end justify-center border transition-colors ${
                  day.isToday ? '' : 'bg-[#0B0B10]/65 border-[#EDE8DF]/8'
                } ${day.isFuture ? 'opacity-40' : ''}`}
                style={
                  day.isToday
                    ? {
                        backgroundColor: isSpidey
                          ? 'rgba(239, 68, 68, 0.08)'
                          : 'rgba(198, 255, 61, 0.06)',
                        borderColor: isSpidey ? 'rgba(239, 68, 68, 0.5)' : 'rgba(198, 255, 61, 0.45)',
                      }
                    : undefined
                }
              >
                <motion.div
                  initial={{ height: '0%' }}
                  animate={{ height: `${heightPct}%` }}
                  transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                  className="w-full rounded-xl"
                  style={{
                    background: day.isToday
                      ? isSpidey
                        ? 'linear-gradient(180deg, #EF4444 0%, rgba(239,68,68,0.42) 100%)'
                        : 'linear-gradient(180deg, #C6FF3D 0%, rgba(198,255,61,0.45) 100%)'
                      : isPeak
                        ? isSpidey
                          ? 'linear-gradient(180deg, #3B82F6 0%, rgba(37,99,235,0.38) 100%)'
                          : 'linear-gradient(180deg, #FFB020 0%, rgba(255,176,32,0.35) 100%)'
                        : day.amountPaise > 0
                          ? 'linear-gradient(180deg, rgba(237,232,223,0.45) 0%, rgba(237,232,223,0.12) 100%)'
                          : 'rgba(237,232,223,0.06)',
                  }}
                />
              </div>

              <span
                className={`text-xs font-semibold ${day.isToday ? '' : 'text-[#A6AAB9]'}`}
                style={day.isToday ? { color: todayAccent } : undefined}
              >
                {day.label}
              </span>
            </div>
          );
        })}
      </div>
    </GlassCard>
  );
});
