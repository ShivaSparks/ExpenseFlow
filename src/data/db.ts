import Dexie, { type Table } from 'dexie';
import { ENV } from '../env';
import type { BudgetConfig, Category, Entry, Group, UserProfile } from '../types/domain';

export class ExpenseFlowDB extends Dexie {
  entries!: Table<Entry, string>;
  categories!: Table<Category, string>;
  groups!: Table<Group, string>;
  budgets!: Table<BudgetConfig, string>;
  profile!: Table<UserProfile, string>;

  constructor(dbName: string = ENV.DB_NAME) {
    super(dbName);
    this.version(1).stores({
      entries: 'id, date, categoryId, createdAt, isDemo',
      categories: 'id, groupId, archived, name',
      groups: 'id, name',
      budgets: 'id',
      profile: 'id',
    });
  }
}

export const db = new ExpenseFlowDB();
