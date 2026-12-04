import { useMemo, useState } from 'react';
import { addDays, enumerateDateRange, formatINR, parseLocalDate } from '../../lib/format';
import type { AppTheme, Entry } from '../../types/domain';
import { GlassCard } from '../ui/GlassCard';

interface CalendarHeatmapProps {
  entries: Entry[];
  startDate: string;
  endDate: string;
  theme?: AppTheme;
}

function getIntensityColor(amountPaise: number, maxPaise: number, isSpidey: boolean): string {
  if (amountPaise <= 0) return 'rgba(237, 232, 223, 0.05)';
  const ratio = maxPaise > 0 ? amountPaise / maxPaise : 0;
  if (isSpidey) {
    if (ratio < 0.25) return 'rgba(59, 130, 246, 0.36)';
    if (ratio < 0.5) return 'rgba(59, 130, 246, 0.72)';
    if (ratio < 0.78) return '#EF4444';
    return '#FF2E4C';
  }
  if (ratio < 0.25) return 'rgba(198, 255, 61, 0.28)';
  if (ratio < 0.5) return 'rgba(198, 255, 61, 0.58)';
  if (ratio < 0.78) return '#FFB020';
  return '#FF5A5F';
}

export function CalendarHeatmap({
  entries,
  startDate,
  endDate,
  theme = 'default',
}: CalendarHeatmapProps) {
  const isSpidey = theme === 'spiderman';
  const [hoveredCell, setHoveredCell] = useState<{ date: string; amountPaise: number } | null>(
    null
  );

  const { weeks, maxDayPaise } = useMemo(() => {
    const byDate = new Map<string, number>();
    for (const e of entries) {
      if (e.date < startDate || e.date > endDate) continue;
      byDate.set(e.date, (byDate.get(e.date) ?? 0) + e.amountPaise);
    }

    const dates = enumerateDateRange(startDate, endDate);
    let maxVal = 0;
    for (const d of dates) {
      const val = byDate.get(d) ?? 0;
      if (val > maxVal) maxVal = val;
    }

    if (dates.length === 0) {
      return { weeks: [], maxDayPaise: 0 };
    }

    // Pad back to Monday of startDate's week
    const startJs = parseLocalDate(startDate).getDay();
    const padStart = startJs === 0 ? 6 : startJs - 1;
    const gridStart = addDays(startDate, -padStart);

    // Pad forward to Sunday of endDate's week
    const endJs = parseLocalDate(endDate).getDay();
    const padEnd = endJs === 0 ? 0 : 7 - endJs;
    const gridEnd = addDays(endDate, padEnd);

    const allGridDates = enumerateDateRange(gridStart, gridEnd);
    const cols: { date: string; inRange: boolean; amountPaise: number }[][] = [];
    for (let i = 0; i < allGridDates.length; i += 7) {
      const slice = allGridDates.slice(i, i + 7).map((d) => ({
        date: d,
        inRange: d >= startDate && d <= endDate,
        amountPaise: byDate.get(d) ?? 0,
      }));
      cols.push(slice);
    }

    return { weeks: cols, maxDayPaise: maxVal };
  }, [entries, startDate, endDate]);

  return (
    <GlassCard className="p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="font-serif-display text-2xl sm:text-3xl text-[#EDE8DF]">
          Calendar Heatmap
        </h2>

        <div className="min-h-[34px] flex items-center">
          {hoveredCell && (
            <span className="rounded-full bg-[#0B0B10]/85 border border-[#EDE8DF]/14 px-3 py-1 font-mono-num text-xs text-[#EDE8DF]">
              {hoveredCell.date} ·{' '}
              <span className="text-[var(--accent)] font-semibold">
                {formatINR(hoveredCell.amountPaise)}
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Heatmap Matrix */}
      <div className="overflow-x-auto no-scrollbar pb-1">
        <div className="flex items-start gap-2.5 w-full">
          {/* Weekday labels */}
          <div className="grid grid-rows-7 gap-1.5 pr-1 text-[10px] font-mono-num text-[#8E92A4] select-none shrink-0">
            <span className="h-4 min-[1101px]:h-6 flex items-center">Mon</span>
            <span className="h-4 min-[1101px]:h-6 flex items-center opacity-0">Tue</span>
            <span className="h-4 min-[1101px]:h-6 flex items-center">Wed</span>
            <span className="h-4 min-[1101px]:h-6 flex items-center opacity-0">Thu</span>
            <span className="h-4 min-[1101px]:h-6 flex items-center">Fri</span>
            <span className="h-4 min-[1101px]:h-6 flex items-center opacity-0">Sat</span>
            <span className="h-4 min-[1101px]:h-6 flex items-center">Sun</span>
          </div>

          <div
            className="grid gap-1.5 flex-1 items-start"
            style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(16px, 28px))` }}
          >
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                {week.map((cell) => {
                  if (!cell.inRange) {
                    return <span key={cell.date} className="w-full h-4 min-[1101px]:h-6 rounded-[4px] opacity-0" />;
                  }
                  const bg = getIntensityColor(cell.amountPaise, maxDayPaise, isSpidey);
                  const isSelected = hoveredCell?.date === cell.date;
                  return (
                    <button
                      key={cell.date}
                      type="button"
                      onMouseEnter={() =>
                        setHoveredCell({ date: cell.date, amountPaise: cell.amountPaise })
                      }
                      onFocus={() =>
                        setHoveredCell({ date: cell.date, amountPaise: cell.amountPaise })
                      }
                      onClick={() =>
                        setHoveredCell({ date: cell.date, amountPaise: cell.amountPaise })
                      }
                      aria-label={`${cell.date}: ${formatINR(cell.amountPaise)}`}
                      className={`w-full h-4 min-[1101px]:h-6 rounded-[5px] transition-transform cursor-pointer ${
                        isSelected ? 'scale-110 ring-1 ring-[#EDE8DF]' : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: bg }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-between text-[11px] text-[#8E92A4] pt-1 border-t border-[#EDE8DF]/8">
        <span>Low</span>
        <div className="flex items-center gap-1.5">
          {(isSpidey
            ? [
                'rgba(237, 232, 223, 0.05)',
                'rgba(59, 130, 246, 0.36)',
                'rgba(59, 130, 246, 0.72)',
                '#EF4444',
                '#FF2E4C',
              ]
            : [
                'rgba(237, 232, 223, 0.05)',
                'rgba(198, 255, 61, 0.28)',
                'rgba(198, 255, 61, 0.58)',
                '#FFB020',
                '#FF5A5F',
              ]
          ).map((c, idx) => (
            <span
              key={idx}
              className="w-3.5 h-3.5 rounded-[3px] border border-[#EDE8DF]/10"
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
        <span>High</span>
      </div>
    </GlassCard>
  );
}
