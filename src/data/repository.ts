import type {
  BudgetConfig,
  Category,
  CategoryIconName,
  Entry,
  Group,
  UserProfile,
} from '../types/domain';

export interface ExportPayload {
  version: number;
  exportedAt: string;
  entries: Entry[];
  categories: Category[];
  groups: Group[];
  budgetConfig: BudgetConfig;
  profile: UserProfile;
}

export interface CreateEntryInput {
  date: string;
  amountPaise: number;
  categoryId: string;
  note?: string;
  idempotencyKey?: string;
}

export interface UpdateEntryInput {
  date?: string;
  amountPaise?: number;
  categoryId?: string;
  note?: string;
}

export interface ExpenseRepository {
  ensureInitialized(): Promise<void>;

  // Entries
  listEntries(): Promise<Entry[]>;
  listEntriesInRange?(startDate: string, endDate: string): Promise<Entry[]>;
  addEntry(input: CreateEntryInput): Promise<Entry>;
  restoreEntry(entry: Entry): Promise<void>;
  restoreEntries(entries: Entry[]): Promise<void>;
  updateEntry(id: string, patch: UpdateEntryInput): Promise<Entry>;
  deleteEntry(id: string): Promise<Entry | undefined>;
  deleteEntries(ids: string[]): Promise<Entry[]>;

  // Categories
  listCategories(includeArchived?: boolean): Promise<Category[]>;
  addCategory(input: {
    name: string;
    icon: CategoryIconName;
    lumpy: boolean;
    groupId: string;
  }): Promise<Category>;
  updateCategory(
    id: string,
    patch: Partial<Pick<Category, 'name' | 'icon' | 'lumpy' | 'groupId' | 'archived' | 'order'>>
  ): Promise<Category>;
  reorderCategories(
    updates: { id: string; groupId: string; order: number }[]
  ): Promise<void>;
  /** Archives if the category has any entries; otherwise deletes cleanly. */
  archiveOrDeleteCategory(id: string): Promise<{ archived: boolean }>;

  // Groups
  listGroups(): Promise<Group[]>;
  addGroup(input: { name: string; color: string }): Promise<Group>;
  updateGroup(id: string, patch: Partial<Pick<Group, 'name' | 'color'>>): Promise<Group>;
  /** Reassigns any categories in the group to a fallback group, then deletes the group. */
  deleteGroup(id: string): Promise<{ movedCategoriesCount: number; fallbackGroupName?: string }>;

  // Budgets
  getBudgetConfig(): Promise<BudgetConfig>;
  updateBudgetConfig(
    patch: Partial<
      Pick<
        BudgetConfig,
        | 'monthlyBudgetPaise'
        | 'monthlyBudgetsByMonth'
        | 'groupBudgetsPaise'
        | 'groupBudgetsByMonth'
        | 'lumpyExcluded'
        | 'duel'
        | 'duelsByMonth'
      >
    >
  ): Promise<BudgetConfig>;

  // Profile
  getProfile(): Promise<UserProfile>;
  updateProfile(
    patch: Partial<Pick<UserProfile, 'name' | 'email' | 'avatarDataUrl' | 'demoEnabled'>>
  ): Promise<UserProfile>;

  // Demo & Backup
  setDemoDataEnabled(enabled: boolean): Promise<void>;
  exportJSON(): Promise<ExportPayload>;
  importJSON(payload: ExportPayload): Promise<{ importedEntries: number }>;
  exportCSV(): Promise<string>;
}

export interface AuthResult {
  localOnly: boolean;
  message: string;
}

export interface AuthService {
  logout(): Promise<AuthResult>;
}
