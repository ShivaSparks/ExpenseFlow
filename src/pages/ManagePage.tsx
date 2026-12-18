import { useEffect, useRef } from 'react';
import { motion, stagger, useAnimate } from 'motion/react';
import { FileText, FolderKanban, ListOrdered, Palette, Wallet } from 'lucide-react';
import { useMediaQuery } from '../hooks/useMediaQuery';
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
  onSelectTheme: (theme: AppTheme, origin?: { x: number; y: number }) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onOpenQuickAdd: () => void;
  categoriesHighlightKey?: number;
  onHighlightConsumed?: () => void;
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
  categoriesHighlightKey,
  onHighlightConsumed,
  onNotify,
}: ManagePageProps) {
  const isCompactManage = useMediaQuery('(max-width: 899px)');
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [sectionScope, animate] = useAnimate<HTMLElement>();
  const prevTabRef = useRef<ManageTab>(activeTab);
  const switchMetaRef = useRef<{ leanDir: 1 | -1; tabSwitchId: number }>({
    leanDir: 1,
    tabSwitchId: 0,
  });

  const handleSelectTab = (nextTab: ManageTab) => {
    if (nextTab === activeTab) return;
    const prevIdx = SUB_NAV.findIndex((t) => t.id === activeTab);
    const nextIdx = SUB_NAV.findIndex((t) => t.id === nextTab);
    switchMetaRef.current = {
      leanDir: nextIdx >= prevIdx ? 1 : -1,
      tabSwitchId: switchMetaRef.current.tabSwitchId + 1,
    };

    if (
      isCompactManage &&
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      try {
        navigator.vibrate(12);
      } catch {
        // Ignore unsupported haptic environments
      }
    }

    onChangeTab(nextTab);
  };

  useEffect(() => {
    if (prevTabRef.current === activeTab) return;
    prevTabRef.current = activeTab;

    const root = sectionScope.current;
    if (!root) return;

    if (reducedMotion) {
      void animate(root, { opacity: [0.55, 1] }, { duration: 0.14, ease: 'easeOut' });
      return;
    }

    const { leanDir } = switchMetaRef.current;
    const cards = Array.from(root.querySelectorAll<HTMLElement>('.glass-card'));
    const targets = cards.length > 0 ? cards.slice(0, 6) : [root];

    if (isCompactManage) {
      void (async () => {
        try {
          await animate(
            targets,
            {
              opacity: [0, 1],
              y: [-10, 7, 0],
              x: [leanDir * -4, leanDir * 4, 0],
              scale: [0.975, 1.016, 1],
              rotate: [0, leanDir * 0.4, 0],
            },
            {
              duration: 0.38,
              delay: stagger(0.055),
              times: [0, 0.36, 1],
              ease: [0.22, 1, 0.36, 1],
            }
          );
        } catch {
          // Ignore if unmounted during transition
        }
      })();
      return;
    }

    void animate(
      targets,
      {
        opacity: [0, 1],
        x: [-12, 3, 0],
        y: [leanDir * 4, 0],
        scale: [0.99, 1],
      },
      {
        duration: 0.28,
        delay: stagger(0.04),
        ease: [0.22, 1, 0.36, 1],
      }
    );
  }, [activeTab, isCompactManage, reducedMotion, animate, sectionScope]);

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
                  onClick={() => handleSelectTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative z-10 min-h-[44px] flex items-center justify-center min-[900px]:justify-start gap-2 rounded-xl px-3 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    idx === SUB_NAV.length - 1 ? 'col-span-2 min-[700px]:col-span-1' : ''
                  } ${
                    active
                      ? 'text-[var(--accent-ink)] font-semibold'
                      : 'text-[#8E92A4] hover:text-[#EDE8DF] hover:bg-[#EDE8DF]/6'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="manage-subnav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 -z-10 rounded-xl bg-[var(--accent)]"
                    />
                  )}
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Active Sub-Section */}
        <section ref={sectionScope} key={activeTab} className="min-w-0">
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
              highlightRequestKey={categoriesHighlightKey}
              onHighlightConsumed={onHighlightConsumed}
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
