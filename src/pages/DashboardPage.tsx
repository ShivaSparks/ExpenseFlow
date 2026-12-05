import { useCallback, useMemo, useState } from 'react';
import { BudgetRingCard } from '../components/dashboard/BudgetRingCard';
import { PaceCard } from '../components/dashboard/PaceCard';
import { TopLeakCard } from '../components/dashboard/TopLeakCard';
import { WeekStripCard } from '../components/dashboard/WeekStripCard';
import { ZomatoVsJavaCard } from '../components/dashboard/ZomatoVsJavaCard';
import { RarePurchasesToggle } from '../components/ui/RarePurchasesToggle';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { WaveStage } from '../components/ui/WaveStage';
import { useDramaticText } from '../components/layout/PanicEasterEgg';
import { useMonthWave } from '../hooks/useMonthWave';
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
  mobileWaveEnabled?: boolean;
  waveVelocity?: number;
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
  mobileWaveEnabled = false,
  waveVelocity = 0.45,
}: DashboardPageProps) {
  const [mode, setMode] = useState<BreakdownMode>('categories');

  const wave = useMonthWave({
    targetMonth: selectedMonth,
    velocity: waveVelocity,
    enabled: mobileWaveEnabled,
  });

  const now = new Date();
  const todayStr = getTodayString(now);
  const currentMonthKey = getMonthKey(todayStr);

  // Index entries by YYYY-MM once when entries change so stage switches do zero array scans
  const entriesByMonth = useMemo(() => {
    const map = new Map<string, Entry[]>();
    for (const e of entries) {
      const mk = getMonthKey(e.date);
      const list = map.get(mk);
      if (list) list.push(e);
      else map.set(mk, [e]);
    }
    return map;
  }, [entries]);

  // Memoize per-month snapshots across wave stages so stage transitions reuse exact object refs
  const snapshotCache = useMemo(
    () =>
      new Map<
        string,
        {
          metrics: ReturnType<typeof calculateMonthMetrics>;
          topLeak: ReturnType<typeof calculateTopLeak>;
          duelConfig: DuelConfig;
          duel: ReturnType<typeof calculateDuelSummary>;
          weekDays: ReturnType<typeof calculateWeekStrip>;
          statusSentence: string;
          isCurrentMonth: boolean;
        }
      >(),
    [entriesByMonth, categories, groups, budgetConfig, excludeLumpy, mode, currentMonthKey, todayStr]
  );

  const getSnapshot = useCallback(
    (mk: string) => {
      const cached = snapshotCache.get(mk);
      if (cached) return cached;

      const monthEntries = entriesByMonth.get(mk) ?? [];
      const resolvedBudget = resolveMonthBudget(budgetConfig, mk);
      const metrics = calculateMonthMetrics({
        entries: monthEntries,
        categories,
        monthKey: mk,
        monthlyBudgetPaise: resolvedBudget.monthlyBudgetPaise,
        excludeLumpy,
        now,
      });
      const topLeak = calculateTopLeak(monthEntries, categories, groups, mode);
      const duelConfig = budgetConfig.duelsByMonth?.[mk] ?? DEFAULT_DUEL_CONFIG;
      const duel = calculateDuelSummary(monthEntries, categories, groups, duelConfig);
      const isCurrent = mk === currentMonthKey;
      const weekRefDate = isCurrent ? todayStr : getMonthBounds(mk).end;
      const weekDays = calculateWeekStrip(monthEntries, weekRefDate);
      const statusSentence = buildDashboardStatusSentence(metrics, topLeak);

      const snap = {
        metrics,
        topLeak,
        duelConfig,
        duel,
        weekDays,
        statusSentence,
        isCurrentMonth: isCurrent,
      };
      snapshotCache.set(mk, snap);
      return snap;
    },
    [snapshotCache, entriesByMonth, budgetConfig, categories, groups, excludeLumpy, mode, currentMonthKey, todayStr]
  );

  const greetingMonth = wave.stageMonths.greeting;
  const greetingSnap = getSnapshot(greetingMonth);
  const budgetSnap = getSnapshot(wave.stageMonths.budgetRing);
  const paceSnap = getSnapshot(wave.stageMonths.paceCard);
  const topLeakSnap = getSnapshot(wave.stageMonths.topLeakCard);
  const duelMonth = wave.stageMonths.duelCard;
  const duelSnap = getSnapshot(duelMonth);
  const weekMonth = wave.stageMonths.weekCard;
  const weekSnap = getSnapshot(weekMonth);

  const handleSaveDuelConfig = useCallback(
    (nextDuel: DuelConfig) => {
      if (onSaveDuel) {
        onSaveDuel(nextDuel);
        return;
      }
      void expenseRepository.updateBudgetConfig({
        duelsByMonth: {
          ...(budgetConfig.duelsByMonth ?? {}),
          [duelMonth]: nextDuel,
        },
      });
    },
    [onSaveDuel, budgetConfig.duelsByMonth, duelMonth]
  );

  const normalDayText = `Day ${greetingSnap.metrics.daysElapsed} of ${greetingSnap.metrics.daysInMonth}`;
  const normalMonthText = formatMonthTitle(greetingMonth);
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
    greetingSnap.statusSentence,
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
        <WaveStage
          pulse={wave.stagePulses.greeting}
          leanDir={wave.leanDir}
          strength={wave.strength}
          reducedMotion={wave.reducedMotion}
          className="space-y-2 max-w-2xl"
        >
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
        </WaveStage>

        {/* Read-only View Toggles */}
        <WaveStage
          pulse={wave.stagePulses.toggles}
          leanDir={wave.leanDir}
          strength={wave.strength}
          reducedMotion={wave.reducedMotion}
          className="flex flex-nowrap sm:flex-wrap items-center justify-between min-[900px]:justify-end gap-1.5 sm:gap-2.5 shrink-0"
        >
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
        </WaveStage>
      </div>

      {/* Asymmetric 12-Column Bento Grid */}
      <div className="grid grid-cols-12 gap-4 sm:gap-5 items-stretch">
        {/* Row 1 Left: Hero Budget Ring + Month Total */}
        <div className="col-span-12 min-[1101px]:col-span-7 flex">
          <WaveStage
            pulse={wave.stagePulses.budgetRing}
            leanDir={wave.leanDir}
            strength={wave.strength}
            reducedMotion={wave.reducedMotion}
            className="w-full flex flex-col [&>*]:flex-1"
          >
            <BudgetRingCard
              metrics={budgetSnap.metrics}
              excludeLumpy={excludeLumpy}
              theme={theme}
            />
          </WaveStage>
        </div>

        {/* Row 1 Right: Stacked Pace Projection & Top Leak */}
        <div className="col-span-12 min-[1101px]:col-span-5 grid grid-cols-1 min-[700px]:grid-cols-2 min-[1101px]:grid-cols-1 gap-4 sm:gap-5">
          <WaveStage
            pulse={wave.stagePulses.paceCard}
            leanDir={wave.leanDir}
            strength={wave.strength}
            reducedMotion={wave.reducedMotion}
            className="flex flex-col [&>*]:flex-1"
          >
            <PaceCard metrics={paceSnap.metrics} theme={theme} />
          </WaveStage>

          <WaveStage
            pulse={wave.stagePulses.topLeakCard}
            leanDir={wave.leanDir}
            strength={wave.strength}
            reducedMotion={wave.reducedMotion}
            className="flex flex-col [&>*]:flex-1"
          >
            <TopLeakCard topLeak={topLeakSnap.topLeak} mode={mode} theme={theme} />
          </WaveStage>
        </div>

        {/* Row 2 Left: Customizable Duel (Per-Month) */}
        <div className="col-span-12 min-[700px]:col-span-6 min-[1101px]:col-span-5 flex">
          <WaveStage
            pulse={wave.stagePulses.duelCard}
            leanDir={wave.leanDir}
            strength={wave.strength}
            reducedMotion={wave.reducedMotion}
            className="w-full flex flex-col [&>*]:flex-1"
          >
            <ZomatoVsJavaCard
              duel={duelSnap.duel}
              duelConfig={duelSnap.duelConfig}
              monthLabel={formatMonthTitle(duelMonth)}
              categories={categories}
              groups={groups}
              theme={theme}
              onSaveConfig={handleSaveDuelConfig}
            />
          </WaveStage>
        </div>

        {/* Row 2 Right: This Week Strip */}
        <div className="col-span-12 min-[700px]:col-span-6 min-[1101px]:col-span-7 flex">
          <WaveStage
            pulse={wave.stagePulses.weekCard}
            leanDir={wave.leanDir}
            strength={wave.strength}
            reducedMotion={wave.reducedMotion}
            className="w-full flex flex-col [&>*]:flex-1"
          >
            <WeekStripCard
              days={weekSnap.weekDays}
              theme={theme}
              title={
                weekSnap.isCurrentMonth
                  ? 'This Week · Mon–Sun'
                  : `Final Week · ${formatMonthTitle(weekMonth)}`
              }
            />
          </WaveStage>
        </div>
      </div>
    </div>
  );
}
