import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  getDaysInMonth,
  getMonthKey,
  getTodayString,
  getYesterdayString,
  parseLocalDate,
} from '../../lib/format';

interface MiniCalendarProps {
  value: string; // YYYY-MM-DD
  onChange: (dateStr: string) => void;
  className?: string;
}

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export function MiniCalendar({ value, onChange, className = '' }: MiniCalendarProps) {
  const initialMonth = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? getMonthKey(value)
    : getMonthKey(getTodayString());
  const [viewMonthKey, setViewMonthKey] = useState(initialMonth);

  useEffect(() => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      setViewMonthKey(getMonthKey(value));
    }
  }, [value]);

  const todayStr = getTodayString();
  const yesterdayStr = getYesterdayString();

  const { title, cells } = useMemo(() => {
    const [y, m] = viewMonthKey.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const titleLabel = first.toLocaleDateString('en-IN', {
      month: 'long',
      year: 'numeric',
    });

    const daysInMonth = getDaysInMonth(y, m - 1);
    const firstJsDay = first.getDay(); // 0=Sun .. 6=Sat
    const leadingBlanks = firstJsDay === 0 ? 6 : firstJsDay - 1; // Monday-first

    const grid: (string | null)[] = [];
    for (let i = 0; i < leadingBlanks; i++) grid.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      grid.push(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    return { title: titleLabel, cells: grid };
  }, [viewMonthKey]);

  const stepMonth = (delta: number) => {
    const [y, m] = viewMonthKey.split('-').map(Number);
    const next = new Date(y, m - 1 + delta, 1);
    setViewMonthKey(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`);
  };

  return (
    <div
      className={`rounded-2xl bg-[#0B0B10]/95 border border-[#EDE8DF]/14 p-3 space-y-2.5 ${className}`}
    >
      {/* Month Header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => stepMonth(-1)}
          aria-label="Previous calendar month"
          className="w-8 h-8 rounded-full bg-[#161722] border border-[#EDE8DF]/10 flex items-center justify-center text-[#EDE8DF] hover:border-[var(--accent-border)] cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <span className="font-serif-display text-xl text-[#EDE8DF]">{title}</span>

        <button
          type="button"
          onClick={() => stepMonth(1)}
          aria-label="Next calendar month"
          className="w-8 h-8 rounded-full bg-[#161722] border border-[#EDE8DF]/10 flex items-center justify-center text-[#EDE8DF] hover:border-[var(--accent-border)] cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Weekday Labels */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((wd) => (
          <span key={wd} className="font-mono-num text-[10px] font-medium text-[#8E92A4] py-0.5">
            {wd}
          </span>
        ))}
      </div>

      {/* Day Numbers */}
      <div className="grid grid-cols-7 gap-1">
        {cells.map((dateStr, idx) => {
          if (!dateStr) return <span key={`blank-${idx}`} className="h-9" />;
          const dayNum = parseLocalDate(dateStr).getDate();
          const isSelected = dateStr === value;
          const isToday = dateStr === todayStr;

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onChange(dateStr)}
              aria-label={dateStr}
              aria-pressed={isSelected}
              className={`h-9 rounded-xl font-mono-num text-xs font-medium flex items-center justify-center transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-bold shadow-[0_0_16px_var(--accent-glow)]'
                  : isToday
                    ? 'bg-[#161722] text-[var(--accent)] border border-[var(--accent-border)] hover:bg-[#1E2030]'
                    : 'text-[#EDE8DF] hover:bg-[#EDE8DF]/10'
              }`}
            >
              {dayNum}
            </button>
          );
        })}
      </div>

      {/* Quick Jump */}
      <div className="flex items-center justify-between pt-2 border-t border-[#EDE8DF]/8 text-[11px]">
        <button
          type="button"
          onClick={() => {
            setViewMonthKey(getMonthKey(yesterdayStr));
            onChange(yesterdayStr);
          }}
          className="px-2.5 py-1 rounded-lg text-[#8E92A4] hover:text-[#EDE8DF] hover:bg-[#EDE8DF]/8 cursor-pointer"
        >
          Yesterday
        </button>
        <button
          type="button"
          onClick={() => {
            setViewMonthKey(getMonthKey(todayStr));
            onChange(todayStr);
          }}
          className="px-2.5 py-1 rounded-lg text-[var(--accent)] hover:bg-[var(--accent-soft)] font-medium cursor-pointer"
        >
          Jump to Today
        </button>
      </div>
    </div>
  );
}
