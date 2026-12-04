import { describe, expect, it } from 'vitest';
import {
  buildDashboardStatusSentence,
  calculateDuelSummary,
  calculateMonthComparison,
  calculateMonthMetrics,
  calculateRankedSpend,
  calculateTopLeak,
  calculateTrendSeries,
  calculateWeekdayAverages,
  calculateWeekStrip,
  calculateZomatoVsJava,
  resolveBudgetStatus,
  resolveMonthBudget,
} from './calculations';
import { formatINR, rupeesToPaise } from './format';
import type { Category, Entry, Group } from '../types/domain';

const TEST_GROUPS: Group[] = [
  { id: 'group-food', name: 'Food', color: '#C6FF3D' },
  { id: 'group-transport', name: 'Transport', color: '#38BDF8' },
  { id: 'group-academic', name: 'Academic', color: '#A78BFA' },
  { id: 'group-other', name: 'Other', color: '#94A3B8' },
];

const TEST_CATEGORIES: Category[] = [
  { id: 'cat-java', name: 'Java', icon: 'coffee', lumpy: false, groupId: 'group-food', archived: false },
  { id: 'cat-zomato', name: 'Zomato', icon: 'utensils', lumpy: false, groupId: 'group-food', archived: false },
  { id: 'cat-bus', name: 'Bus', icon: 'bus', lumpy: false, groupId: 'group-transport', archived: false },
  { id: 'cat-exam', name: 'Exam Fees', icon: 'graduation-cap', lumpy: true, groupId: 'group-academic', archived: false },
  { id: 'cat-misc', name: 'Misc', icon: 'tag', lumpy: false, groupId: 'group-other', archived: false },
];

describe('en-IN currency & paise formatting', () => {
  it('formats Indian numbering system with ₹ symbol', () => {
    expect(formatINR(12500000)).toBe('₹1,25,000');
    expect(formatINR(8000)).toBe('₹80');
    expect(formatINR(-34000)).toBe('-₹340');
    expect(formatINR(34000, { signed: true })).toBe('+₹340');
    expect(rupeesToPaise(125.5)).toBe(12550);
  });
});

describe('calculateMonthMetrics & Lumpy toggle', () => {
  const entries: Entry[] = [
    // Dec 2026 has 31 days; test on Day 10
    { id: '1', date: '2026-12-01', amountPaise: 100000, categoryId: 'cat-zomato', createdAt: 1 }, // ₹1,000
    { id: '2', date: '2026-12-03', amountPaise: 100000, categoryId: 'cat-java', createdAt: 2 },   // ₹1,000
    { id: '3', date: '2026-12-05', amountPaise: 400000, categoryId: 'cat-exam', createdAt: 3 },   // ₹4,000 (lumpy)
    { id: '4', date: '2026-11-28', amountPaise: 99900, categoryId: 'cat-bus', createdAt: 4 },     // Prior month (ignored)
  ];

  const nowDay10 = new Date(2026, 11, 10, 14, 0, 0); // 2026-12-10
  const monthlyBudgetPaise = 1200000; // ₹12,000

  it('excludes lumpy entries from dailyAvg, projected, and dailyLimit when excludeLumpy=true', () => {
    const m = calculateMonthMetrics({
      entries,
      categories: TEST_CATEGORIES,
      monthKey: '2026-12',
      monthlyBudgetPaise,
      excludeLumpy: true,
      now: nowDay10,
    });

    // spent = 600000 (₹6,000), lumpy = 400000 (₹4,000), variable = 200000 (₹2,000)
    expect(m.spentPaise).toBe(600000);
    expect(m.rawLumpySpentPaise).toBe(400000);
    expect(m.effectiveLumpySpentPaise).toBe(400000);
    expect(m.daysElapsed).toBe(10);
    expect(m.daysInMonth).toBe(31);

    // dailyAvg = (600000 - 400000) / 10 = 20000 (₹200/day)
    expect(m.dailyAvgPaise).toBe(20000);
    // projected = 20000 * 31 + 400000 = 1020000 (₹10,200)
    expect(m.projectedPaise).toBe(1020000);
    // dailyLimit = (1200000 - 400000) / 31
    expect(m.dailyLimitPaise).toBeCloseTo(800000 / 31, 4);
    // ringFill = 600000 / 1200000 = 0.5
    expect(m.ringFill).toBe(0.5);
    // projected (1020000) <= budget (1200000) -> lime
    expect(m.status).toBe('lime');
  });

  it('includes lumpy entries in pace when excludeLumpy=false', () => {
    const m = calculateMonthMetrics({
      entries,
      categories: TEST_CATEGORIES,
      monthKey: '2026-12',
      monthlyBudgetPaise,
      excludeLumpy: false,
      now: nowDay10,
    });

    expect(m.effectiveLumpySpentPaise).toBe(0);
    // dailyAvg = 600000 / 10 = 60000
    expect(m.dailyAvgPaise).toBe(60000);
    // projected = 60000 * 31 = 1860000 (> budget), while spent = 600000 (50% <= 90%) -> amber
    expect(m.projectedPaise).toBe(1860000);
    expect(m.dailyLimitPaise).toBeCloseTo(1200000 / 31, 4);
    expect(m.status).toBe('amber');
  });
});

describe('resolveBudgetStatus thresholds', () => {
  it('turns coral only after >90% spent; amber when <=90% spent but projected > budget; lime otherwise', () => {
    expect(resolveBudgetStatus(50000, 100000, 100000)).toBe('lime');
    expect(resolveBudgetStatus(25000, 190000, 100000)).toBe('amber'); // 25% spent, over pace -> amber
    expect(resolveBudgetStatus(90000, 90000, 100000)).toBe('lime');   // exact 90% spent & on pace -> lime
    expect(resolveBudgetStatus(90000, 120000, 100000)).toBe('amber'); // exact 90% spent & over pace -> amber
    expect(resolveBudgetStatus(90001, 90001, 100000)).toBe('coral');  // > 90% spent -> coral
  });
});

describe('topLeak & Categories | Groups resolution', () => {
  const entries: Entry[] = [
    { id: '1', date: '2026-12-01', amountPaise: 150000, categoryId: 'cat-java', createdAt: 1 },
    { id: '2', date: '2026-12-02', amountPaise: 140000, categoryId: 'cat-zomato', createdAt: 2 },
    { id: '3', date: '2026-12-03', amountPaise: 200000, categoryId: 'cat-bus', createdAt: 3 },
  ];

  it('finds Bus as top leak in categories mode, but Food in groups mode', () => {
    const topCat = calculateTopLeak(entries, TEST_CATEGORIES, TEST_GROUPS, 'categories');
    expect(topCat?.name).toBe('Bus');
    expect(topCat?.amountPaise).toBe(200000);

    const topGroup = calculateTopLeak(entries, TEST_CATEGORIES, TEST_GROUPS, 'groups');
    expect(topGroup?.name).toBe('Food');
    expect(topGroup?.amountPaise).toBe(290000);
  });

  it('falls back to Other group if a category references a missing group', () => {
    const orphanCat: Category = {
      id: 'cat-orphan',
      name: 'Orphan',
      icon: 'tag',
      lumpy: false,
      groupId: 'non-existent',
      archived: false,
    };
    const ranked = calculateRankedSpend(
      [{ id: '9', date: '2026-12-03', amountPaise: 50000, categoryId: 'cat-orphan', createdAt: 9 }],
      [...TEST_CATEGORIES, orphanCat],
      TEST_GROUPS,
      'groups'
    );
    expect(ranked[0].id).toBe('group-other');
    expect(ranked[0].name).toBe('Other');
  });

  it('reflects category regrouping dynamically without touching entries', () => {
    const regrouped = TEST_CATEGORIES.map((c) =>
      c.id === 'cat-zomato' ? { ...c, groupId: 'group-other' } : c
    );
    const ranked = calculateRankedSpend(entries, regrouped, TEST_GROUPS, 'groups');
    const food = ranked.find((r) => r.id === 'group-food');
    const other = ranked.find((r) => r.id === 'group-other');
    expect(food?.amountPaise).toBe(150000);
    expect(other?.amountPaise).toBe(140000);
  });
});

describe('calculateWeekdayAverages', () => {
  it('divides total per weekday by exact number of occurrences of that weekday in range', () => {
    // Range: 2026-12-01 (Tue) to 2026-12-09 (Wed) -> 9 days
    // Tue appears twice (Dec 1, Dec 8), Wed appears twice (Dec 2, Dec 9), Mon appears once (Dec 7)
    const entries: Entry[] = [
      { id: '1', date: '2026-12-01', amountPaise: 10000, categoryId: 'cat-java', createdAt: 1 }, // Tue
      { id: '2', date: '2026-12-08', amountPaise: 20000, categoryId: 'cat-java', createdAt: 2 }, // Tue
      { id: '3', date: '2026-12-07', amountPaise: 50000, categoryId: 'cat-zomato', createdAt: 3 }, // Mon
    ];

    const result = calculateWeekdayAverages(entries, '2026-12-01', '2026-12-09');
    const mon = result.find((d) => d.label === 'Mon')!;
    const tue = result.find((d) => d.label === 'Tue')!;
    const thu = result.find((d) => d.label === 'Thu')!;

    expect(mon.occurrences).toBe(1);
    expect(mon.avgPaise).toBe(50000);

    expect(tue.occurrences).toBe(2);
    expect(tue.totalPaise).toBe(30000);
    expect(tue.avgPaise).toBe(15000);

    expect(thu.occurrences).toBe(1);
    expect(thu.avgPaise).toBe(0);
  });
});

describe('Zomato vs Java, WeekStrip, and Status Sentence', () => {
  it('computes Zomato vs Java duel and dashboard status sentence', () => {
    const entries: Entry[] = [
      { id: '1', date: '2026-12-01', amountPaise: 25000, categoryId: 'cat-zomato', createdAt: 1 },
      { id: '2', date: '2026-12-02', amountPaise: 8000, categoryId: 'cat-java', createdAt: 2 },
      { id: '3', date: '2026-12-03', amountPaise: 12000, categoryId: 'cat-zomato', createdAt: 3 },
    ];
    const duel = calculateZomatoVsJava(entries, TEST_CATEGORIES);
    expect(duel.zomatoPaise).toBe(37000);
    expect(duel.zomatoCount).toBe(2);
    expect(duel.javaPaise).toBe(8000);
    expect(duel.javaCount).toBe(1);

    // 2026-12-03 is Thursday -> Mon Nov 30 to Sun Dec 6
    const strip = calculateWeekStrip(entries, '2026-12-03');
    expect(strip).toHaveLength(7);
    expect(strip[0].date).toBe('2026-11-30');
    expect(strip[3].date).toBe('2026-12-03');
    expect(strip[3].isToday).toBe(true);
    expect(strip[4].isFuture).toBe(true);

    const metrics = calculateMonthMetrics({
      entries,
      categories: TEST_CATEGORIES,
      monthKey: '2026-12',
      monthlyBudgetPaise: 1200000,
      now: new Date(2026, 11, 3),
    });
    const topLeak = calculateTopLeak(entries, TEST_CATEGORIES, TEST_GROUPS, 'categories');
    const sentence = buildDashboardStatusSentence(metrics, topLeak);
    expect(sentence).toContain('under pace');
    expect(sentence).toContain('Zomato is your top expense.');
  });
});

describe('calculateTrendSeries & calculateMonthComparison', () => {
  const entries: Entry[] = [
    { id: '1', date: '2026-11-10', amountPaise: 30000, categoryId: 'cat-java', createdAt: 1 },
    { id: '2', date: '2026-12-01', amountPaise: 50000, categoryId: 'cat-zomato', createdAt: 2 },
    { id: '3', date: '2026-12-02', amountPaise: 20000, categoryId: 'cat-java', createdAt: 3 },
  ];

  it('buckets day, week, and month trends across a date range', () => {
    const daily = calculateTrendSeries(entries, '2026-12-01', '2026-12-03', 'day');
    expect(daily).toHaveLength(3);
    expect(daily[0].amountPaise).toBe(50000);
    expect(daily[2].amountPaise).toBe(0);

    const monthly = calculateTrendSeries(entries, '2026-11-01', '2026-12-03', 'month');
    expect(monthly).toHaveLength(2);
    expect(monthly[0].amountPaise).toBe(30000);
    expect(monthly[1].amountPaise).toBe(70000);
  });

  it('computes month-over-month delta and movers', () => {
    const cmp = calculateMonthComparison(
      entries,
      TEST_CATEGORIES,
      TEST_GROUPS,
      '2026-12',
      '2026-11',
      'categories'
    );
    expect(cmp.currentTotalPaise).toBe(70000);
    expect(cmp.previousTotalPaise).toBe(30000);
    expect(cmp.deltaPaise).toBe(40000);
    expect(cmp.topMovers[0].name).toBe('Zomato');
  });
});

describe('calculateDuelSummary (2 groups & custom title)', () => {
  it('computes head-to-head spend between any two groups with custom title', () => {
    const entries: Entry[] = [
      { id: '1', date: '2026-12-01', amountPaise: 12000, categoryId: 'cat-java', createdAt: 1 },
      { id: '2', date: '2026-12-02', amountPaise: 25000, categoryId: 'cat-zomato', createdAt: 2 },
      { id: '3', date: '2026-12-03', amountPaise: 10000, categoryId: 'cat-bus', createdAt: 3 },
    ];
    const duel = calculateDuelSummary(entries, TEST_CATEGORIES, TEST_GROUPS, {
      title: 'Food vs Transit',
      targetType: 'groups',
      leftId: 'group-food',
      rightId: 'group-transport',
    });
    expect(duel.title).toBe('Food vs Transit');
    expect(duel.leftName).toBe('Food');
    expect(duel.leftPaise).toBe(37000);
    expect(duel.leftCount).toBe(2);
    expect(duel.rightName).toBe('Transport');
    expect(duel.rightPaise).toBe(10000);
    expect(duel.totalPaise).toBe(47000);
  });
});

describe('resolveMonthBudget (independent per-month budgets)', () => {
  it('defaults every month to 10k while keeping edits isolated per month', () => {
    const config = {
      id: 'default' as const,
      monthlyBudgetPaise: 1000000,
      monthlyBudgetsByMonth: { '2026-12': 1500000 },
      groupBudgetsPaise: {},
      groupBudgetsByMonth: { '2026-12': { 'group-food': 700000 } },
      lumpyExcluded: true,
    };

    const dec = resolveMonthBudget(config, '2026-12');
    const nov = resolveMonthBudget(config, '2026-11');

    expect(dec.monthlyBudgetPaise).toBe(1500000);
    expect(dec.isCustomMonthly).toBe(true);
    expect(dec.groupBudgetsPaise['group-food']).toBe(700000);

    expect(nov.monthlyBudgetPaise).toBe(1000000);
    expect(nov.isCustomMonthly).toBe(false);
    expect(nov.groupBudgetsPaise).toEqual({});
  });
});

