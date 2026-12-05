import { useEffect, useMemo, useState } from 'react';
import { CalendarRange } from 'lucide-react';
import { CalendarHeatmap } from '../components/analytics/CalendarHeatmap';
import { MonthCompareCard } from '../components/analytics/MonthCompareCard';
import { RankedSpendList } from '../components/analytics/RankedSpendList';
import { TrendsChart } from '../components/analytics/TrendsChart';
import { WeekdayAvgChart } from '../components/analytics/WeekdayAvgChart';
import { RarePurchasesToggle } from '../components/ui/RarePurchasesToggle';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import {
  calculateMonthComparison,
  calculateRankedSpend,
  calculateTrendSeries,
  calculateWeekdayAverages,
  type TrendGranularity,
} from '../lib/calculations';
import {
  addDays,
  formatINR,
  formatMonthTitle,
  getMonthBounds,
  getMonthKey,
  getPreviousMonthKey,
  getTodayString,
} from '../lib/format';
import type { AppTheme, BreakdownMode, Category, Entry, Group } from '../types/domain';

type RangePreset = 'selected-month' | '60d' | 'custom';

interface AnalyticsPageProps {
  entries: Entry[];
  categories: Category[];
  groups: Group[];
  selectedMonth: string;
  excludeLumpy: boolean;
  onToggleLumpy: () => void;
  theme?: AppTheme;
}

export function AnalyticsPage({
  entries,
  categories,
  groups,
  selectedMonth,
  excludeLumpy,
  onToggleLumpy,
  theme = 'default',
}: AnalyticsPageProps) {
  const todayStr = getTodayString();
  const currentMonthKey = getMonthKey(todayStr);
  const previousMonthKey = getPreviousMonthKey(selectedMonth);

  const [preset, setPreset] = useState<RangePreset>('selected-month');
  const [customStart, setCustomStart] = useState(addDays(todayStr, -29));
  const [customEnd, setCustomEnd] = useState(todayStr);
  const [granularity, setGranularity] = useState<TrendGranularity>('day');
  const [mode, setMode] = useState<BreakdownMode>('categories');

  // When the Month Wheel changes, lock Analytics onto the chosen month immediately
  useEffect(() => {
    setPreset('selected-month');
    setGranularity('day');
  }, [selectedMonth]);

  const selectedBounds = useMemo(() => getMonthBounds(selectedMonth), [selectedMonth]);

  const { startDate, endDate } = useMemo(() => {
    if (preset === 'selected-month') {
      const clampedEnd =
        selectedMonth === currentMonthKey && todayStr < selectedBounds.end
          ? todayStr
          : selectedBounds.end;
      return { startDate: selectedBounds.start, endDate: clampedEnd };
    }
    if (preset === '60d') {
      return { startDate: addDays(todayStr, -59), endDate: todayStr };
    }
    return customStart <= customEnd
      ? { startDate: customStart, endDate: customEnd }
      : { startDate: customEnd, endDate: customStart };
  }, [preset, selectedMonth, currentMonthKey, todayStr, selectedBounds, customStart, customEnd]);

  const rangeOptions = useMemo(
    () => [
      { value: 'selected-month' as const, label: formatMonthTitle(selectedMonth) },
      { value: '60d' as const, label: '60D' },
      { value: 'custom' as const, label: 'Custom' },
    ],
    [selectedMonth]
  );

  const lumpyCatIds = useMemo(
    () => new Set(categories.filter((c) => c.lumpy).map((c) => c.id)),
    [categories]
  );

  const analyticsEntries = useMemo(() => {
    if (!excludeLumpy) return entries;
    return entries.filter((e) => !lumpyCatIds.has(e.categoryId));
  }, [entries, excludeLumpy, lumpyCatIds]);

  const rangedEntries = useMemo(
    () => analyticsEntries.filter((e) => e.date >= startDate && e.date <= endDate),
    [analyticsEntries, startDate, endDate]
  );

  const rangedTotalPaise = useMemo(
    () => rangedEntries.reduce((s, e) => s + e.amountPaise, 0),
    [rangedEntries]
  );

  const hiddenLumpyPaise = useMemo(() => {
    if (!excludeLumpy) return 0;
    return entries
      .filter((e) => e.date >= startDate && e.date <= endDate && lumpyCatIds.has(e.categoryId))
      .reduce((s, e) => s + e.amountPaise, 0);
  }, [entries, excludeLumpy, startDate, endDate, lumpyCatIds]);

  const trendSeries = useMemo(
    () => calculateTrendSeries(rangedEntries, startDate, endDate, granularity),
    [rangedEntries, startDate, endDate, granularity]
  );

  const weekdayAverages = useMemo(
    () => calculateWeekdayAverages(rangedEntries, startDate, endDate),
    [rangedEntries, startDate, endDate]
  );

  const monthComparison = useMemo(
    () =>
      calculateMonthComparison(
        analyticsEntries,
        categories,
        groups,
        selectedMonth,
        previousMonthKey,
        mode
      ),
    [analyticsEntries, categories, groups, selectedMonth, previousMonthKey, mode]
  );

  const rankedItems = useMemo(
    () => calculateRankedSpend(rangedEntries, categories, groups, mode),
    [rangedEntries, categories, groups, mode]
  );

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col min-[900px]:flex-row min-[900px]:items-end justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="font-serif-display text-4xl sm:text-5xl text-[#EDE8DF]">Analytics</h1>
            <span className="font-mono-num text-sm text-[var(--accent)]">
              {formatINR(rangedTotalPaise)} in range
            </span>
            {hiddenLumpyPaise > 0 && (
              <span className="font-mono-num text-xs text-[#A78BFA]">
                (+{formatINR(hiddenLumpyPaise)} rare purchases hidden)
              </span>
            )}
          </div>

          <div className="flex flex-nowrap sm:flex-wrap items-center justify-between min-[900px]:justify-end gap-1.5 sm:gap-2.5">
            <SegmentedControl
              layoutId="analytics-breakdown-mode"
              size="sm"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'categories', label: 'Categories' },
                { value: 'groups', label: 'Groups' },
              ]}
            />

            <RarePurchasesToggle
              excluded={excludeLumpy}
              onToggle={onToggleLumpy}
              layoutId="analytics-rare-toggle"
            />
          </div>
        </div>

        {/* Date-Range Presets + Custom Picker */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="overflow-x-auto no-scrollbar max-w-full">
            <SegmentedControl
              layoutId="analytics-date-preset"
              size="sm"
              value={preset}
              onChange={(p) => {
                setPreset(p);
                if (p === 'selected-month') {
                  setGranularity('day');
                } else if (p === '60d') {
                  setGranularity('week');
                }
              }}
              options={rangeOptions}
            />
          </div>

          {preset === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-[#12121A]/90 border border-[#EDE8DF]/10 px-3 py-1.5">
              <CalendarRange className="w-4 h-4 text-[var(--accent)]" />
              <input
                id="analytics-custom-start"
                name="customStart"
                type="date"
                value={customStart}
                onChange={(e) => e.target.value && setCustomStart(e.target.value)}
                aria-label="Start date"
                className="min-h-[36px] bg-transparent text-xs font-mono-num text-[#EDE8DF] focus:outline-none"
              />
              <span className="text-xs text-[#8E92A4]">→</span>
              <input
                id="analytics-custom-end"
                name="customEnd"
                type="date"
                value={customEnd}
                onChange={(e) => e.target.value && setCustomEnd(e.target.value)}
                aria-label="End date"
                className="min-h-[36px] bg-transparent text-xs font-mono-num text-[#EDE8DF] focus:outline-none"
              />
            </div>
          )}
        </div>
      </div>

      {/* Main Analytics Bento */}
      <div className="grid grid-cols-12 gap-4 sm:gap-5 items-stretch">
        <div className="col-span-12 min-[1101px]:col-span-8 flex">
          <div className="w-full flex flex-col [&>*]:flex-1">
            <TrendsChart
              data={trendSeries}
              granularity={granularity}
              onChangeGranularity={setGranularity}
              theme={theme}
            />
          </div>
        </div>

        <div className="col-span-12 min-[1101px]:col-span-4 flex">
          <div className="w-full flex flex-col [&>*]:flex-1">
            <MonthCompareCard comparison={monthComparison} theme={theme} />
          </div>
        </div>

        <div className="col-span-12 min-[700px]:col-span-6 flex">
          <div className="w-full flex flex-col [&>*]:flex-1">
            <CalendarHeatmap
              entries={analyticsEntries}
              startDate={startDate}
              endDate={endDate}
              theme={theme}
            />
          </div>
        </div>

        <div className="col-span-12 min-[700px]:col-span-6 flex">
          <div className="w-full flex flex-col [&>*]:flex-1">
            <WeekdayAvgChart data={weekdayAverages} theme={theme} />
          </div>
        </div>

        <div className="col-span-12">
          <RankedSpendList items={rankedItems} mode={mode} totalPaise={rangedTotalPaise} theme={theme} />
        </div>
      </div>
    </div>
  );
}
