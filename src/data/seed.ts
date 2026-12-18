import { ENV } from '../env';
import { addDays, getTodayString, toLocalDateString } from '../lib/format';
import type { BudgetConfig, Category, Entry, Group, UserProfile } from '../types/domain';

export const DEFAULT_GROUPS: Group[] = [
  { id: 'group-food', name: 'Food', color: '#C6FF3D' },
  { id: 'group-transport', name: 'Transport', color: '#38BDF8' },
  { id: 'group-outings', name: 'Outings', color: '#FB923C' },
  { id: 'group-academic', name: 'Academic', color: '#A78BFA' },
  { id: 'group-other', name: 'Other', color: '#94A3B8' },
];

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-java', name: 'Java', icon: 'coffee', lumpy: false, groupId: 'group-food', archived: false },
  { id: 'cat-zomato', name: 'Zomato', icon: 'utensils', lumpy: false, groupId: 'group-food', archived: false },
  { id: 'cat-vending', name: 'Vending', icon: 'package', lumpy: false, groupId: 'group-food', archived: false },
  { id: 'cat-bus', name: 'Bus', icon: 'bus', lumpy: false, groupId: 'group-transport', archived: false },
  { id: 'cat-auto', name: 'Auto', icon: 'navigation', lumpy: false, groupId: 'group-transport', archived: false },
  { id: 'cat-outing', name: 'Outing', icon: 'sparkles', lumpy: false, groupId: 'group-outings', archived: false },
  { id: 'cat-exam', name: 'Exam Fees', icon: 'graduation-cap', lumpy: true, groupId: 'group-academic', archived: false },
  { id: 'cat-misc', name: 'Misc', icon: 'tag', lumpy: false, groupId: 'group-other', archived: false },
];

export const DEFAULT_BUDGET_CONFIG: BudgetConfig = {
  id: 'default',
  monthlyBudgetPaise: ENV.DEFAULT_BUDGET_PAISE, // ₹10,000 default monthly student allowance
  monthlyBudgetsByMonth: {},
  groupBudgetsPaise: {},
  groupBudgetsByMonth: {},
  lumpyExcluded: true,
};

export const CURRENT_DEMO_SEED_VERSION = 2;

export const DEFAULT_PROFILE: UserProfile = {
  id: 'local-user',
  name: ENV.DEFAULT_USER_NAME,
  email: ENV.DEFAULT_USER_EMAIL,
  demoEnabled: false,
  demoSeedVersion: CURRENT_DEMO_SEED_VERSION,
};

/**
 * Deterministic pseudo-random helper so demo seed feels organic and repeatable.
 */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function pick<T>(arr: T[], rand: () => number): T {
  return arr[Math.floor(rand() * arr.length)];
}

/**
 * Generates ~4 months (Sept, Oct, Nov, Dec up to today) of realistic Indian college student expenses.
 * Every entry is flagged `isDemo: true` so clearing demo data removes only demo rows.
 */
export function generateDemoEntries(now: Date = new Date()): Entry[] {
  const rand = seededRandom(20261204);
  const todayStr = getTodayString(now);
  const startDate = new Date(now.getFullYear(), now.getMonth() - 3, 1);
  const startStr = toLocalDateString(startDate);

  const entries: Entry[] = [];
  let seq = 1;

  const pushEntry = (
    date: string,
    categoryId: string,
    amountRupees: number,
    note?: string,
    hourOffset = 12
  ) => {
    const [y, m, d] = date.split('-').map(Number);
    const createdAt = new Date(y, m - 1, d, hourOffset, Math.floor(rand() * 55)).getTime();
    entries.push({
      id: `demo-${date}-${seq++}`,
      date,
      amountPaise: Math.round(amountRupees * 100),
      categoryId,
      note,
      createdAt,
      isDemo: true,
    });
  };

  const javaNotes = [
    'Cold coffee + Maggi',
    'Masala dosa',
    'Chicken roll',
    'Tea & samosa',
    'Lemon juice & puff',
    'Cheese sandwich',
  ];
  const zomatoNotes = [
    'Late-night biryani',
    'Burger + fries combo',
    'Paneer tikka bowl',
    'Midnight momos',
    'Pizza slice order',
    'Shawarma wrap',
  ];
  const vendingNotes = ['Hostel Oreo & sting', 'Midnight chips', 'Cold coffee can', 'Protein bar'];
  const outingNotes = ['VR Mall movie + popcorn', 'ECR chai run', 'Bowling with hostel wing', 'Dinner at Besant Nagar'];
  const miscNotes = ['Printouts & binding', 'Laundry', 'Phone recharge', 'Stationery'];

  let cursor = startStr;
  let examPlaced = false;
  const examTargetDate = addDays(startStr, 68); // One semester Exam Fees spike in Nov (~day 68 from Sept 1)

  while (cursor <= todayStr) {
    const [y, m, d] = cursor.split('-').map(Number);
    const jsDay = new Date(y, m - 1, d).getDay(); // 0 Sun .. 6 Sat
    const isWeekend = jsDay === 0 || jsDay === 6;

    // 1. Daily Java (SRM food street) — almost every weekday, occasional weekend
    if (!isWeekend || rand() < 0.55) {
      const amt = pick([60, 75, 80, 95, 110, 120], rand);
      pushEntry(cursor, 'cat-java', amt, pick(javaNotes, rand), 13);
      if (!isWeekend && rand() < 0.35) {
        pushEntry(cursor, 'cat-java', pick([40, 50, 65], rand), 'Evening chai & bun', 17);
      }
    }

    // 2. Frequent Zomato (biggest leak, especially late nights & weekends)
    if (rand() < (isWeekend ? 0.62 : 0.36)) {
      const amt = pick([185, 220, 249, 285, 340, 395, 430], rand);
      pushEntry(cursor, 'cat-zomato', amt, pick(zomatoNotes, rand), 22);
    }

    // 3. Hostel Vending (late night snacks)
    if (rand() < 0.34) {
      pushEntry(cursor, 'cat-vending', pick([25, 35, 40, 55, 70], rand), pick(vendingNotes, rand), 23);
    }

    // 4. Weekend / commute Bus & Auto
    if (isWeekend && rand() < 0.7) {
      pushEntry(cursor, 'cat-bus', pick([30, 45, 60], rand), 'MTC bus pass / ticket', 11);
    } else if (rand() < 0.2) {
      pushEntry(cursor, 'cat-bus', pick([25, 35, 40], rand), 'Shuttle bus', 9);
    }

    if (rand() < (isWeekend ? 0.45 : 0.18)) {
      pushEntry(cursor, 'cat-auto', pick([80, 110, 130, 150, 180], rand), 'Auto to Potheri / station', 19);
    }

    // 5. Occasional Outings (mostly Fri/Sat/Sun)
    if ((jsDay === 5 || isWeekend) && rand() < 0.28) {
      pushEntry(cursor, 'cat-outing', pick([350, 480, 620, 790], rand), pick(outingNotes, rand), 20);
    }

    // 6. Occasional Misc
    if (rand() < 0.14) {
      pushEntry(cursor, 'cat-misc', pick([60, 120, 199, 250], rand), pick(miscNotes, rand), 16);
    }

    // 7. One-time Exam Fees (lumpy = true)
    if (!examPlaced && cursor >= examTargetDate) {
      pushEntry(cursor, 'cat-exam', 4500, 'Odd semester exam registration', 10);
      examPlaced = true;
    }

    cursor = addDays(cursor, 1);
  }

  // Ensure yesterday & today feel crisp and immediate for "Repeat yesterday" & recent chips
  const yesterdayStr = addDays(todayStr, -1);
  if (!entries.some((e) => e.date === yesterdayStr && e.categoryId === 'cat-java')) {
    pushEntry(yesterdayStr, 'cat-java', 80, 'Cold coffee + Maggi', 13);
  }
  if (!entries.some((e) => e.date === todayStr && e.categoryId === 'cat-vending')) {
    pushEntry(todayStr, 'cat-vending', 45, 'Hostel cold coffee can', 15);
  }
  if (!entries.some((e) => e.date === todayStr && e.categoryId === 'cat-auto')) {
    pushEntry(todayStr, 'cat-auto', 90, 'Auto from Potheri gate', 18);
  }

  // Calibrate current month's landing-page preview totals:
  // ~₹6,000 overall, ~₹1,500 Zomato (top leak), ~₹1,000 Java, realistic rounded ₹5 increments
  const currentMonthPrefix = todayStr.slice(0, 7);
  const scaleMonthBucket = (catIds: string[], targetRupees: number) => {
    const matches = entries.filter(
      (e) => e.date.startsWith(currentMonthPrefix) && catIds.includes(e.categoryId)
    );
    const currentRupees = matches.reduce((sum, e) => sum + e.amountPaise / 100, 0);
    if (matches.length === 0 || currentRupees <= 0) return;

    const ratio = targetRupees / currentRupees;
    for (const item of matches) {
      const scaled = Math.max(15, Math.round(((item.amountPaise / 100) * ratio) / 5) * 5);
      item.amountPaise = scaled * 100;
    }
  };

  scaleMonthBucket(['cat-zomato'], 1510);
  scaleMonthBucket(['cat-java'], 995);
  scaleMonthBucket(['cat-outing'], 1180);
  scaleMonthBucket(['cat-auto'], 890);
  scaleMonthBucket(['cat-vending'], 610);
  scaleMonthBucket(['cat-misc'], 475);
  scaleMonthBucket(['cat-bus'], 340);

  return entries.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}
