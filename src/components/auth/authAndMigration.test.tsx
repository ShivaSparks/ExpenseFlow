import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const mockDexieData = {
  entries: [
    {
      id: 'demo-1',
      date: '2026-12-01',
      amountPaise: 99900,
      categoryId: 'cat-lunch',
      createdAt: 1,
      isDemo: true,
    },
    {
      id: 'real-1',
      date: '2026-12-02',
      amountPaise: 24500,
      categoryId: 'cat-lunch',
      note: 'Lunch',
      createdAt: 2,
      isDemo: false,
    },
    {
      id: 'real-bad',
      date: '2026-12-03',
      amountPaise: -500,
      categoryId: 'cat-lunch',
      createdAt: 3,
      isDemo: false,
    },
  ],
  categories: [
    {
      id: 'cat-lunch',
      name: 'Lunch',
      icon: 'utensils' as const,
      lumpy: false,
      groupId: 'grp-food',
      archived: false,
    },
  ],
  groups: [{ id: 'grp-food', name: 'Food', color: '#22C55E' }],
};

vi.mock('../../data/repositoryClient', () => ({
  authService: {
    logout: vi.fn(async () => ({ localOnly: false, message: 'Signed out cleanly' })),
  },
  dexieExpenseRepository: {
    listEntries: vi.fn(async () => mockDexieData.entries),
    listCategories: vi.fn(async () => mockDexieData.categories),
    listGroups: vi.fn(async () => mockDexieData.groups),
    exportJSON: vi.fn(async () => ({})),
  },
  supabaseExpenseRepository: {
    listGroups: vi.fn(async () => []),
    listCategories: vi.fn(async () => []),
    addGroup: vi.fn(),
    addCategory: vi.fn(),
    addEntry: vi.fn(),
  },
}));

vi.mock('../../lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: null,
}));

import { AuthScreen } from './AuthScreen';
import { inspectLegacyIndexedDB, LocalMigrationPrompt } from './LocalMigrationPrompt';
import { MonthTransitionEffect } from '../layout/MonthTransitionEffect';
import { ProfileMenu } from '../layout/ProfileMenu';

describe('Authentication Screen & Account Menu UI', () => {
  it('renders the revamped landing page with the real MonthWheel, live dummy DashboardPage, and Google-only auth', () => {
    const html = renderToStaticMarkup(
      createElement(AuthScreen, {
        availability: { state: 'NORMAL', registration_mode: 'open', maintenance_message: '' },
      })
    );

    expect(html).toContain('Your money.');
    expect(html).toContain('Your clarity.');
    expect(html).toContain('Try dialing the wheel');
    expect(html).toContain('Drag the wheel arc to dial months');
    expect(html).toContain('mobileWheelRimFade');
    expect(html).toContain('aria-label="Rotary month wheel"');
    expect(html).toContain('Dial Month');
    expect(html.toLowerCase()).toContain('of budget');
    expect(html.toLowerCase()).toContain('pace projection');
    expect(html.toLowerCase()).toContain('campus duel');
    expect(html).toContain('This Week · Mon–Sun');
    expect(html).toContain('Continue with Google');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('Login');
    expect(html).toContain('Create account');
    expect(html).not.toContain('type="password"');
    expect(html).not.toContain('5-Second Clarity');
    expect(html).not.toContain('Private Personal Finance');
    expect(html).not.toContain('superuser');
  });

  it('renders maintenance notice cleanly when system state is MAINTENANCE', () => {
    const html = renderToStaticMarkup(
      createElement(AuthScreen, {
        availability: {
          state: 'MAINTENANCE',
          registration_mode: 'closed',
          maintenance_message: 'Upgrading database.',
        },
      })
    );

    expect(html).toContain('Scheduled Maintenance');
    expect(html).toContain('Upgrading database.');
  });

  it('renders a minimal top-right account avatar trigger without exposing admin labels or separate profile pages', () => {
    const html = renderToStaticMarkup(
      createElement(ProfileMenu, {
        profile: {
          id: 'local-user',
          name: 'Shanjith Kumar',
          email: 'shanjith@gmail.com',
          demoEnabled: false,
        },
        onNotify: vi.fn(),
      })
    );

    expect(html).toContain('aria-label="Open account menu"');
    expect(html).toContain('SK');
    expect(html.toLowerCase()).not.toContain('profile page');
    expect(html.toLowerCase()).not.toContain('superuser');
  });

  it('omits the old hollow ring wave in MonthTransitionEffect and leaves mobile overlays silent', () => {
    const html = renderToStaticMarkup(
      createElement(MonthTransitionEffect, {
        pulseKey: 1,
        selectedMonth: '2026-11',
        status: 'lime',
        theme: 'default',
      })
    );

    expect(html).toContain('November 2026');
    expect(html).toContain('hidden min-[1101px]:block');
    expect(html).not.toContain('w-72 h-72 rounded-full border');
    expect(html).not.toContain('w-64 h-64 rounded-full border');
  });
});

describe('Legacy IndexedDB migration detection and safety checks', () => {
  it('detects only non-demo valid local transactions and isolates invalid records', async () => {
    const summary = await inspectLegacyIndexedDB();
    expect(summary).not.toBeNull();
    expect(summary?.validEntries).toHaveLength(1);
    expect(summary?.validEntries[0]?.id).toBe('real-1');
    expect(summary?.invalidEntryCount).toBe(1);
    expect(summary?.totalPaise).toBe(24500);
    expect(summary?.earliestDate).toBe('2026-12-02');
    expect(summary?.latestDate).toBe('2026-12-02');
  });

  it('renders transaction count, total INR amount, recovery export, and import preview', async () => {
    const summary = await inspectLegacyIndexedDB();
    expect(summary).not.toBeNull();
    if (!summary) return;

    const html = renderToStaticMarkup(
      createElement(LocalMigrationPrompt, {
        userId: 'user-alice-uuid',
        summary,
        onPostpone: vi.fn(),
        onCompleted: vi.fn(),
        onNotify: vi.fn(),
      })
    );

    expect(html).toContain('Import Local Browser Data?');
    expect(html).toContain('Validated entries');
    expect(html).toContain('₹245');
    expect(html).toContain('Download Recovery Backup First (JSON)');
    expect(html).toContain('Remind Me Later');
    expect(html).toContain('Import to My Account');
  });
});
