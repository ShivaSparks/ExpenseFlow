import { FileText, FolderKanban, ListOrdered, Palette, Wallet } from 'lucide-react';
import type { AppTheme, BudgetConfig, Category, Entry, Group, UserProfile } from '../types/domain';
import { EntriesSection } from '../components/manage/EntriesSection';
import { CategoriesGroupsSection } from '../components/manage/CategoriesGroupsSection';
import { BudgetsSection } from '../components/manage/BudgetsSection';
import { DataSection } from '../components/manage/DataSection';
import { ThemesSection } from '../components/manage/ThemesSection';

export type ManageTab = 'entries' | 'categories' | 'budgets' | 'data' | 'themes';

interface ManagePageProps {
  activeTab: ManageTab;
  onChangeTab: (tab: ManageTab) => void;
  entries: Entry[];
  categories: Category[];
  groups: Group[];
  budgetConfig: BudgetConfig;
  profile: UserProfile;
  selectedMonth: string;
  theme: AppTheme;
  onSelectTheme: (theme: AppTheme) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onOpenQuickAdd: () => void;
  onNotify: (
    message: string,
    tone?: 'lime' | 'neutral' | 'coral',
    action?: { label: string; onAction: () => void }
  ) => void;
}

const SUB_NAV: { id: ManageTab; label: string; Icon: typeof ListOrdered }[] = [
  { id: 'entries', label: 'Entries', Icon: ListOrdered },
  { id: 'categories', label: 'Categories & Groups', Icon: FolderKanban },
  { id: 'budgets', label: 'Budgets', Icon: Wallet },
  { id: 'data', label: 'Export', Icon: FileText },
  { id: 'themes', label: 'Themes', Icon: Palette },
];

export function ManagePage({
  activeTab,
  onChangeTab,
  entries,
  categories,
  groups,
  budgetConfig,
  profile,
  selectedMonth,
  theme,
  onSelectTheme,
  searchInputRef,
  onOpenQuickAdd,
  onNotify,
}: ManagePageProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif-display text-3xl sm:text-4xl text-[#EDE8DF]">Manage</h1>
      </div>

      <div className="grid grid-cols-1 min-[900px]:grid-cols-[230px_1fr] gap-6 items-start">
        {/* Left Sub-Nav on Desktop (>= 900px), 2x2 Grid on Mobile (< 700px), Horizontal on Tablet */}
        <aside className="min-[900px]:sticky min-[900px]:top-24">
          <nav
            aria-label="Manage sections"
            className="grid grid-cols-2 min-[700px]:flex min-[900px]:flex-col gap-1.5 glass-card rounded-2xl p-2"
          >
            {SUB_NAV.map(({ id, label, Icon }, idx) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeTab(id)}
                  className={`min-h-[44px] flex items-center justify-center min-[900px]:justify-start gap-2 rounded-xl px-3 text-xs sm:text-sm font-medium whitespace-nowrap transition-all cursor-pointer ${
                    idx === SUB_NAV.length - 1 ? 'col-span-2 min-[700px]:col-span-1' : ''
                  } ${
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-semibold shadow-[0_0_24px_var(--accent-glow)]'
                      : 'text-[#8E92A4] hover:text-[#EDE8DF] hover:bg-[#EDE8DF]/6'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Active Sub-Section */}
        <section className="min-w-0">
          {activeTab === 'entries' && (
            <EntriesSection
              entries={entries}
              categories={categories}
              selectedMonth={selectedMonth}
              searchInputRef={searchInputRef}
              onOpenQuickAdd={onOpenQuickAdd}
              onNotify={onNotify}
            />
          )}
          {activeTab === 'categories' && (
            <CategoriesGroupsSection
              categories={categories}
              groups={groups}
              entries={entries}
              selectedMonth={selectedMonth}
              onNotify={onNotify}
            />
          )}
          {activeTab === 'budgets' && (
            <BudgetsSection
              budgetConfig={budgetConfig}
              selectedMonth={selectedMonth}
              onNotify={onNotify}
            />
          )}
          {activeTab === 'data' && (
            <DataSection
              profile={profile}
              entries={entries}
              categories={categories}
              groups={groups}
              budgetConfig={budgetConfig}
              selectedMonth={selectedMonth}
              onNotify={onNotify}
            />
          )}
          {activeTab === 'themes' && (
            <ThemesSection
              theme={theme}
              onSelectTheme={onSelectTheme}
              onNotify={onNotify}
            />
          )}
        </section>
      </div>
    </div>
  );
}
