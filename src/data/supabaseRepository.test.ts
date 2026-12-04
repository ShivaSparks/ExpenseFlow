import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = {
  sessionUserId: 'user-alice-uuid' as string | null,
  signOutError: null as { message: string } | null,
  queryCalls: [] as { table: string; op: string; args: unknown[] }[],
  rpcCalls: [] as { fn: string; params?: unknown }[],
  updateUserCalls: [] as unknown[],
  oauthCalls: [] as unknown[],
  passwordSignInCalls: [] as unknown[],
  signOutCalls: [] as unknown[],
  deleteAccountInvoked: false,
};

function createQueryChain(table: string, defaultRows: unknown[] = []) {
  const chain: Record<string, unknown> = {
    select: (...args: unknown[]) => {
      state.queryCalls.push({ table, op: 'select', args });
      return chain;
    },
    insert: (...args: unknown[]) => {
      state.queryCalls.push({ table, op: 'insert', args });
      return chain;
    },
    update: (...args: unknown[]) => {
      state.queryCalls.push({ table, op: 'update', args });
      return chain;
    },
    delete: (...args: unknown[]) => {
      state.queryCalls.push({ table, op: 'delete', args });
      return chain;
    },
    eq: (...args: unknown[]) => {
      state.queryCalls.push({ table, op: 'eq', args });
      return chain;
    },
    in: (...args: unknown[]) => {
      state.queryCalls.push({ table, op: 'in', args });
      return chain;
    },
    gte: (...args: unknown[]) => {
      state.queryCalls.push({ table, op: 'gte', args });
      return chain;
    },
    lte: (...args: unknown[]) => {
      state.queryCalls.push({ table, op: 'lte', args });
      return chain;
    },
    order: (...args: unknown[]) => {
      state.queryCalls.push({ table, op: 'order', args });
      return chain;
    },
    limit: (...args: unknown[]) => {
      state.queryCalls.push({ table, op: 'limit', args });
      return Promise.resolve({ data: defaultRows, error: null });
    },
    single: () => {
      const inserted = [...state.queryCalls]
        .reverse()
        .find((c) => c.table === table && c.op === 'insert');
      const payload = (inserted?.args?.[0] ?? {}) as Record<string, unknown>;
      return Promise.resolve({
        data: {
          id: 'new-entry-id',
          user_id: payload.user_id ?? state.sessionUserId,
          category_id: payload.category_id ?? 'cat-lunch',
          entry_date: payload.entry_date ?? '2026-12-04',
          amount_paise: payload.amount_paise ?? 15000,
          note: payload.note ?? null,
          created_at: '2026-12-04T10:00:00Z',
        },
        error: null,
      });
    },
    maybeSingle: () => Promise.resolve({ data: defaultRows[0] ?? null, error: null }),
  };
  return chain;
}

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getUser: async () => ({
        data: {
          user: state.sessionUserId ? { id: state.sessionUserId } : null,
        },
        error: null,
      }),
      getSession: async () => ({
        data: {
          session: state.sessionUserId ? { user: { id: state.sessionUserId } } : null,
        },
      }),
      updateUser: async (attrs: unknown) => {
        state.updateUserCalls.push(attrs);
        return { error: null };
      },
      signInWithOAuth: async (opts: unknown) => {
        state.oauthCalls.push(opts);
        return { error: null };
      },
      signInWithPassword: async (opts: { email: string; password: string }) => {
        state.passwordSignInCalls.push(opts);
        if (opts.password === 'wrong-password') {
          return { error: { message: 'Invalid login credentials' } };
        }
        return { error: null };
      },
      signOut: async (opts: unknown) => {
        state.signOutCalls.push(opts);
        return { error: state.signOutError };
      },
    },
    from: (table: string) => createQueryChain(table),
    rpc: async (fn: string, params?: unknown) => {
      state.rpcCalls.push({ fn, params });
      return {
        data: { state: 'NORMAL', registration_mode: 'open', maintenance_message: '' },
        error: null,
      };
    },
    functions: {
      invoke: async () => {
        state.deleteAccountInvoked = true;
        return { error: null };
      },
    },
  },
}));

import {
  CloudAuthService,
  fetchAppAvailability,
  signInWithEmailPassword,
  signInWithGoogleOAuth,
  SupabaseExpenseRepository,
  updateAuthenticatedPassword,
} from './supabaseRepository';

describe('SupabaseExpenseRepository & Auth security controls', () => {
  const storeMock = new Map<string, string>();
  const deleteDatabaseSpy = vi.fn();

  beforeEach(() => {
    state.sessionUserId = 'user-alice-uuid';
    state.signOutError = null;
    state.queryCalls = [];
    state.rpcCalls = [];
    state.updateUserCalls = [];
    state.oauthCalls = [];
    state.passwordSignInCalls = [];
    state.signOutCalls = [];
    state.deleteAccountInvoked = false;
    storeMock.clear();
    deleteDatabaseSpy.mockReset();

    vi.stubGlobal('window', { location: { origin: 'https://expenseflow.pages.dev' } });
    vi.stubGlobal('indexedDB', {
      deleteDatabase: deleteDatabaseSpy,
    });
    vi.stubGlobal('localStorage', {
      get length() {
        return storeMock.size;
      },
      key: (i: number) => Array.from(storeMock.keys())[i] ?? null,
      getItem: (k: string) => storeMock.get(k) ?? null,
      setItem: (k: string, v: string) => storeMock.set(k, v),
      removeItem: (k: string) => storeMock.delete(k),
    });
    vi.stubGlobal('sessionStorage', {
      clear: vi.fn(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('rejects unauthenticated repository calls immediately', async () => {
    state.sessionUserId = null;
    const repo = new SupabaseExpenseRepository();
    await expect(repo.listEntries()).rejects.toThrow('Authentication required');
    await expect(
      repo.addEntry({ date: '2026-12-04', amountPaise: 5000, categoryId: 'cat-lunch' })
    ).rejects.toThrow('Authentication required');
  });

  it('scopes entry queries and inserts strictly to the active user across account switches', async () => {
    const repo = new SupabaseExpenseRepository();
    await repo.listEntriesInRange('2026-12-01', '2026-12-31');

    expect(state.queryCalls).toContainEqual({
      table: 'entries',
      op: 'eq',
      args: ['user_id', 'user-alice-uuid'],
    });

    // Switch authenticated user to Bob cleanly
    state.sessionUserId = 'user-bob-uuid';
    state.queryCalls = [];

    const created = await repo.addEntry({
      date: '2026-12-04',
      amountPaise: 15000,
      categoryId: 'cat-lunch',
      note: 'Bob lunch',
      idempotencyKey: 'mig-bob-1',
    });

    expect(created.amountPaise).toBe(15000);
    await repo.listEntries();

    const bobEqCalls = state.queryCalls.filter((c) => c.table === 'entries' && c.op === 'eq');
    expect(bobEqCalls).toEqual([['user_id', 'user-bob-uuid'].length ? { table: 'entries', op: 'eq', args: ['user_id', 'user-bob-uuid'] } : null]);
    const insertCall = state.queryCalls.find((c) => c.table === 'entries' && c.op === 'insert');
    expect(insertCall?.args?.[0]).toMatchObject({
      user_id: 'user-bob-uuid',
      idempotency_key: 'mig-bob-1',
    });
  });

  it('blocks direct unvalidated JSON import into Supabase', async () => {
    const repo = new SupabaseExpenseRepository();
    await expect(repo.importJSON()).rejects.toThrow('Direct unvalidated JSON import is disabled.');
  });

  it('enforces minimum password length and supports email/password login for configured users', async () => {
    await expect(updateAuthenticatedPassword('short')).rejects.toThrow(
      'Password must be at least 10 characters'
    );
    expect(state.updateUserCalls).toHaveLength(0);

    await updateAuthenticatedPassword('StrongPass!2026');
    expect(state.updateUserCalls).toEqual([{ password: 'StrongPass!2026' }]);

    await signInWithEmailPassword('alice@gmail.com', 'StrongPass!2026', 'turnstile-tok');
    expect(state.passwordSignInCalls[0]).toMatchObject({
      email: 'alice@gmail.com',
      password: 'StrongPass!2026',
    });

    await expect(signInWithEmailPassword('alice@gmail.com', 'wrong-password')).rejects.toThrow(
      'Invalid email or password.'
    );
  });

  it('performs successful logout while clearing Supabase tokens and preserving IndexedDB local data', async () => {
    await signInWithGoogleOAuth();
    expect(state.oauthCalls[0]).toMatchObject({
      provider: 'google',
    });

    storeMock.set('sb-proj-auth-token', '{"access_token":"secret"}');
    storeMock.set('expenseflow_theme', 'spiderman');

    const auth = new CloudAuthService();
    const res = await auth.logout();

    expect(res.localOnly).toBe(false);
    expect(res.message).toBe('Signed out cleanly');
    expect(state.signOutCalls).toEqual([{ scope: 'local' }]);
    expect(storeMock.has('sb-proj-auth-token')).toBe(false);
    expect(storeMock.get('expenseflow_theme')).toBe('spiderman');
    // Unsynced IndexedDB financial database must never be deleted during logout
    expect(deleteDatabaseSpy).not.toHaveBeenCalled();
  });

  it('propagates logout failures instead of wiping session cache silently', async () => {
    state.signOutError = { message: 'Network error while signing out' };
    storeMock.set('sb-proj-auth-token', '{"access_token":"active"}');

    const auth = new CloudAuthService();
    await expect(auth.logout()).rejects.toThrow('Network error while signing out');
    expect(storeMock.has('sb-proj-auth-token')).toBe(true);
    expect(deleteDatabaseSpy).not.toHaveBeenCalled();
  });

  it('honors static /system-status.json maintenance mode without querying RPC', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ maintenance: true, message: 'Scheduled DB maintenance' }),
      })
    );

    const status = await fetchAppAvailability();
    expect(status.state).toBe('MAINTENANCE');
    expect(status.registration_mode).toBe('closed');
    expect(status.maintenance_message).toBe('Scheduled DB maintenance');
    expect(state.rpcCalls).toHaveLength(0);
  });
});
