import { db, type ExpenseFlowDB } from './db';
import type {
  AuthResult,
  AuthService,
  CreateEntryInput,
  ExpenseRepository,
  ExportPayload,
  UpdateEntryInput,
} from './repository';
import {
  DEFAULT_BUDGET_CONFIG,
  DEFAULT_CATEGORIES,
  DEFAULT_GROUPS,
  DEFAULT_PROFILE,
} from './seed';
import {
  escapeCsvCell,
  MAX_IMPORT_ENTRIES,
  sanitizeNote,
  validateAmountPaise,
  validateDateString,
  validateHexColor,
  validateShortText,
} from '../lib/validation';
import type { BudgetConfig, Category, Entry, Group, UserProfile } from '../types/domain';

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export class DexieExpenseRepository implements ExpenseRepository {
  private initPromise: Promise<void> | null = null;
  private database: ExpenseFlowDB;

  constructor(database: ExpenseFlowDB = db) {
    this.database = database;
  }

  async ensureInitialized(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.bootstrap().catch((err) => {
        this.initPromise = null;
        throw err;
      });
    }
    return this.initPromise;
  }

  private async bootstrap(): Promise<void> {
    await this.database.transaction(
      'rw',
      [
        this.database.groups,
        this.database.categories,
        this.database.budgets,
        this.database.profile,
        this.database.entries,
      ],
      async () => {
        const groupCount = await this.database.groups.count();
        if (groupCount === 0) {
          await this.database.groups.bulkAdd(DEFAULT_GROUPS);
        }

        const catCount = await this.database.categories.count();
        if (catCount === 0) {
          await this.database.categories.bulkAdd(DEFAULT_CATEGORIES);
        }

        const budget = await this.database.budgets.get('default');
        if (!budget) {
          await this.database.budgets.put(DEFAULT_BUDGET_CONFIG);
        } else if (!budget.monthlyBudgetsByMonth) {
          await this.database.budgets.put({
            ...budget,
            monthlyBudgetPaise: DEFAULT_BUDGET_CONFIG.monthlyBudgetPaise,
            monthlyBudgetsByMonth: {},
            groupBudgetsByMonth: budget.groupBudgetsByMonth ?? {},
          });
        }

        let profile = await this.database.profile.get('local-user');
        if (!profile) {
          profile = DEFAULT_PROFILE;
          await this.database.profile.put(profile);
        }

        // Purge any legacy demo entries so only the user's real entries remain
        const legacyDemo = await this.database.entries.filter((e) => e.isDemo === true).toArray();
        if (legacyDemo.length > 0) {
          await this.database.entries.bulkDelete(legacyDemo.map((d) => d.id));
        }
        if (profile.demoEnabled) {
          await this.database.profile.update('local-user', { demoEnabled: false });
        }
      }
    );
  }

  async listEntries(): Promise<Entry[]> {
    await this.ensureInitialized();
    const rows = await this.database.entries.toArray();
    return rows.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }

  async addEntry(input: CreateEntryInput): Promise<Entry> {
    await this.ensureInitialized();
    const entry: Entry = {
      id: makeId('entry'),
      date: validateDateString(input.date),
      amountPaise: validateAmountPaise(input.amountPaise),
      categoryId: validateShortText(input.categoryId, 'Category ID', 80),
      note: sanitizeNote(input.note),
      createdAt: Date.now(),
      isDemo: false,
    };
    await this.database.entries.add(entry);
    return entry;
  }

  async restoreEntry(entry: Entry): Promise<void> {
    await this.ensureInitialized();
    await this.database.entries.put(entry);
  }

  async restoreEntries(entries: Entry[]): Promise<void> {
    await this.ensureInitialized();
    if (entries.length === 0) return;
    await this.database.entries.bulkPut(entries);
  }

  async updateEntry(id: string, patch: UpdateEntryInput): Promise<Entry> {
    await this.ensureInitialized();
    const existing = await this.database.entries.get(id);
    if (!existing) throw new Error(`Entry ${id} not found`);
    const updated: Entry = {
      ...existing,
      date: patch.date !== undefined ? validateDateString(patch.date) : existing.date,
      amountPaise:
        patch.amountPaise !== undefined
          ? validateAmountPaise(patch.amountPaise)
          : existing.amountPaise,
      categoryId:
        patch.categoryId !== undefined
          ? validateShortText(patch.categoryId, 'Category ID', 80)
          : existing.categoryId,
      note: patch.note !== undefined ? sanitizeNote(patch.note) : existing.note,
    };
    await this.database.entries.put(updated);
    return updated;
  }

  async deleteEntry(id: string): Promise<Entry | undefined> {
    await this.ensureInitialized();
    const existing = await this.database.entries.get(id);
    if (!existing) return undefined;
    await this.database.entries.delete(id);
    return existing;
  }

  async deleteEntries(ids: string[]): Promise<Entry[]> {
    await this.ensureInitialized();
    if (ids.length === 0) return [];
    const existing = (await this.database.entries.bulkGet(ids)).filter(
      (item): item is Entry => Boolean(item)
    );
    if (existing.length > 0) {
      await this.database.entries.bulkDelete(existing.map((e) => e.id));
    }
    return existing;
  }

  async listCategories(includeArchived = true): Promise<Category[]> {
    await this.ensureInitialized();
    const all = await this.database.categories.toArray();
    return includeArchived ? all : all.filter((c) => !c.archived);
  }

  async addCategory(input: {
    name: string;
    icon: Category['icon'];
    lumpy: boolean;
    groupId: string;
  }): Promise<Category> {
    await this.ensureInitialized();
    const cat: Category = {
      id: makeId('cat'),
      name: validateShortText(input.name, 'Category name'),
      icon: input.icon,
      lumpy: Boolean(input.lumpy),
      groupId: input.groupId || 'group-other',
      archived: false,
    };
    await this.database.categories.add(cat);
    return cat;
  }

  async updateCategory(
    id: string,
    patch: Partial<Pick<Category, 'name' | 'icon' | 'lumpy' | 'groupId' | 'archived' | 'order'>>
  ): Promise<Category> {
    await this.ensureInitialized();
    const existing = await this.database.categories.get(id);
    if (!existing) throw new Error(`Category ${id} not found`);
    const updated: Category = {
      ...existing,
      ...patch,
      name:
        patch.name !== undefined
          ? validateShortText(patch.name, 'Category name')
          : existing.name,
    };
    await this.database.categories.put(updated);
    return updated;
  }

  async reorderCategories(
    updates: { id: string; groupId: string; order: number }[]
  ): Promise<void> {
    await this.ensureInitialized();
    if (updates.length === 0) return;
    await this.database.transaction('rw', this.database.categories, async () => {
      for (const u of updates) {
        await this.database.categories.update(u.id, {
          groupId: u.groupId,
          order: u.order,
        });
      }
    });
  }

  async archiveOrDeleteCategory(id: string): Promise<{ archived: boolean }> {
    await this.ensureInitialized();
    const usageCount = await this.database.entries.where('categoryId').equals(id).count();
    if (usageCount > 0) {
      await this.database.categories.update(id, { archived: true });
      return { archived: true };
    }
    await this.database.categories.delete(id);
    return { archived: false };
  }

  async listGroups(): Promise<Group[]> {
    await this.ensureInitialized();
    return this.database.groups.toArray();
  }

  async addGroup(input: { name: string; color: string }): Promise<Group> {
    await this.ensureInitialized();
    const group: Group = {
      id: makeId('group'),
      name: validateShortText(input.name, 'Group name'),
      color: validateHexColor(input.color),
    };
    await this.database.groups.add(group);
    return group;
  }

  async updateGroup(id: string, patch: Partial<Pick<Group, 'name' | 'color'>>): Promise<Group> {
    await this.ensureInitialized();
    const existing = await this.database.groups.get(id);
    if (!existing) throw new Error(`Group ${id} not found`);
    const updated: Group = {
      ...existing,
      ...patch,
      name: patch.name !== undefined ? validateShortText(patch.name, 'Group name') : existing.name,
      color: patch.color !== undefined ? validateHexColor(patch.color) : existing.color,
    };
    await this.database.groups.put(updated);
    return updated;
  }

  async deleteGroup(
    id: string
  ): Promise<{ movedCategoriesCount: number; fallbackGroupName?: string }> {
    await this.ensureInitialized();
    return this.database.transaction(
      'rw',
      this.database.groups,
      this.database.categories,
      async () => {
        const allGroups = await this.database.groups.toArray();
        const target = allGroups.find((g) => g.id === id);
        if (!target) throw new Error('Group not found.');
        if (allGroups.length <= 1) {
          throw new Error('Cannot delete your last remaining group.');
        }

        const catsInGroup = await this.database.categories.where('groupId').equals(id).toArray();
        let fallbackGroupName: string | undefined;

        if (catsInGroup.length > 0) {
          const fallback =
            allGroups.find((g) => g.id !== id && g.name.trim().toLowerCase() === 'other') ??
            allGroups.find((g) => g.id !== id)!;
          fallbackGroupName = fallback.name;
          await Promise.all(
            catsInGroup.map((c) =>
              this.database.categories.update(c.id, { groupId: fallback.id })
            )
          );
        }

        await this.database.groups.delete(id);
        return { movedCategoriesCount: catsInGroup.length, fallbackGroupName };
      }
    );
  }

  async getBudgetConfig(): Promise<BudgetConfig> {
    await this.ensureInitialized();
    const cfg = await this.database.budgets.get('default');
    return cfg ?? DEFAULT_BUDGET_CONFIG;
  }

  async updateBudgetConfig(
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
  ): Promise<BudgetConfig> {
    await this.ensureInitialized();
    const current = await this.getBudgetConfig();
    const updated: BudgetConfig = {
      ...current,
      ...patch,
      monthlyBudgetsByMonth: patch.monthlyBudgetsByMonth ?? current.monthlyBudgetsByMonth,
      groupBudgetsPaise: patch.groupBudgetsPaise ?? current.groupBudgetsPaise,
      groupBudgetsByMonth: patch.groupBudgetsByMonth ?? current.groupBudgetsByMonth,
      duelsByMonth: patch.duelsByMonth ?? current.duelsByMonth,
    };
    await this.database.budgets.put(updated);
    return updated;
  }

  async getProfile(): Promise<UserProfile> {
    await this.ensureInitialized();
    const profile = await this.database.profile.get('local-user');
    return profile ?? DEFAULT_PROFILE;
  }

  async updateProfile(
    patch: Partial<Pick<UserProfile, 'name' | 'email' | 'avatarDataUrl' | 'demoEnabled'>>
  ): Promise<UserProfile> {
    await this.ensureInitialized();
    const current = await this.getProfile();
    const updated: UserProfile = {
      ...current,
      ...patch,
    };
    await this.database.profile.put(updated);
    return updated;
  }

  async setDemoDataEnabled(_enabled: boolean): Promise<void> {
    // Demo dataset has been removed; keep interface method as safe no-op
    await this.ensureInitialized();
  }

  async exportJSON(): Promise<ExportPayload> {
    await this.ensureInitialized();
    const [entries, categories, groups, budgetConfig, profile] = await Promise.all([
      this.listEntries(),
      this.listCategories(true),
      this.listGroups(),
      this.getBudgetConfig(),
      this.getProfile(),
    ]);
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      entries,
      categories,
      groups,
      budgetConfig,
      profile,
    };
  }

  async importJSON(payload: ExportPayload): Promise<{ importedEntries: number }> {
    await this.ensureInitialized();
    if (
      !payload ||
      !Array.isArray(payload.entries) ||
      !Array.isArray(payload.categories) ||
      !Array.isArray(payload.groups)
    ) {
      throw new Error('Invalid ExpenseFLOW backup file.');
    }
    if (payload.entries.length > MAX_IMPORT_ENTRIES) {
      throw new Error(`Import exceeds maximum limit of ${MAX_IMPORT_ENTRIES} entries.`);
    }

    const cleanGroups: Group[] = payload.groups.slice(0, 50).map((g) => ({
      id: validateShortText(g.id, 'Group ID', 80),
      name: validateShortText(g.name, 'Group name'),
      color: validateHexColor(g.color),
    }));
    const cleanCategories: Category[] = payload.categories.slice(0, 100).map((c) => ({
      id: validateShortText(c.id, 'Category ID', 80),
      name: validateShortText(c.name, 'Category name'),
      icon: c.icon ?? 'tag',
      lumpy: Boolean(c.lumpy),
      groupId: validateShortText(c.groupId, 'Group ID', 80),
      archived: Boolean(c.archived),
      order: typeof c.order === 'number' && c.order >= 0 ? Math.round(c.order) : undefined,
    }));
    const cleanEntries: Entry[] = payload.entries.map((e) => ({
      id: e.id ? validateShortText(e.id, 'Entry ID', 80) : makeId('entry'),
      date: validateDateString(e.date),
      amountPaise: validateAmountPaise(e.amountPaise),
      categoryId: validateShortText(e.categoryId, 'Category ID', 80),
      note: sanitizeNote(e.note),
      createdAt:
        typeof e.createdAt === 'number' && Number.isFinite(e.createdAt) ? e.createdAt : Date.now(),
      isDemo: false,
    }));

    await this.database.transaction(
      'rw',
      [this.database.entries, this.database.categories, this.database.groups, this.database.budgets],
      async () => {
        await this.database.groups.clear();
        await this.database.categories.clear();
        await this.database.entries.clear();

        if (cleanGroups.length > 0) await this.database.groups.bulkPut(cleanGroups);
        if (cleanCategories.length > 0) await this.database.categories.bulkPut(cleanCategories);
        if (cleanEntries.length > 0) await this.database.entries.bulkPut(cleanEntries);
        if (payload.budgetConfig) {
          await this.database.budgets.put({
            ...DEFAULT_BUDGET_CONFIG,
            monthlyBudgetPaise:
              typeof payload.budgetConfig.monthlyBudgetPaise === 'number' &&
              payload.budgetConfig.monthlyBudgetPaise >= 10000
                ? Math.round(payload.budgetConfig.monthlyBudgetPaise)
                : DEFAULT_BUDGET_CONFIG.monthlyBudgetPaise,
            lumpyExcluded: Boolean(payload.budgetConfig.lumpyExcluded),
            id: 'default',
          });
        }
      }
    );

    return { importedEntries: cleanEntries.length };
  }

  async exportCSV(): Promise<string> {
    await this.ensureInitialized();
    const [entries, categories, groups] = await Promise.all([
      this.listEntries(),
      this.listCategories(true),
      this.listGroups(),
    ]);
    const catMap = new Map(categories.map((c) => [c.id, c]));
    const groupMap = new Map(groups.map((g) => [g.id, g]));

    const header = ['Date', 'Category', 'Group', 'Amount (INR)', 'Amount (Paise)', 'Lumpy', 'Note', 'Demo'].join(',');
    const rows = entries.map((e) => {
      const cat = catMap.get(e.categoryId);
      const grp = cat ? groupMap.get(cat.groupId) : undefined;
      return [
        e.date,
        escapeCsvCell(cat?.name ?? 'Unknown'),
        escapeCsvCell(grp?.name ?? 'Other'),
        (e.amountPaise / 100).toFixed(2),
        String(e.amountPaise),
        cat?.lumpy ? 'yes' : 'no',
        escapeCsvCell(e.note ?? ''),
        e.isDemo ? 'yes' : 'no',
      ].join(',');
    });

    return [header, ...rows].join('\n');
  }
}

export class LocalAuthService implements AuthService {
  async logout(): Promise<AuthResult> {
    return {
      localOnly: true,
      message: 'Local mode: no account yet',
    };
  }
}

export const expenseRepository: ExpenseRepository = new DexieExpenseRepository();
export const authService: AuthService = new LocalAuthService();
