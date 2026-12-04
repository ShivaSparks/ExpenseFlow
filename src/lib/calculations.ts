import {
  addDays,
  enumerateDateRange,
  formatINR,
  getDaysElapsedInMonth,
  getDaysInMonth,
  getMonthKey,
  parseLocalDate,
} from './format';
import type {
  BreakdownMode,
  BudgetConfig,
  BudgetStatus,
  Category,
  CategoryIconName,
  DuelConfig,
  Entry,
  Group,
  MonthMetrics,
  RankedItem,
  WeekdayAveragePoint,
} from '../types/domain';

export const DEFAULT_MONTHLY_BUDGET_PAISE = 1000000; // ₹10,000

export function resolveMonthBudget(
  config: BudgetConfig,
  monthKey: string
): {
  monthlyBudgetPaise: number;
  groupBudgetsPaise: Record<string, number>;
  isCustomMonthly: boolean;
} {
  const customMonthly = config.monthlyBudgetsByMonth?.[monthKey];
  const hasCustomMonthly = typeof customMonthly === 'number' && customMonthly > 0;
  return {
    monthlyBudgetPaise: hasCustomMonthly
      ? customMonthly
      : config.monthlyBudgetPaise || DEFAULT_MONTHLY_BUDGET_PAISE,
    groupBudgetsPaise: config.groupBudgetsByMonth?.[monthKey] ?? {},
    isCustomMonthly: hasCustomMonthly,
  };
}

export const FALLBACK_GROUP_ID = 'group-other';

const CATEGORY_FALLBACK_COLORS: Record<string, string> = {
  'cat-java': '#C6FF3D',
  'cat-zomato': '#FF5A5F',
  'cat-vending': '#A3E635',
  'cat-bus': '#38BDF8',
  'cat-auto': '#60A5FA',
  'cat-outing': '#FB923C',
  'cat-exam': '#A78BFA',
  'cat-misc': '#94A3B8',
};

export function resolveBudgetStatus(
  spentPaise: number,
  projectedPaise: number,
  monthlyBudgetPaise: number
): BudgetStatus {
  if (monthlyBudgetPaise <= 0) {
    return spentPaise > 0 ? 'coral' : 'lime';
  }
  // Red (coral) only after 90% of monthly budget is spent
  if (spentPaise * 100 > monthlyBudgetPaise * 90) {
    return 'coral';
  }
  if (projectedPaise > monthlyBudgetPaise) {
    return 'amber';
  }
  return 'lime';
}

export interface CalculateMonthMetricsInput {
  entries: Entry[];
  categories: Category[];
  monthKey: string;
  monthlyBudgetPaise: number;
  excludeLumpy?: boolean;
  now?: Date;
}

export function calculateMonthMetrics({
  entries,
  categories,
  monthKey,
  monthlyBudgetPaise,
  excludeLumpy = true,
  now = new Date(),
}: CalculateMonthMetricsInput): MonthMetrics {
  const [y, m] = monthKey.split('-').map(Number);
  const daysInMonth = getDaysInMonth(y, m - 1);
  const daysElapsed = getDaysElapsedInMonth(monthKey, now);
  const catMap = new Map(categories.map((c) => [c.id, c]));

  let spentPaise = 0;
  let rawLumpySpentPaise = 0;

  for (const entry of entries) {
    if (getMonthKey(entry.date) !== monthKey) continue;
    spentPaise += entry.amountPaise;
    const cat = catMap.get(entry.categoryId);
    if (cat?.lumpy) {
      rawLumpySpentPaise += entry.amountPaise;
    }
  }

  const effectiveLumpySpentPaise = excludeLumpy ? rawLumpySpentPaise : 0;
  const variableSpentPaise = spentPaise - effectiveLumpySpentPaise;
  const dailyAvgPaise = daysElapsed > 0 ? variableSpentPaise / daysElapsed : 0;
  const projectedPaise = Math.round(dailyAvgPaise * daysInMonth + effectiveLumpySpentPaise);
  const dailyLimitPaise = daysInMonth > 0 ? (monthlyBudgetPaise - effectiveLumpySpentPaise) / daysInMonth : 0;
  const ringFill = monthlyBudgetPaise > 0 ? spentPaise / monthlyBudgetPaise : 0;
  const status = resolveBudgetStatus(spentPaise, projectedPaise, monthlyBudgetPaise);
  const paceDeltaPaise = projectedPaise - monthlyBudgetPaise;

  return {
    monthKey,
    daysInMonth,
    daysElapsed,
    spentPaise,
    rawLumpySpentPaise,
    effectiveLumpySpentPaise,
    dailyAvgPaise,
    projectedPaise,
    dailyLimitPaise,
    monthlyBudgetPaise,
    ringFill,
    status,
    paceDeltaPaise,
  };
}

export function calculateRankedSpend(
  entries: Entry[],
  categories: Category[],
  groups: Group[],
  mode: BreakdownMode,
  fallbackGroupId: string = FALLBACK_GROUP_ID
): RankedItem[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const groupMap = new Map(groups.map((g) => [g.id, g]));
  const fallbackGroup = groupMap.get(fallbackGroupId) ?? {
    id: fallbackGroupId,
    name: 'Other',
    color: '#94A3B8',
  };

  let totalPaise = 0;
  const buckets = new Map<string, RankedItem>();

  for (const entry of entries) {
    totalPaise += entry.amountPaise;
    const cat = catMap.get(entry.categoryId);

    if (mode === 'categories') {
      const key = cat?.id ?? entry.categoryId;
      const group = cat ? groupMap.get(cat.groupId) ?? fallbackGroup : fallbackGroup;
      const existing = buckets.get(key);
      if (existing) {
        existing.amountPaise += entry.amountPaise;
        existing.count += 1;
      } else {
        buckets.set(key, {
          id: key,
          name: cat?.name ?? 'Unknown',
          color: CATEGORY_FALLBACK_COLORS[key] ?? group.color,
          icon: cat?.icon ?? 'tag',
          lumpy: cat?.lumpy ?? false,
          amountPaise: entry.amountPaise,
          count: 1,
          share: 0,
        });
      }
    } else {
      const resolvedGroup = cat ? groupMap.get(cat.groupId) ?? fallbackGroup : fallbackGroup;
      const existing = buckets.get(resolvedGroup.id);
      if (existing) {
        existing.amountPaise += entry.amountPaise;
        existing.count += 1;
      } else {
        buckets.set(resolvedGroup.id, {
          id: resolvedGroup.id,
          name: resolvedGroup.name,
          color: resolvedGroup.color,
          amountPaise: entry.amountPaise,
          count: 1,
          share: 0,
        });
      }
    }
  }

  const list = Array.from(buckets.values()).map((item) => ({
    ...item,
    share: totalPaise > 0 ? item.amountPaise / totalPaise : 0,
  }));

  list.sort((a, b) => b.amountPaise - a.amountPaise);
  return list;
}

export function calculateTopLeak(
  entries: Entry[],
  categories: Category[],
  groups: Group[],
  mode: BreakdownMode
): RankedItem | null {
  const ranked = calculateRankedSpend(entries, categories, groups, mode);
  return ranked.length > 0 ? ranked[0] : null;
}

const WEEKDAY_META: { order: number; jsDay: number; label: string }[] = [
  { order: 0, jsDay: 1, label: 'Mon' },
  { order: 1, jsDay: 2, label: 'Tue' },
  { order: 2, jsDay: 3, label: 'Wed' },
  { order: 3, jsDay: 4, label: 'Thu' },
  { order: 4, jsDay: 5, label: 'Fri' },
  { order: 5, jsDay: 6, label: 'Sat' },
  { order: 6, jsDay: 0, label: 'Sun' },
];

/**
 * Weekday chart = total per weekday / number of that weekday in [startDate, endDate].
 */
export function calculateWeekdayAverages(
  entries: Entry[],
  startDate: string,
  endDate: string
): WeekdayAveragePoint[] {
  const allDates = enumerateDateRange(startDate, endDate);
  const occurrenceByJsDay = new Map<number, number>();
  const totalByJsDay = new Map<number, number>();

  for (const meta of WEEKDAY_META) {
    occurrenceByJsDay.set(meta.jsDay, 0);
    totalByJsDay.set(meta.jsDay, 0);
  }

  for (const dateStr of allDates) {
    const jsDay = parseLocalDate(dateStr).getDay();
    occurrenceByJsDay.set(jsDay, (occurrenceByJsDay.get(jsDay) ?? 0) + 1);
  }

  for (const entry of entries) {
    if (entry.date < startDate || entry.date > endDate) continue;
    const jsDay = parseLocalDate(entry.date).getDay();
    totalByJsDay.set(jsDay, (totalByJsDay.get(jsDay) ?? 0) + entry.amountPaise);
  }

  return WEEKDAY_META.map((meta) => {
    const occurrences = occurrenceByJsDay.get(meta.jsDay) ?? 0;
    const totalPaise = totalByJsDay.get(meta.jsDay) ?? 0;
    const avgPaise = occurrences > 0 ? Math.round(totalPaise / occurrences) : 0;
    return {
      order: meta.order,
      jsDay: meta.jsDay,
      label: meta.label,
      totalPaise,
      occurrences,
      avgPaise,
    };
  });
}

export interface ZomatoVsJavaSummary {
  zomatoPaise: number;
  zomatoCount: number;
  javaPaise: number;
  javaCount: number;
  totalPaise: number;
  zomatoShare: number;
  javaShare: number;
}

export function calculateZomatoVsJava(entries: Entry[], categories: Category[]): ZomatoVsJavaSummary {
  const zomatoIds = new Set(
    categories.filter((c) => c.id === 'cat-zomato' || c.name.toLowerCase() === 'zomato').map((c) => c.id)
  );
  const javaIds = new Set(
    categories.filter((c) => c.id === 'cat-java' || c.name.toLowerCase() === 'java').map((c) => c.id)
  );

  let zomatoPaise = 0;
  let zomatoCount = 0;
  let javaPaise = 0;
  let javaCount = 0;

  for (const e of entries) {
    if (zomatoIds.has(e.categoryId)) {
      zomatoPaise += e.amountPaise;
      zomatoCount += 1;
    } else if (javaIds.has(e.categoryId)) {
      javaPaise += e.amountPaise;
      javaCount += 1;
    }
  }

  const totalPaise = zomatoPaise + javaPaise;
  return {
    zomatoPaise,
    zomatoCount,
    javaPaise,
    javaCount,
    totalPaise,
    zomatoShare: totalPaise > 0 ? zomatoPaise / totalPaise : 0.5,
    javaShare: totalPaise > 0 ? javaPaise / totalPaise : 0.5,
  };
}

export interface DuelSummary {
  title: string;
  leftName: string;
  leftColor: string;
  leftIcon?: CategoryIconName;
  leftPaise: number;
  leftCount: number;
  rightName: string;
  rightColor: string;
  rightIcon?: CategoryIconName;
  rightPaise: number;
  rightCount: number;
  totalPaise: number;
  leftShare: number;
  rightShare: number;
}

export const DEFAULT_DUEL_CONFIG: DuelConfig = {
  title: 'Campus Duel',
  targetType: 'categories',
  leftId: 'cat-zomato',
  rightId: 'cat-java',
};

export function calculateDuelSummary(
  entries: Entry[],
  categories: Category[],
  groups: Group[],
  duel: DuelConfig = DEFAULT_DUEL_CONFIG
): DuelSummary {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const groupMap = new Map(groups.map((g) => [g.id, g]));

  let leftName = 'Side A';
  let leftColor = '#FF5A5F';
  let leftIcon: CategoryIconName | undefined;
  let rightName = 'Side B';
  let rightColor = '#C6FF3D';
  let rightIcon: CategoryIconName | undefined;

  let leftPaise = 0;
  let leftCount = 0;
  let rightPaise = 0;
  let rightCount = 0;

  if (duel.targetType === 'groups') {
    const lg = groupMap.get(duel.leftId);
    const rg = groupMap.get(duel.rightId);
    leftName = lg?.name ?? 'Group A';
    leftColor = lg?.color ?? '#FF5A5F';
    rightName = rg?.name ?? 'Group B';
    rightColor = rg?.color ?? '#C6FF3D';

    for (const e of entries) {
      const cat = catMap.get(e.categoryId);
      const gId = cat?.groupId ?? FALLBACK_GROUP_ID;
      if (gId === duel.leftId) {
        leftPaise += e.amountPaise;
        leftCount += 1;
      } else if (gId === duel.rightId) {
        rightPaise += e.amountPaise;
        rightCount += 1;
      }
    }
  } else {
    const lc = catMap.get(duel.leftId);
    const rc = catMap.get(duel.rightId);
    leftName = lc?.name ?? 'Category A';
    leftIcon = lc?.icon ?? 'utensils';
    leftColor =
      CATEGORY_FALLBACK_COLORS[duel.leftId] ??
      (lc ? groupMap.get(lc.groupId)?.color : undefined) ??
      '#FF5A5F';

    rightName = rc?.name ?? 'Category B';
    rightIcon = rc?.icon ?? 'coffee';
    rightColor =
      CATEGORY_FALLBACK_COLORS[duel.rightId] ??
      (rc ? groupMap.get(rc.groupId)?.color : undefined) ??
      '#C6FF3D';

    for (const e of entries) {
      if (e.categoryId === duel.leftId) {
        leftPaise += e.amountPaise;
        leftCount += 1;
      } else if (e.categoryId === duel.rightId) {
        rightPaise += e.amountPaise;
        rightCount += 1;
      }
    }
  }

  const totalPaise = leftPaise + rightPaise;
  return {
    title: duel.title.trim() || 'Campus Duel',
    leftName,
    leftColor,
    leftIcon,
    leftPaise,
    leftCount,
    rightName,
    rightColor,
    rightIcon,
    rightPaise,
    rightCount,
    totalPaise,
    leftShare: totalPaise > 0 ? leftPaise / totalPaise : 0.5,
    rightShare: totalPaise > 0 ? rightPaise / totalPaise : 0.5,
  };
}

export interface WeekStripDay {
  date: string;
  label: string;
  amountPaise: number;
  isToday: boolean;
  isFuture: boolean;
}

export function calculateWeekStrip(entries: Entry[], referenceDateStr: string): WeekStripDay[] {
  const ref = parseLocalDate(referenceDateStr);
  const jsDay = ref.getDay(); // 0 Sun .. 6 Sat
  const diffFromMon = jsDay === 0 ? -6 : 1 - jsDay;
  const mondayStr = addDays(referenceDateStr, diffFromMon);

  const byDate = new Map<string, number>();
  for (const e of entries) {
    byDate.set(e.date, (byDate.get(e.date) ?? 0) + e.amountPaise);
  }

  const days: WeekStripDay[] = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(mondayStr, i);
    const label = parseLocalDate(date).toLocaleDateString('en-IN', { weekday: 'short' });
    days.push({
      date,
      label,
      amountPaise: byDate.get(date) ?? 0,
      isToday: date === referenceDateStr,
      isFuture: date > referenceDateStr,
    });
  }
  return days;
}

export function buildDashboardStatusSentence(
  metrics: MonthMetrics,
  topLeak: RankedItem | null
): string {
  if (metrics.spentPaise === 0) {
    return 'No spend logged yet this month. Tap + Add to log your first expense.';
  }

  const absDelta = formatINR(Math.abs(metrics.paceDeltaPaise));
  const pacePhrase =
    metrics.paceDeltaPaise <= 0
      ? `You're ${absDelta} under pace`
      : `You're ${absDelta} over pace`;

  if (!topLeak) {
    return `${pacePhrase}.`;
  }

  return `${pacePhrase}. ${topLeak.name} is your top expense.`;
}

export type TrendGranularity = 'day' | 'week' | 'month';

export interface TrendBucketPoint {
  key: string;
  label: string;
  sublabel: string;
  amountPaise: number;
  count: number;
}

function getMondayOfWeek(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  const jsDay = d.getDay();
  const diff = jsDay === 0 ? -6 : 1 - jsDay;
  return addDays(dateStr, diff);
}

export function calculateTrendSeries(
  entries: Entry[],
  startDate: string,
  endDate: string,
  granularity: TrendGranularity
): TrendBucketPoint[] {
  if (startDate > endDate) return [];

  const buckets = new Map<string, { amountPaise: number; count: number }>();

  if (granularity === 'day') {
    for (const d of enumerateDateRange(startDate, endDate)) {
      buckets.set(d, { amountPaise: 0, count: 0 });
    }
    for (const e of entries) {
      if (e.date < startDate || e.date > endDate) continue;
      const cur = buckets.get(e.date);
      if (cur) {
        cur.amountPaise += e.amountPaise;
        cur.count += 1;
      }
    }
    return Array.from(buckets.entries()).map(([key, val]) => {
      const d = parseLocalDate(key);
      return {
        key,
        label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        sublabel: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        amountPaise: val.amountPaise,
        count: val.count,
      };
    });
  }

  if (granularity === 'week') {
    let cursor = getMondayOfWeek(startDate);
    const endMon = getMondayOfWeek(endDate);
    while (cursor <= endMon) {
      buckets.set(cursor, { amountPaise: 0, count: 0 });
      cursor = addDays(cursor, 7);
    }
    for (const e of entries) {
      if (e.date < startDate || e.date > endDate) continue;
      const wk = getMondayOfWeek(e.date);
      const cur = buckets.get(wk);
      if (cur) {
        cur.amountPaise += e.amountPaise;
        cur.count += 1;
      }
    }
    return Array.from(buckets.entries()).map(([key, val]) => {
      const d = parseLocalDate(key);
      const endOfWeek = parseLocalDate(addDays(key, 6));
      return {
        key,
        label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        sublabel: `${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${endOfWeek.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`,
        amountPaise: val.amountPaise,
        count: val.count,
      };
    });
  }

  // Month granularity
  let cursorMonth = getMonthKey(startDate);
  const endMonth = getMonthKey(endDate);
  while (cursorMonth <= endMonth) {
    buckets.set(cursorMonth, { amountPaise: 0, count: 0 });
    const [y, m] = cursorMonth.split('-').map(Number);
    const next = new Date(y, m, 1);
    cursorMonth = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
  }
  for (const e of entries) {
    if (e.date < startDate || e.date > endDate) continue;
    const mk = getMonthKey(e.date);
    const cur = buckets.get(mk);
    if (cur) {
      cur.amountPaise += e.amountPaise;
      cur.count += 1;
    }
  }
  return Array.from(buckets.entries()).map(([key, val]) => {
    const [y, m] = key.split('-').map(Number);
    const d = new Date(y, m - 1, 1);
    return {
      key,
      label: d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
      sublabel: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
      amountPaise: val.amountPaise,
      count: val.count,
    };
  });
}

export interface MonthDeltaMover {
  id: string;
  name: string;
  color: string;
  currentPaise: number;
  previousPaise: number;
  deltaPaise: number;
}

export interface MonthComparisonSummary {
  currentMonthKey: string;
  previousMonthKey: string;
  currentTotalPaise: number;
  previousTotalPaise: number;
  deltaPaise: number;
  deltaPct: number | null;
  topMovers: MonthDeltaMover[];
}

export function calculateMonthComparison(
  entries: Entry[],
  categories: Category[],
  groups: Group[],
  currentMonthKey: string,
  previousMonthKey: string,
  mode: BreakdownMode
): MonthComparisonSummary {
  const currEntries = entries.filter((e) => getMonthKey(e.date) === currentMonthKey);
  const prevEntries = entries.filter((e) => getMonthKey(e.date) === previousMonthKey);

  const currentTotalPaise = currEntries.reduce((s, e) => s + e.amountPaise, 0);
  const previousTotalPaise = prevEntries.reduce((s, e) => s + e.amountPaise, 0);
  const deltaPaise = currentTotalPaise - previousTotalPaise;
  const deltaPct =
    previousTotalPaise > 0 ? Math.round((deltaPaise / previousTotalPaise) * 100) : null;

  const currRanked = calculateRankedSpend(currEntries, categories, groups, mode);
  const prevRanked = calculateRankedSpend(prevEntries, categories, groups, mode);

  const currMap = new Map(currRanked.map((r) => [r.id, r]));
  const prevMap = new Map(prevRanked.map((r) => [r.id, r]));
  const allIds = new Set([...currMap.keys(), ...prevMap.keys()]);

  const movers: MonthDeltaMover[] = Array.from(allIds).map((id) => {
    const c = currMap.get(id);
    const p = prevMap.get(id);
    const currentPaise = c?.amountPaise ?? 0;
    const previousPaise = p?.amountPaise ?? 0;
    return {
      id,
      name: c?.name ?? p?.name ?? 'Unknown',
      color: c?.color ?? p?.color ?? '#94A3B8',
      currentPaise,
      previousPaise,
      deltaPaise: currentPaise - previousPaise,
    };
  });

  movers.sort((a, b) => Math.abs(b.deltaPaise) - Math.abs(a.deltaPaise));

  return {
    currentMonthKey,
    previousMonthKey,
    currentTotalPaise,
    previousTotalPaise,
    deltaPaise,
    deltaPct,
    topMovers: movers.slice(0, 4),
  };
}

