import { emitDataChanged } from '../lib/dataEvents';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  escapeCsvCell,
  isSafeAvatarSrc,
  sanitizeNote,
  validateAmountPaise,
  validateDateString,
  validateHexColor,
  validateMonthKey,
  validateShortText,
} from '../lib/validation';
import type {
  AppAvailability,
  BudgetConfig,
  Category,
  CategoryIconName,
  DuelConfig,
  Entry,
  Group,
  UserProfile,
} from '../types/domain';
import type {
  AuthResult,
  AuthService,
  CreateEntryInput,
  ExpenseRepository,
  ExportPayload,
  UpdateEntryInput,
} from './repository';
import { DEFAULT_BUDGET_CONFIG, DEFAULT_PROFILE } from './seed';

interface DbEntryRow {
  id: string;
  user_id: string;
  category_id: string;
  entry_date: string;
  amount_paise: number;
  note: string | null;
  created_at: string;
}

interface DbCategoryRow {
  id: string;
  user_id: string;
  group_id: string;
  name: string;
  icon: string;
  lumpy: boolean;
  archived: boolean;
  sort_order: number;
}

interface DbGroupRow {
  id: string;
  user_id: string;
  name: string;
  color: string;
}

interface DbMonthlyBudgetRow {
  month_key: string;
  budget_paise: number;
  duel_title: string | null;
  duel_target_type: 'categories' | 'groups' | null;
  duel_left_id: string | null;
  duel_right_id: string | null;
}

interface DbUserSettingsRow {
  default_monthly_budget_paise: number;
  lumpy_excluded: boolean;
}

interface DbProfileRow {
  id: string;
  display_name: string;
  email: string;
  avatar_url: string | null;
  theme: 'default' | 'spiderman';
}

function getClient() {
  if (!supabase) throw new Error('Cloud backend is not configured.');
  return supabase;
}

async function requireUserId(): Promise<string> {
  const client = getClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) {
    throw new Error('Authentication required. Please sign in.');
  }
  return data.user.id;
}

function mapEntry(row: DbEntryRow): Entry {
  return {
    id: row.id,
    date: row.entry_date,
    amountPaise: Number(row.amount_paise),
    categoryId: row.category_id,
    note: row.note ?? undefined,
    createdAt: Date.parse(row.created_at) || Date.now(),
    isDemo: false,
  };
}

function mapCategory(row: DbCategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon as CategoryIconName,
    lumpy: row.lumpy,
    groupId: row.group_id,
    archived: row.archived,
    order: row.sort_order,
  };
}

function mapGroup(row: DbGroupRow): Group {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
  };
}

export class SupabaseExpenseRepository implements ExpenseRepository {
  async ensureInitialized(): Promise<void> {
    if (!isSupabaseConfigured) return;
    await requireUserId();
  }

  async listEntries(): Promise<Entry[]> {
    const uid = await requireUserId();
    const { data, error } = await getClient()
      .from('entries')
      .select('id, user_id, category_id, entry_date, amount_paise, note, created_at')
      .eq('user_id', uid)
      .order('entry_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(2000);
    if (error) throw new Error(error.message);
    return (data as DbEntryRow[]).map(mapEntry);
  }

  async listEntriesInRange(startDate: string, endDate: string): Promise<Entry[]> {
    const uid = await requireUserId();
    const start = validateDateString(startDate);
    const end = validateDateString(endDate);
    const { data, error } = await getClient()
      .from('entries')
      .select('id, user_id, category_id, entry_date, amount_paise, note, created_at')
      .eq('user_id', uid)
      .gte('entry_date', start)
      .lte('entry_date', end)
      .order('entry_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(2500);
    if (error) throw new Error(error.message);
    return (data as DbEntryRow[]).map(mapEntry);
  }

  async addEntry(input: CreateEntryInput): Promise<Entry> {
    const uid = await requireUserId();
    const cleanDate = validateDateString(input.date);
    const cleanAmount = validateAmountPaise(input.amountPaise);
    const cleanCatId = validateShortText(input.categoryId, 'Category ID', 80);
    const cleanNote = sanitizeNote(input.note) ?? null;
    const idempotencyKey =
      input.idempotencyKey ??
      (typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

    const { data, error } = await getClient()
      .from('entries')
      .insert({
        user_id: uid,
        category_id: cleanCatId,
        entry_date: cleanDate,
        amount_paise: cleanAmount,
        note: cleanNote,
        idempotency_key: idempotencyKey,
      })
      .select('id, user_id, category_id, entry_date, amount_paise, note, created_at')
      .single();

    if (error) throw new Error(error.message);
    emitDataChanged();
    return mapEntry(data as DbEntryRow);
  }

  async restoreEntry(entry: Entry): Promise<void> {
    await this.addEntry({
      date: entry.date,
      amountPaise: entry.amountPaise,
      categoryId: entry.categoryId,
      note: entry.note,
    });
  }

  async restoreEntries(entries: Entry[]): Promise<void> {
    const uid = await requireUserId();
    if (entries.length === 0) return;
    const payload = entries.slice(0, 200).map((e) => ({
      user_id: uid,
      category_id: validateShortText(e.categoryId, 'Category ID', 80),
      entry_date: validateDateString(e.date),
      amount_paise: validateAmountPaise(e.amountPaise),
      note: sanitizeNote(e.note) ?? null,
    }));
    const { error } = await getClient().from('entries').insert(payload);
    if (error) throw new Error(error.message);
    emitDataChanged();
  }

  async updateEntry(id: string, patch: UpdateEntryInput): Promise<Entry> {
    const uid = await requireUserId();
    const updateBody: Record<string, unknown> = {};
    if (patch.date !== undefined) updateBody.entry_date = validateDateString(patch.date);
    if (patch.amountPaise !== undefined) updateBody.amount_paise = validateAmountPaise(patch.amountPaise);
    if (patch.categoryId !== undefined) updateBody.category_id = validateShortText(patch.categoryId, 'Category ID', 80);
    if (patch.note !== undefined) updateBody.note = sanitizeNote(patch.note) ?? null;

    const { data, error } = await getClient()
      .from('entries')
      .update(updateBody)
      .eq('id', id)
      .eq('user_id', uid)
      .select('id, user_id, category_id, entry_date, amount_paise, note, created_at')
      .single();

    if (error) throw new Error(error.message);
    emitDataChanged();
    return mapEntry(data as DbEntryRow);
  }

  async deleteEntry(id: string): Promise<Entry | undefined> {
    const uid = await requireUserId();
    const { data, error } = await getClient()
      .from('entries')
      .delete()
      .eq('id', id)
      .eq('user_id', uid)
      .select('id, user_id, category_id, entry_date, amount_paise, note, created_at')
      .maybeSingle();
    if (error) throw new Error(error.message);
    emitDataChanged();
    return data ? mapEntry(data as DbEntryRow) : undefined;
  }

  async deleteEntries(ids: string[]): Promise<Entry[]> {
    const uid = await requireUserId();
    if (ids.length === 0) return [];
    const { data, error } = await getClient()
      .from('entries')
      .delete()
      .in('id', ids)
      .eq('user_id', uid)
      .select('id, user_id, category_id, entry_date, amount_paise, note, created_at');
    if (error) throw new Error(error.message);
    emitDataChanged();
    return (data as DbEntryRow[]).map(mapEntry);
  }

  async listCategories(includeArchived = true): Promise<Category[]> {
    const uid = await requireUserId();
    let query = getClient()
      .from('categories')
      .select('id, user_id, group_id, name, icon, lumpy, archived, sort_order')
      .eq('user_id', uid)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true });
    if (!includeArchived) query = query.eq('archived', false);

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data as DbCategoryRow[]).map(mapCategory);
  }

  async addCategory(input: {
    name: string;
    icon: CategoryIconName;
    lumpy: boolean;
    groupId: string;
  }): Promise<Category> {
    const uid = await requireUserId();
    const { data, error } = await getClient()
      .from('categories')
      .insert({
        user_id: uid,
        group_id: validateShortText(input.groupId, 'Group ID', 80),
        name: validateShortText(input.name, 'Category name'),
        icon: validateShortText(input.icon, 'Icon', 32),
        lumpy: Boolean(input.lumpy),
      })
      .select('id, user_id, group_id, name, icon, lumpy, archived, sort_order')
      .single();
    if (error) throw new Error(error.message);
    emitDataChanged();
    return mapCategory(data as DbCategoryRow);
  }

  async updateCategory(
    id: string,
    patch: Partial<Pick<Category, 'name' | 'icon' | 'lumpy' | 'groupId' | 'archived' | 'order'>>
  ): Promise<Category> {
    const uid = await requireUserId();
    const body: Record<string, unknown> = {};
    if (patch.name !== undefined) body.name = validateShortText(patch.name, 'Category name');
    if (patch.icon !== undefined) body.icon = validateShortText(patch.icon, 'Icon', 32);
    if (patch.lumpy !== undefined) body.lumpy = Boolean(patch.lumpy);
    if (patch.groupId !== undefined) body.group_id = validateShortText(patch.groupId, 'Group ID', 80);
    if (patch.archived !== undefined) body.archived = Boolean(patch.archived);
    if (patch.order !== undefined) body.sort_order = Math.max(0, Math.round(patch.order));

    const { data, error } = await getClient()
      .from('categories')
      .update(body)
      .eq('id', id)
      .eq('user_id', uid)
      .select('id, user_id, group_id, name, icon, lumpy, archived, sort_order')
      .single();
    if (error) throw new Error(error.message);
    emitDataChanged();
    return mapCategory(data as DbCategoryRow);
  }

  async reorderCategories(updates: { id: string; groupId: string; order: number }[]): Promise<void> {
    const uid = await requireUserId();
    const client = getClient();
    for (const u of updates) {
      const { error } = await client
        .from('categories')
        .update({
          group_id: validateShortText(u.groupId, 'Group ID', 80),
          sort_order: Math.max(0, Math.round(u.order)),
        })
        .eq('id', u.id)
        .eq('user_id', uid);
      if (error) throw new Error(error.message);
    }
    emitDataChanged();
  }

  async archiveOrDeleteCategory(id: string): Promise<{ archived: boolean }> {
    const uid = await requireUserId();
    const client = getClient();
    const { count, error: countErr } = await client
      .from('entries')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', uid)
      .eq('category_id', id);
    if (countErr) throw new Error(countErr.message);

    if ((count ?? 0) > 0) {
      const { error } = await client
        .from('categories')
        .update({ archived: true })
        .eq('id', id)
        .eq('user_id', uid);
      if (error) throw new Error(error.message);
      emitDataChanged();
      return { archived: true };
    }

    const { error } = await client.from('categories').delete().eq('id', id).eq('user_id', uid);
    if (error) throw new Error(error.message);
    emitDataChanged();
    return { archived: false };
  }

  async listGroups(): Promise<Group[]> {
    const uid = await requireUserId();
    const { data, error } = await getClient()
      .from('groups')
      .select('id, user_id, name, color')
      .eq('user_id', uid)
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data as DbGroupRow[]).map(mapGroup);
  }

  async addGroup(input: { name: string; color: string }): Promise<Group> {
    const uid = await requireUserId();
    const { data, error } = await getClient()
      .from('groups')
      .insert({
        user_id: uid,
        name: validateShortText(input.name, 'Group name'),
        color: validateHexColor(input.color),
      })
      .select('id, user_id, name, color')
      .single();
    if (error) throw new Error(error.message);
    emitDataChanged();
    return mapGroup(data as DbGroupRow);
  }

  async updateGroup(id: string, patch: Partial<Pick<Group, 'name' | 'color'>>): Promise<Group> {
    const uid = await requireUserId();
    const body: Record<string, unknown> = {};
    if (patch.name !== undefined) body.name = validateShortText(patch.name, 'Group name');
    if (patch.color !== undefined) body.color = validateHexColor(patch.color);

    const { data, error } = await getClient()
      .from('groups')
      .update(body)
      .eq('id', id)
      .eq('user_id', uid)
      .select('id, user_id, name, color')
      .single();
    if (error) throw new Error(error.message);
    emitDataChanged();
    return mapGroup(data as DbGroupRow);
  }

  async deleteGroup(
    id: string
  ): Promise<{ movedCategoriesCount: number; fallbackGroupName?: string }> {
    const uid = await requireUserId();
    const client = getClient();
    const allGroups = await this.listGroups();

    if (!allGroups.some((g) => g.id === id)) {
      throw new Error('Group not found.');
    }
    if (allGroups.length <= 1) {
      throw new Error('Cannot delete your last remaining group.');
    }

    const { data: catRows, error: catErr } = await client
      .from('categories')
      .select('id')
      .eq('user_id', uid)
      .eq('group_id', id);
    if (catErr) throw new Error(catErr.message);

    const movedCategoriesCount = (catRows ?? []).length;
    let fallbackGroupName: string | undefined;

    if (movedCategoriesCount > 0) {
      const fallback =
        allGroups.find((g) => g.id !== id && g.name.trim().toLowerCase() === 'other') ??
        allGroups.find((g) => g.id !== id)!;
      fallbackGroupName = fallback.name;

      const { error: moveErr } = await client
        .from('categories')
        .update({ group_id: fallback.id })
        .eq('user_id', uid)
        .eq('group_id', id);
      if (moveErr) throw new Error(moveErr.message);
    }

    const { error: delErr } = await client.from('groups').delete().eq('id', id).eq('user_id', uid);
    if (delErr) throw new Error(delErr.message);

    emitDataChanged();
    return { movedCategoriesCount, fallbackGroupName };
  }

  async getBudgetConfig(): Promise<BudgetConfig> {
    const uid = await requireUserId();
    const client = getClient();
    const [{ data: settings, error: sErr }, { data: months, error: mErr }] = await Promise.all([
      client
        .from('user_settings')
        .select('default_monthly_budget_paise, lumpy_excluded')
        .eq('user_id', uid)
        .maybeSingle(),
      client
        .from('monthly_budgets')
        .select('month_key, budget_paise, duel_title, duel_target_type, duel_left_id, duel_right_id')
        .eq('user_id', uid),
    ]);
    if (sErr) throw new Error(sErr.message);
    if (mErr) throw new Error(mErr.message);

    const sRow = settings as DbUserSettingsRow | null;
    const monthlyBudgetsByMonth: Record<string, number> = {};
    const duelsByMonth: Record<string, DuelConfig> = {};

    for (const row of (months ?? []) as DbMonthlyBudgetRow[]) {
      monthlyBudgetsByMonth[row.month_key] = Number(row.budget_paise);
      if (row.duel_title && row.duel_target_type && row.duel_left_id && row.duel_right_id) {
        duelsByMonth[row.month_key] = {
          title: row.duel_title,
          targetType: row.duel_target_type,
          leftId: row.duel_left_id,
          rightId: row.duel_right_id,
        };
      }
    }

    return {
      ...DEFAULT_BUDGET_CONFIG,
      monthlyBudgetPaise: Number(
        sRow?.default_monthly_budget_paise ?? DEFAULT_BUDGET_CONFIG.monthlyBudgetPaise
      ),
      lumpyExcluded: sRow?.lumpy_excluded ?? true,
      monthlyBudgetsByMonth,
      duelsByMonth,
    };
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
    const uid = await requireUserId();
    const client = getClient();

    if (patch.monthlyBudgetPaise !== undefined || patch.lumpyExcluded !== undefined) {
      const upsertBody: Record<string, unknown> = { user_id: uid };
      if (patch.monthlyBudgetPaise !== undefined) {
        upsertBody.default_monthly_budget_paise = Math.max(
          10000,
          validateAmountPaise(patch.monthlyBudgetPaise)
        );
      }
      if (patch.lumpyExcluded !== undefined) {
        upsertBody.lumpy_excluded = Boolean(patch.lumpyExcluded);
      }
      const { error } = await client
        .from('user_settings')
        .upsert(upsertBody, { onConflict: 'user_id' });
      if (error) throw new Error(error.message);
    }

    const monthKeys = new Set<string>([
      ...Object.keys(patch.monthlyBudgetsByMonth ?? {}),
      ...Object.keys(patch.duelsByMonth ?? {}),
    ]);

    for (const mk of monthKeys) {
      validateMonthKey(mk);
      const budgetVal = patch.monthlyBudgetsByMonth?.[mk];
      const duelVal = patch.duelsByMonth?.[mk];
      const row: Record<string, unknown> = { user_id: uid, month_key: mk };
      if (budgetVal !== undefined) {
        row.budget_paise = Math.max(10000, validateAmountPaise(budgetVal));
      }
      if (duelVal) {
        row.duel_title = validateShortText(duelVal.title, 'Duel title', 60);
        row.duel_target_type = duelVal.targetType;
        row.duel_left_id = duelVal.leftId;
        row.duel_right_id = duelVal.rightId;
      }
      const { error } = await client
        .from('monthly_budgets')
        .upsert(row, { onConflict: 'user_id,month_key' });
      if (error) throw new Error(error.message);
    }

    emitDataChanged();
    return this.getBudgetConfig();
  }

  async getProfile(): Promise<UserProfile> {
    const uid = await requireUserId();
    const { data, error } = await getClient()
      .from('profiles')
      .select('id, display_name, email, avatar_url, theme')
      .eq('id', uid)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return DEFAULT_PROFILE;
    const row = data as DbProfileRow;
    return {
      id: 'local-user',
      name: row.display_name,
      email: row.email,
      avatarDataUrl: isSafeAvatarSrc(row.avatar_url) ? row.avatar_url : undefined,
      demoEnabled: false,
    };
  }

  async updateProfile(
    patch: Partial<Pick<UserProfile, 'name' | 'email' | 'avatarDataUrl' | 'demoEnabled'>> & {
      theme?: 'default' | 'spiderman';
    }
  ): Promise<UserProfile> {
    const uid = await requireUserId();
    const body: Record<string, unknown> = {};
    if (patch.name !== undefined) body.display_name = validateShortText(patch.name, 'Display name', 80);
    if (patch.avatarDataUrl !== undefined) {
      if (patch.avatarDataUrl && !isSafeAvatarSrc(patch.avatarDataUrl)) {
        throw new Error('Unsupported avatar format.');
      }
      body.avatar_url = patch.avatarDataUrl || null;
    }
    if (patch.theme !== undefined) {
      body.theme = patch.theme;
    }
    // Note: email updates are intentionally omitted here; auth.users email belongs to Google/Auth

    if (Object.keys(body).length > 0) {
      const { error } = await getClient().from('profiles').update(body).eq('id', uid);
      if (error) throw new Error(error.message);
      emitDataChanged();
    }
    return this.getProfile();
  }

  async setDemoDataEnabled(): Promise<void> {
    // Removed in production
  }

  async exportJSON(): Promise<ExportPayload> {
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

  async importJSON(): Promise<{ importedEntries: number }> {
    throw new Error('Direct unvalidated JSON import is disabled.');
  }

  async exportCSV(): Promise<string> {
    const entries = await this.listEntries();
    const categories = await this.listCategories(true);
    const groups = await this.listGroups();
    const catMap = new Map(categories.map((c) => [c.id, c]));
    const groupMap = new Map(groups.map((g) => [g.id, g]));
    const header = ['Date', 'Category', 'Group', 'Amount (INR)', 'Amount (Paise)', 'Note'].join(',');
    const rows = entries.map((e) => {
      const cat = catMap.get(e.categoryId);
      const grp = cat ? groupMap.get(cat.groupId) : undefined;
      return [
        e.date,
        escapeCsvCell(cat?.name ?? 'Unknown'),
        escapeCsvCell(grp?.name ?? 'Other'),
        (e.amountPaise / 100).toFixed(2),
        String(e.amountPaise),
        escapeCsvCell(e.note ?? ''),
      ].join(',');
    });
    return [header, ...rows].join('\n');
  }
}

export async function fetchAppAvailability(): Promise<AppAvailability> {
  try {
    const staticRes = await fetch('/system-status.json', { cache: 'no-store' });
    if (staticRes.ok) {
      const staticJson = (await staticRes.json()) as { maintenance?: boolean; message?: string };
      if (staticJson.maintenance) {
        return {
          state: 'MAINTENANCE',
          registration_mode: 'closed',
          maintenance_message:
            staticJson.message || 'Scheduled maintenance is in progress. Please check back soon.',
        };
      }
    }
  } catch {
    // ignore offline fetch fallback
  }

  if (!supabase) {
    return { state: 'NORMAL', registration_mode: 'open', maintenance_message: '' };
  }

  const { data, error } = await supabase.rpc('get_app_availability');
  if (error || !data) {
    return { state: 'NORMAL', registration_mode: 'open', maintenance_message: '' };
  }
  return data as AppAvailability;
}

export async function claimInviteForSignup(email: string, code: string): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('claim_invite_for_signup', {
    p_email: email,
    p_code: code,
  });
  if (error) throw new Error(error.message);
  return Boolean(data);
}

export async function signInWithGoogleOAuth(): Promise<void> {
  const client = getClient();
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) throw new Error(error.message);
}

export async function signInWithEmailPassword(
  email: string,
  password: string,
  captchaToken?: string
): Promise<void> {
  const client = getClient();
  const { error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
    options: captchaToken ? { captchaToken } : undefined,
  });
  if (error) throw new Error('Invalid email or password.');
}

export async function updateAuthenticatedPassword(newPassword: string): Promise<void> {
  if (newPassword.length < 10) {
    throw new Error('Password must be at least 10 characters long.');
  }
  const client = getClient();
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) throw new Error(error.message);
}

export async function deleteOwnAccountRemote(): Promise<void> {
  const client = getClient();
  const { error } = await client.functions.invoke('delete-account', { body: {} });
  if (error) throw new Error(error.message);
}

export async function purgeBrowserFinancialState(): Promise<void> {
  try {
    const keysToDelete: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      // Clear Supabase auth session keys without deleting unsynced local IndexedDB records or theme
      if (k && k.startsWith('sb-')) {
        keysToDelete.push(k);
      }
    }
    for (const k of keysToDelete) localStorage.removeItem(k);
    sessionStorage.clear();
  } catch {
    // ignore storage errors
  }
}

export class CloudAuthService implements AuthService {
  async logout(): Promise<AuthResult> {
    if (supabase) {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) {
        throw new Error(error.message || 'Sign out failed. Please try again.');
      }
    }
    await purgeBrowserFinancialState();
    return {
      localOnly: false,
      message: 'Signed out cleanly',
    };
  }
}
