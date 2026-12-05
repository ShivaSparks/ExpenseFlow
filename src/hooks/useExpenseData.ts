import { useCallback, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../data/db';
import { dexieExpenseRepository, supabaseExpenseRepository } from '../data/repositoryClient';
import { DEFAULT_BUDGET_CONFIG, DEFAULT_PROFILE } from '../data/seed';
import { subscribeDataChanged } from '../lib/dataEvents';
import { addDays, getMonthBounds, getPreviousMonthKey, getTodayString } from '../lib/format';
import { isSupabaseConfigured } from '../lib/supabase';
import type { BudgetConfig, Category, Entry, Group, UserProfile } from '../types/domain';

export interface ExpenseStoreSnapshot {
  ready: boolean;
  error: string | null;
  entries: Entry[];
  categories: Category[];
  activeCategories: Category[];
  groups: Group[];
  budgetConfig: BudgetConfig;
  profile: UserProfile;
}

interface UseExpenseDataOptions {
  userId?: string | null;
  selectedMonth?: string;
}

export function useExpenseData(options: UseExpenseDataOptions = {}): ExpenseStoreSnapshot {
  const { userId = null, selectedMonth } = options;

  // Keep a wide, sticky fetch window covering the full wheel range so switching months
  // never triggers a loading skeleton flash or re-fetches all 5 tables.
  const todayStr = getTodayString();
  const baseMonth = selectedMonth ?? todayStr.slice(0, 7);
  const prevMonthStart = getMonthBounds(getPreviousMonthKey(baseMonth)).start;
  const curMonthEnd = getMonthBounds(baseMonth).end;
  const rollingStart = addDays(todayStr, -365);

  const defaultStart = '2024-01-01' < rollingStart ? '2024-01-01' : rollingStart;
  const defaultEnd = '2028-12-31' > todayStr ? '2028-12-31' : todayStr;

  const [cloudBounds, setCloudBounds] = useState<{ start: string; end: string }>({
    start: defaultStart,
    end: defaultEnd,
  });

  useEffect(() => {
    setCloudBounds((prev) => {
      const nextStart = prevMonthStart < prev.start ? prevMonthStart : prev.start;
      const nextEnd = curMonthEnd > prev.end ? curMonthEnd : prev.end;
      if (nextStart === prev.start && nextEnd === prev.end) return prev;
      return { start: nextStart, end: nextEnd };
    });
  }, [prevMonthStart, curMonthEnd]);

  // --- Local Dexie mode (used only when Supabase client is not configured) ---
  const [localReady, setLocalReady] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (isSupabaseConfigured) return;
    let active = true;
    dexieExpenseRepository
      .ensureInitialized()
      .then(() => {
        if (active) setLocalReady(true);
      })
      .catch((err: unknown) => {
        if (active) {
          setLocalError(err instanceof Error ? err.message : 'Failed to initialize local database');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const localData = useLiveQuery(async () => {
    if (isSupabaseConfigured || !localReady) return null;
    const [entries, categories, groups, budgetConfig, profile] = await Promise.all([
      db.entries.toArray(),
      db.categories.toArray(),
      db.groups.toArray(),
      db.budgets.get('default'),
      db.profile.get('local-user'),
    ]);
    entries.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
    categories.sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999) || a.name.localeCompare(b.name));
    return {
      entries,
      categories,
      groups,
      budgetConfig: budgetConfig ?? DEFAULT_BUDGET_CONFIG,
      profile: profile ?? DEFAULT_PROFILE,
    };
  }, [localReady]);

  // --- Cloud Supabase mode (multi-user RLS isolated & range-scoped) ---
  const [cloudData, setCloudData] = useState<{
    userId: string;
    entries: Entry[];
    categories: Category[];
    groups: Group[];
    budgetConfig: BudgetConfig;
    profile: UserProfile;
  } | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const loadCloud = useCallback(async () => {
    if (!isSupabaseConfigured || !userId) {
      setCloudData(null);
      setCloudError(null);
      return;
    }
    const targetUserId = userId;
    try {
      const [entries, categories, groups, budgetConfig, profile] = await Promise.all([
        supabaseExpenseRepository.listEntriesInRange(cloudBounds.start, cloudBounds.end),
        supabaseExpenseRepository.listCategories(true),
        supabaseExpenseRepository.listGroups(),
        supabaseExpenseRepository.getBudgetConfig(),
        supabaseExpenseRepository.getProfile(),
      ]);
      setCloudData({ userId: targetUserId, entries, categories, groups, budgetConfig, profile });
      setCloudError(null);
    } catch (err: unknown) {
      setCloudError(err instanceof Error ? err.message : 'Failed to load account data.');
    }
  }, [userId, cloudBounds.start, cloudBounds.end]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    setCloudData((prev) => (prev && prev.userId === userId ? prev : null));
    void loadCloud();
    return subscribeDataChanged(() => {
      void loadCloud();
    });
  }, [loadCloud, userId]);

  if (isSupabaseConfigured) {
    if (!userId) {
      return {
        ready: true,
        error: null,
        entries: [],
        categories: [],
        activeCategories: [],
        groups: [],
        budgetConfig: DEFAULT_BUDGET_CONFIG,
        profile: DEFAULT_PROFILE,
      };
    }
    const activeData = cloudData && cloudData.userId === userId ? cloudData : null;
    const categories = activeData?.categories ?? [];
    return {
      ready: activeData !== null,
      error: cloudError,
      entries: activeData?.entries ?? [],
      categories,
      activeCategories: categories.filter((c) => !c.archived),
      groups: activeData?.groups ?? [],
      budgetConfig: activeData?.budgetConfig ?? DEFAULT_BUDGET_CONFIG,
      profile: activeData?.profile ?? DEFAULT_PROFILE,
    };
  }

  const categories = localData?.categories ?? [];
  return {
    ready: localReady && localData !== undefined && localData !== null,
    error: localError,
    entries: localData?.entries ?? [],
    categories,
    activeCategories: categories.filter((c) => !c.archived),
    groups: localData?.groups ?? [],
    budgetConfig: localData?.budgetConfig ?? DEFAULT_BUDGET_CONFIG,
    profile: localData?.profile ?? DEFAULT_PROFILE,
  };
}
