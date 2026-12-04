export type CategoryIconName =
  | 'coffee'
  | 'utensils'
  | 'package'
  | 'bus'
  | 'navigation'
  | 'sparkles'
  | 'graduation-cap'
  | 'tag'
  | 'zap'
  | 'shopping-bag'
  | 'film'
  | 'heart'
  | 'book-open'
  | 'music'
  | 'tv'
  | 'play'
  | 'headphones'
  | 'gamepad-2'
  | 'wifi'
  | 'smartphone'
  | 'cloud'
  | 'repeat'
  | 'dumbbell'
  | 'home'
  | 'car'
  | 'credit-card'
  | 'gift';

export interface Entry {
  id: string;
  /** Local calendar date in YYYY-MM-DD format */
  date: string;
  /** Integer paise (1 INR = 100 paise) */
  amountPaise: number;
  /** References Category.id; entries NEVER store groupId */
  categoryId: string;
  note?: string;
  createdAt: number;
  /** Flagged true for seeded demo records so user can remove only demo data */
  isDemo?: boolean;
}

export interface Category {
  id: string;
  name: string;
  icon: CategoryIconName;
  lumpy: boolean;
  groupId: string;
  archived: boolean;
  order?: number;
}

export interface Group {
  id: string;
  name: string;
  color: string;
}

export interface DuelConfig {
  title: string;
  targetType: 'categories' | 'groups';
  leftId: string;
  rightId: string;
}

export interface BudgetConfig {
  id: 'default';
  monthlyBudgetPaise: number;
  monthlyBudgetsByMonth?: Record<string, number>;
  groupBudgetsPaise: Record<string, number>;
  groupBudgetsByMonth?: Record<string, Record<string, number>>;
  lumpyExcluded: boolean;
  duel?: DuelConfig;
  duelsByMonth?: Record<string, DuelConfig>;
}

export interface UserProfile {
  id: 'local-user';
  name: string;
  email: string;
  avatarDataUrl?: string;
  demoEnabled: boolean;
  demoSeedVersion?: number;
}

export type BreakdownMode = 'categories' | 'groups';
export type BudgetStatus = 'lime' | 'amber' | 'coral';
export type AppTheme = 'default' | 'spiderman';
export type ProtectionState = 'NORMAL' | 'WARNING' | 'RESTRICTED' | 'MAINTENANCE';
export type RegistrationMode = 'open' | 'invite_only' | 'closed';

export interface AppAvailability {
  state: ProtectionState;
  registration_mode: RegistrationMode;
  maintenance_message: string;
}

export interface RankedItem {
  id: string;
  name: string;
  color: string;
  icon?: CategoryIconName;
  lumpy?: boolean;
  amountPaise: number;
  count: number;
  share: number;
}

export interface MonthMetrics {
  monthKey: string;
  daysInMonth: number;
  daysElapsed: number;
  spentPaise: number;
  rawLumpySpentPaise: number;
  effectiveLumpySpentPaise: number;
  dailyAvgPaise: number;
  projectedPaise: number;
  dailyLimitPaise: number;
  monthlyBudgetPaise: number;
  ringFill: number;
  status: BudgetStatus;
  paceDeltaPaise: number;
}

export interface WeekdayAveragePoint {
  /** 0 = Mon, 1 = Tue, ..., 6 = Sun */
  order: number;
  /** JS Date.getDay(): 0 = Sun, 1 = Mon, ..., 6 = Sat */
  jsDay: number;
  label: string;
  totalPaise: number;
  occurrences: number;
  avgPaise: number;
}
