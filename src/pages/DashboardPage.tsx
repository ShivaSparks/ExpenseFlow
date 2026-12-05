import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { BudgetRingCard } from '../components/dashboard/BudgetRingCard';
import { PaceCard } from '../components/dashboard/PaceCard';
import { TopLeakCard } from '../components/dashboard/TopLeakCard';
import { WeekStripCard } from '../components/dashboard/WeekStripCard';
import { ZomatoVsJavaCard } from '../components/dashboard/ZomatoVsJavaCard';
import { RarePurchasesToggle } from '../components/ui/RarePurchasesToggle';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { useDramaticText } from '../components/layout/PanicEasterEgg';
import { expenseRepository } from '../data/repositoryClient';
import {
  DEFAULT_DUEL_CONFIG,
  buildDashboardStatusSentence,
  calculateDuelSummary,
  calculateMonthMetrics,
  calculateTopLeak,
  calculateWeekStrip,
  resolveMonthBudget,
} from '../lib/calculations';
import {
  formatMonthTitle,
  getMonthBounds,
  getMonthKey,
  getTodayString,
} from '../lib/format';
import type {
  AppTheme,
  BreakdownMode,
  BudgetConfig,
  Category,
  DuelConfig,
  Entry,
  Group,
  UserProfile,
} from '../types/domain';

interface DashboardPageProps {
  profile: UserProfile;
  entries: Entry[];
  categories: Category[];
  groups: Group[];
  budgetConfig: BudgetConfig;
  selectedMonth: string;
  excludeLumpy: boolean;
  onToggleLumpy: () => void;
  dramaticMode?: boolean;
  theme?: AppTheme;
  onSaveDuel?: (nextDuel: DuelConfig) => void;
}

function getTimeGreeting(now: Date): string {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return 'Morning';
  if (hour >= 12 && hour < 17) return 'Afternoon';
  if (hour >= 17 && hour < 22) return 'Evening';
  return 'Late night';
}

export function DashboardPage({
  profile,
  entries,
  categories,
  groups,
  budgetConfig,
  selectedMonth,
  excludeLumpy,
  onToggleLumpy,
  dramaticMode = false,
  theme = 'default',
  onSaveDuel,
}: DashboardPageProps) {
  const [mode, setMode] = useState<BreakdownMode>('categories');

  const now = new Date();
  const todayStr = getTodayString(now);
  const currentMonthKey = getMonthKey(todayStr);
  const isCurrentMonth = selectedMonth === currentMonthKey;

  const monthEntries = useMemo(
    () => entries.filter((e) => getMonthKey(e.date) === selectedMonth),
    [entries, selectedMonth]
  );

  const resolvedBudget = useMemo(
    () => resolveMonthBudget(budgetConfig, selectedMonth),
    [budgetConfig, selectedMonth]
  );

  const metrics = useMemo(
    () =>
      calculateMonthMetrics({
        entries,
        categories,
        monthKey: selectedMonth,
        monthlyBudgetPaise: resolvedBudget.monthlyBudgetPaise,
        excludeLumpy,
        now,
      }),
    [entries, categories, selectedMonth, resolvedBudget.monthlyBudgetPaise, excludeLumpy, now]
  );

  const topLeak = useMemo(
    () => calculateTopLeak(monthEntries, categories, groups, mode),
    [monthEntries, categories, groups, mode]
  );

  const duelConfig = budgetConfig.duelsByMonth?.[selectedMonth] ?? DEFAULT_DUEL_CONFIG;

  const duel = useMemo(
    () => calculateDuelSummary(monthEntries, categories, groups, duelConfig),
    [monthEntries, categories, groups, duelConfig]
  );

  const weekReferenceDate = useMemo(() => {
    if (isCurrentMonth) return todayStr;
    return getMonthBounds(selectedMonth).end;
  }, [isCurrentMonth, todayStr, selectedMonth]);

  const weekDays = useMemo(
    () => calculateWeekStrip(monthEntries, weekReferenceDate),
    [monthEntries, weekReferenceDate]
  );

  const statusSentence = useMemo(
    () => buildDashboardStatusSentence(metrics, topLeak),
    [metrics, topLeak]
  );

  const normalDayText = `Day ${metrics.daysElapsed} of ${metrics.daysInMonth}`;
  const normalMonthText = formatMonthTitle(selectedMonth);
  const normalGreeting = `${getTimeGreeting(now)}, ${profile.name}`;

  const dramaticDay = useDramaticText(normalDayText, 'Day 99 of 31', dramaticMode, 150, 55);
  const dramaticMonth = useDramaticText(normalMonthText, 'BANKRUPTCY ERA', dramaticMode, 350, 55);
  const dramaticGreeting = useDramaticText(
    normalGreeting,
    `Uh oh, ${profile.name}...`,
    dramaticMode,
    650,
    65
  );
  const dramaticStatus = useDramaticText(
    statusSentence,
    'Your wallet has left the chat. Gravity failing...',
    dramaticMode,
    1350,
    38
  );

  return (
    <div className="space-y-6">
      {/* Editorial Greeting Header */}
      <div
        data-fall="header"
        className="flex flex-col min-[900px]:flex-row min-[900px]:items-end justify-between gap-4"
      >
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDE8DF]/6 border border-[#EDE8DF]/12 px-3 py-1 font-mono-num text-[11px] font-medium text-[#EDE8DF] transition-colors duration-700">
              {dramaticDay.text}
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)] transition-colors duration-700">
              {dramaticMonth.text}
            </span>
          </div>

          <h1 className="font-serif-display text-4xl sm:text-5xl text-[#EDE8DF] leading-[1.02] min-h-[1.05em]">
            {dramaticGreeting.text}
            {dramaticGreeting.typing && (
              <span className="inline-block w-[2px] h-[0.85em] bg-[#FF5A5F] ml-1 align-middle animate-pulse" />
            )}
          </h1>

          <p className="text-sm sm:text-base text-[#8E92A4] leading-relaxed min-h-[1.5em]">
            {dramaticStatus.text}
            {dramaticStatus.typing && (
              <span className="inline-block w-[2px] h-[0.95em] bg-[#FF5A5F] ml-1 align-middle animate-pulse" />
            )}
          </p>
        </div>

        {/* Read-only View Toggles */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <SegmentedControl
            layoutId="dashboard-breakdown-mode"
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
            layoutId="dashboard-rare-toggle"
          />
        </div>
      </div>

      {/* Asymmetric 12-Column Bento Grid flowing sequentially from the wheel */}
      <div className="grid grid-cols-12 gap-4 sm:gap-5 items-stretch">
        {/* Row 1 Left: Hero Budget Ring + Month Total */}
        <motion.div
          initial={{ opacity: 0, y: -12, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.28, delay: 0.02, ease: 'easeOut' }}
          className="col-span-12 min-[1101px]:col-span-7 flex origin-top"
        >
          <div className="w-full flex flex-col [&>*]:flex-1">
            <BudgetRingCard metrics={metrics} excludeLumpy={excludeLumpy} theme={theme} />
          </div>
        </motion.div>

        {/* Row 1 Right: Stacked Pace Projection & Top Leak */}
        <motion.div
          initial={{ opacity: 0, y: -10, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.28, delay: 0.06, ease: 'easeOut' }}
          className="col-span-12 min-[1101px]:col-span-5 grid grid-cols-1 min-[700px]:grid-cols-2 min-[1101px]:grid-cols-1 gap-4 sm:gap-5 origin-top"
        >
          <PaceCard metrics={metrics} theme={theme} />
          <TopLeakCard topLeak={topLeak} mode={mode} theme={theme} />
        </motion.div>

        {/* Row 2 Left: Customizable Duel (Per-Month) */}
        <motion.div
          initial={{ opacity: 0, y: -10, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.28, delay: 0.1, ease: 'easeOut' }}
          className="col-span-12 min-[700px]:col-span-6 min-[1101px]:col-span-5 flex origin-top"
        >
          <div className="w-full flex flex-col [&>*]:flex-1">
            <ZomatoVsJavaCard
              duel={duel}
              duelConfig={duelConfig}
              monthLabel={formatMonthTitle(selectedMonth)}
              categories={categories}
              groups={groups}
              theme={theme}
              onSaveConfig={(nextDuel) => {
                if (onSaveDuel) {
                  onSaveDuel(nextDuel);
                  return;
                }
                void expenseRepository.updateBudgetConfig({
                  duelsByMonth: {
                    ...(budgetConfig.duelsByMonth ?? {}),
                    [selectedMonth]: nextDuel,
                  },
                });
              }}
            />
          </div>
        </motion.div>

        {/* Row 2 Right: This Week Strip */}
        <motion.div
          initial={{ opacity: 0, y: -10, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.28, delay: 0.14, ease: 'easeOut' }}
          className="col-span-12 min-[700px]:col-span-6 min-[1101px]:col-span-7 flex origin-top"
        >
          <div className="w-full flex flex-col [&>*]:flex-1">
            <WeekStripCard
              days={weekDays}
              theme={theme}
              title={
                isCurrentMonth
                  ? 'This Week · Mon–Sun'
                  : `Final Week · ${formatMonthTitle(selectedMonth)}`
              }
            />
          </div>
        </motion.div>
      </div>
    </div>
  );
}
