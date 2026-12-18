import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AuthScreen } from './components/auth/AuthScreen';
import {
  inspectLegacyIndexedDB,
  LocalMigrationPrompt,
  type LegacyMigrationSummary,
} from './components/auth/LocalMigrationPrompt';
import { Atmosphere } from './components/layout/Atmosphere';
import { BottomNav } from './components/layout/BottomNav';
import { MonthTransitionEffect } from './components/layout/MonthTransitionEffect';
import { MonthWheel, type MonthSelectMeta } from './components/layout/MonthWheel';
import {
  PanicEasterEgg,
  applyFunnyTextOverride,
  type PanicStage,
} from './components/layout/PanicEasterEgg';
import { TopBar } from './components/layout/TopBar';
import { WebSlingTransition, type WebSlingShot } from './components/layout/WebSlingTransition';
import { QuickAddOverlay } from './components/quick-add/QuickAddOverlay';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { ToastHost, type ToastMessage } from './components/ui/ToastHost';
import { WaveStage } from './components/ui/WaveStage';
import { fetchAppAvailability, purgeBrowserFinancialState } from './data/supabaseRepository';
import { useExpenseData } from './hooks/useExpenseData';
import { useKeyboardShortcuts, type AppPage } from './hooks/useKeyboardShortcuts';
import { useMediaQuery } from './hooks/useMediaQuery';
import { useMonthWave } from './hooks/useMonthWave';
import { calculateMonthMetrics, resolveMonthBudget } from './lib/calculations';
import { getMonthKey, getTodayString } from './lib/format';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { DashboardPage } from './pages/DashboardPage';
import type { ManageTab } from './pages/ManagePage';
import type { AppAvailability, AppTheme } from './types/domain';

const THEME_STORAGE_KEY = 'expenseflow_theme';

function loadInitialTheme(): AppTheme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'spiderman' || saved === 'default') return saved;
  } catch {
    // ignore storage errors
  }
  return 'default';
}

const AnalyticsPage = lazy(() =>
  import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const ManagePage = lazy(() =>
  import('./pages/ManagePage').then((m) => ({ default: m.ManagePage }))
);
const SysOpsPanel = lazy(() => import('./components/manage/SysOpsPanel'));

export function App() {
  const currentMonthKey = getMonthKey(getTodayString());
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);

  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [localSignedOut, setLocalSignedOut] = useState(false);
  const prevAuthUserRef = useRef<string | null>(null);
  const [availability, setAvailability] = useState<AppAvailability>({
    state: 'NORMAL',
    registration_mode: 'open',
    maintenance_message: '',
  });
  const [migrationSummary, setMigrationSummary] = useState<LegacyMigrationSummary | null>(null);
  const [migrationSnoozed, setMigrationSnoozed] = useState(false);
  const [hasSysAccess, setHasSysAccess] = useState(false);
  const [sysPanelOpen, setSysPanelOpen] = useState(false);

  const store = useExpenseData({ userId: authUserId, selectedMonth });
  const [page, setPage] = useState<AppPage>('dashboard');
  const [manageTab, setManageTab] = useState<ManageTab>('entries');
  const [categoriesHighlightKey, setCategoriesHighlightKey] = useState(0);
  const [theme, setTheme] = useState<AppTheme>(loadInitialTheme);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [excludeLumpy, setExcludeLumpy] = useState(true);

  const [wheelPulseKey, setWheelPulseKey] = useState(0);
  const [monthDir, setMonthDir] = useState(1);
  const [waveVelocity, setWaveVelocity] = useState(0.45);
  const isMobileViewport = useMediaQuery('(max-width: 1100px)');
  const transitionKindRef = useRef<'page' | 'month'>('month');
  const secondaryWave = useMonthWave({
    targetMonth: selectedMonth,
    velocity: waveVelocity,
    enabled: isMobileViewport && page !== 'dashboard',
  });
  const [panicStage, setPanicStage] = useState<PanicStage>('idle');
  const [panicRevealCount, setPanicRevealCount] = useState(0);
  const panicTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [webSling, setWebSling] = useState<WebSlingShot | null>(null);
  const [swingPull, setSwingPull] = useState<{ x: number; y: number; rot: number; dir: number }>({
    x: 0,
    y: 10,
    rot: 0,
    dir: 1,
  });
  const [themeWaveOrigin, setThemeWaveOrigin] = useState<{
    x: number;
    y: number;
    targetTheme: AppTheme;
  } | null>(null);
  const slingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const slingSeqRef = useRef(0);

  const handleSelectTheme = useCallback(
    (nextTheme: AppTheme, origin?: { x: number; y: number }) => {
      if (nextTheme === theme) return;

      const docWithVt = document as Document & {
        startViewTransition?: (update: () => void) => {
          ready: Promise<void>;
          finished: Promise<void>;
        };
      };

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (!docWithVt.startViewTransition || prefersReducedMotion) {
        setTheme(nextTheme);
        return;
      }

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const x = origin?.x ?? vw / 2;
      const y = origin?.y ?? vh / 2;
      const maxRadius = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y));
      const targetScale = Math.max(1, maxRadius / 112);

      document.documentElement.dataset.themeTransition = 'true';

      const transition = docWithVt.startViewTransition(() => {
        document.documentElement.dataset.theme = nextTheme;
        flushSync(() => {
          setThemeWaveOrigin({ x, y, targetTheme: nextTheme });
          setTheme(nextTheme);
        });
      });

      const timing = {
        duration: 860,
        easing: 'cubic-bezier(0.35, 0.05, 0.25, 1)',
      } as const;

      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${maxRadius}px at ${x}px ${y}px)`,
              ],
              filter: ['brightness(1.16) saturate(1.14)', 'brightness(1) saturate(1)'],
            },
            {
              ...timing,
              pseudoElement: '::view-transition-new(root)',
            }
          );

          document.documentElement.animate(
            {
              filter: ['brightness(1)', 'brightness(0.7)'],
              opacity: [1, 0.85],
            },
            {
              ...timing,
              pseudoElement: '::view-transition-old(root)',
            }
          );

          document.documentElement.animate(
            {
              transform: ['scale(0.05)', `scale(${targetScale.toFixed(3)})`],
              opacity: [0.95, 0.85, 0],
            },
            {
              ...timing,
              pseudoElement: '::view-transition-new(theme-wave)',
            }
          );
        })
        .catch(() => {
          // Ignore transition abort if interrupted by rapid clicks
        });

      transition.finished.finally(() => {
        delete document.documentElement.dataset.themeTransition;
        setThemeWaveOrigin(null);
      });
    },
    [theme]
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    return () => {
      panicTimersRef.current.forEach(clearTimeout);
      if (slingTimerRef.current) clearTimeout(slingTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setExcludeLumpy(store.budgetConfig.lumpyExcluded);
  }, [store.budgetConfig.lumpyExcluded]);

  // Availability & Supabase Auth session wiring
  useEffect(() => {
    let active = true;
    const refreshAvailability = () => {
      void fetchAppAvailability().then((res) => {
        if (active) setAvailability(res);
      });
    };
    refreshAvailability();
    const timer = setInterval(refreshAvailability, 90_000);

    if (!isSupabaseConfigured || !supabase) {
      return () => {
        active = false;
        clearInterval(timer);
      };
    }

    const syncUser = (nextUid: string | null) => {
      const switchedUser = prevAuthUserRef.current !== null && prevAuthUserRef.current !== nextUid;
      if (switchedUser) {
        void purgeBrowserFinancialState();
      }
      prevAuthUserRef.current = nextUid;
      if (active) {
        setAuthUserId(nextUid);
        setAuthReady(true);
        if (!nextUid || switchedUser) {
          setHasSysAccess(false);
          setSysPanelOpen(false);
          setMigrationSummary(null);
          setMigrationSnoozed(false);
          setQuickAddOpen(false);
        }
      }
    };

    void supabase.auth.getSession().then(({ data }) => {
      syncUser(data.session?.user?.id ?? null);
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      syncUser(session?.user?.id ?? null);
    });

    return () => {
      active = false;
      clearInterval(timer);
      authSub.subscription.unsubscribe();
    };
  }, []);

  // Silent backend check + one-time legacy IndexedDB inspection after login
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !authUserId) return;
    let active = true;

    void supabase.rpc('sys_check_access').then(({ data, error }) => {
      if (!active) return;
      const allowed = !error && data === true;
      setHasSysAccess(allowed);
      if (allowed && window.location.hash === '#ops') {
        setSysPanelOpen(true);
      }
    });

    try {
      const snoozed = sessionStorage.getItem(`ef_mig_snooze:${authUserId}`) === '1';
      if (!snoozed) {
        void inspectLegacyIndexedDB().then((summary) => {
          if (active && summary) setMigrationSummary(summary);
        });
      }
    } catch {
      void inspectLegacyIndexedDB().then((summary) => {
        if (active && summary) setMigrationSummary(summary);
      });
    }

    return () => {
      active = false;
    };
  }, [authUserId]);

  useEffect(() => {
    if (!hasSysAccess) return;
    const onHash = () => {
      if (window.location.hash === '#ops') setSysPanelOpen(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.shiftKey && e.altKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        setSysPanelOpen((v) => !v);
      }
    };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('keydown', onKey);
    };
  }, [hasSysAccess]);

  // Build continuous calendar months from Jan 2025 through Dec 2027 (plus any earlier/later entry months)
  const { availableMonths, monthsWithData } = useMemo(() => {
    const withData = new Set<string>();
    let minKey = '2025-01';
    let maxKey = '2027-12';

    for (const e of store.entries) {
      const mk = getMonthKey(e.date);
      if (/^\d{4}-\d{2}$/.test(mk)) {
        withData.add(mk);
        if (mk < minKey) minKey = mk;
        if (mk > maxKey) maxKey = mk;
      }
    }
    if (currentMonthKey > maxKey) maxKey = currentMonthKey;

    const list: string[] = [];
    const [sy, sm] = minKey.split('-').map(Number);
    const [ey, em] = maxKey.split('-').map(Number);
    let y = sy;
    let m = sm;
    while (y < ey || (y === ey && m <= em)) {
      list.push(`${y}-${String(m).padStart(2, '0')}`);
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }

    return { availableMonths: list, monthsWithData: withData };
  }, [store.entries, currentMonthKey]);

  useEffect(() => {
    if (!availableMonths.includes(selectedMonth)) {
      setSelectedMonth(availableMonths[availableMonths.length - 1] ?? currentMonthKey);
    }
  }, [availableMonths, selectedMonth, currentMonthKey]);

  const handleSelectMonth = useCallback(
    (nextMonth: string, meta?: MonthSelectMeta) => {
      if (nextMonth === selectedMonth) return;
      transitionKindRef.current = 'month';
      setMonthDir(nextMonth.localeCompare(selectedMonth) >= 0 ? 1 : -1);
      setWaveVelocity(meta?.velocity ?? 0.45);
      setSelectedMonth(nextMonth);
      setWheelPulseKey((k) => k + 1);
    },
    [selectedMonth]
  );

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (
      message: string,
      tone: 'lime' | 'neutral' | 'coral' = 'neutral',
      action?: { label: string; onAction: () => void }
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [
        ...prev.slice(-3),
        { id, message, tone, actionLabel: action?.label, onAction: action?.onAction },
      ]);
      setTimeout(() => {
        dismissToast(id);
      }, 5000);
    },
    [dismissToast]
  );

  const handleFocusSearch = useCallback(() => {
    setPage('manage');
    setManageTab('entries');
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 60);
  }, []);

  const handleNavigate = useCallback(
    (nextPage: AppPage, origin?: { x: number; y: number }) => {
      if (nextPage === page) return;
      setCategoriesHighlightKey(0);
      transitionKindRef.current = 'page';

      if (theme === 'spiderman') {
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
        const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
        const buttonPos = origin ?? { x: vw * 0.5, y: vh - 44 };
        const isBottomNav = buttonPos.y > vh * 0.5;

        const tabOrder: Record<AppPage, number> = { dashboard: 0, analytics: 1, manage: 2 };
        const dir = tabOrder[nextPage] >= tabOrder[page] ? 1 : -1;

        if (isBottomNav) {
          // Mobile: shoot from tapped bottom tab up to top web medallion, then sweep across as the screen drags horizontally
          const toStart = {
            x: dir > 0 ? vw * 0.78 : vw * 0.22,
            y: 92,
          };
          const toEnd = {
            x: dir > 0 ? vw * 0.24 : vw * 0.76,
            y: 92,
          };

          setSwingPull({ x: dir * vw * 1.0, y: 26, rot: dir * 4.2, dir });

          const id = ++slingSeqRef.current;
          setWebSling({
            id,
            from: buttonPos,
            to: toStart,
            toEnd,
            bow: dir * 48,
            showMedallion: true,
          });
          if (slingTimerRef.current) clearTimeout(slingTimerRef.current);
          slingTimerRef.current = setTimeout(() => {
            setWebSling(null);
          }, 820);
        } else {
          // Laptop/Desktop: shoot up to the clicked top-bar pill and pull page crisply
          const from = {
            x: nextPage === 'dashboard' ? vw * 0.24 : nextPage === 'analytics' ? vw * 0.5 : vw * 0.76,
            y: vh - 28,
          };

          setSwingPull({ x: dir * 64, y: -10, rot: dir * -1.2, dir });

          const id = ++slingSeqRef.current;
          setWebSling({ id, from, to: buttonPos, toEnd: buttonPos, bow: dir * 22, showMedallion: true });
          if (slingTimerRef.current) clearTimeout(slingTimerRef.current);
          slingTimerRef.current = setTimeout(() => {
            setWebSling(null);
          }, 760);
        }
      } else {
        setSwingPull({ x: 0, y: 10, rot: 0, dir: 1 });
      }

      setPage(nextPage);
    },
    [page, theme]
  );

  useKeyboardShortcuts({
    onNavigate: (p) => handleNavigate(p),
    onOpenQuickAdd: () => setQuickAddOpen(true),
    onFocusSearch: handleFocusSearch,
    onEscape: () => setQuickAddOpen(false),
  });

  const handleTriggerPanic = useCallback(() => {
    if (panicStage !== 'idle') return;
    panicTimersRef.current.forEach(clearTimeout);
    setPanicStage('text');
    setPanicRevealCount(0);

    const timers: ReturnType<typeof setTimeout>[] = [];
    const totalCats = store.categories.length;
    for (let i = 1; i <= totalCats; i++) {
      timers.push(
        setTimeout(() => {
          setPanicRevealCount(i);
        }, 450 + i * 210)
      );
    }

    const fallTimer = setTimeout(() => {
      setPanicStage('falling');
    }, 3400);

    const resetTimer = setTimeout(() => {
      setPanicStage('idle');
      setPanicRevealCount(0);
      notify('Everything is back. Probably.', 'lime');
    }, 8000);

    panicTimersRef.current = [...timers, fallTimer, resetTimer];
  }, [panicStage, store.categories.length, notify]);

  const effectiveCategories = useMemo(
    () =>
      panicStage !== 'idle'
        ? applyFunnyTextOverride(store.categories, panicRevealCount)
        : store.categories,
    [panicStage, panicRevealCount, store.categories]
  );

  const selectedMonthBudget = useMemo(
    () => resolveMonthBudget(store.budgetConfig, selectedMonth),
    [store.budgetConfig, selectedMonth]
  );

  const selectedMonthMetrics = useMemo(
    () =>
      calculateMonthMetrics({
        entries: store.entries,
        categories: effectiveCategories,
        monthKey: selectedMonth,
        monthlyBudgetPaise: selectedMonthBudget.monthlyBudgetPaise,
        excludeLumpy,
      }),
    [store.entries, effectiveCategories, selectedMonth, selectedMonthBudget.monthlyBudgetPaise, excludeLumpy]
  );

  if (isSupabaseConfigured && !authReady) {
    return (
      <ErrorBoundary>
        <MotionConfig reducedMotion="user">
          <div className="min-h-dvh flex items-center justify-center text-[#EDE8DF] relative overflow-x-hidden">
            <Atmosphere status="lime" theme={theme} />
            <div className="w-64 space-y-3 animate-pulse">
              <div className="h-8 rounded-2xl bg-[#EDE8DF]/10" />
              <div className="h-24 rounded-3xl bg-[#EDE8DF]/5" />
            </div>
            <ToastHost toasts={toasts} onDismiss={dismissToast} />
          </div>
        </MotionConfig>
      </ErrorBoundary>
    );
  }

  if (
    (!isSupabaseConfigured && localSignedOut) ||
    (isSupabaseConfigured &&
      (!authUserId || (availability.state === 'MAINTENANCE' && !hasSysAccess)))
  ) {
    return (
      <ErrorBoundary>
        <MotionConfig reducedMotion="user">
          <div className="min-h-dvh flex flex-col relative text-[#EDE8DF] overflow-x-hidden">
            <AuthScreen
              availability={availability}
              onContinueLocal={!isSupabaseConfigured ? () => setLocalSignedOut(false) : undefined}
            />
            <ToastHost toasts={toasts} onDismiss={dismissToast} />
          </div>
        </MotionConfig>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <div
          className={`min-h-dvh flex flex-col relative text-[#EDE8DF] overflow-x-hidden ${panicStage === 'falling' ? 'panic-falling h-dvh overflow-hidden' : ''
            }`}
        >
          <Atmosphere
            status={panicStage !== 'idle' ? 'coral' : selectedMonthMetrics.status}
            theme={theme}
          />

          {page === 'dashboard' && (
            <PanicEasterEgg stage={panicStage} onTrigger={handleTriggerPanic} />
          )}

          <WebSlingTransition sling={webSling} />

          <MonthTransitionEffect
            pulseKey={wheelPulseKey}
            selectedMonth={selectedMonth}
            status={selectedMonthMetrics.status}
            theme={theme}
          />

          <TopBar
            page={page}
            onNavigate={handleNavigate}
            profile={store.profile}
            theme={theme}
            onNotify={(msg, tone) => notify(msg, tone)}
            onSpideyBadgeClick={(badgeOrigin) => {
              const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
              const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
              const id = ++slingSeqRef.current;
              setWebSling({
                id,
                from: { x: vw * 0.2, y: vh - 40 },
                to: badgeOrigin,
                showMedallion: true,
              });
              if (slingTimerRef.current) clearTimeout(slingTimerRef.current);
              slingTimerRef.current = setTimeout(() => setWebSling(null), 780);
            }}
            onSignedOut={() => {
              if (!isSupabaseConfigured) {
                setLocalSignedOut(true);
                return;
              }
              setAuthUserId(null);
              setHasSysAccess(false);
              setSysPanelOpen(false);
              setMigrationSummary(null);
            }}
          />

          <MonthWheel
            months={availableMonths}
            monthsWithData={monthsWithData}
            selectedMonth={selectedMonth}
            onSelectMonth={handleSelectMonth}
            status={selectedMonthMetrics.status}
            theme={theme}
          />

          <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 min-[700px]:px-6 min-[1101px]:pl-[164px] min-[1101px]:pr-8 pt-6 pb-28 min-[700px]:pb-12">
            {store.error ? (
              <div className="glass-card rounded-3xl p-8 text-center space-y-2 border-[#FF5A5F]/30">
                <h2 className="font-serif-display text-3xl text-[#FF5A5F]">Local Storage Error</h2>
                <p className="text-sm text-[#8E92A4]">{store.error}</p>
              </div>
            ) : !store.ready ? (
              <div className="space-y-4 animate-pulse">
                <div className="h-10 w-56 rounded-2xl bg-[#EDE8DF]/8" />
                <div className="h-64 rounded-3xl bg-[#EDE8DF]/5" />
              </div>
            ) : (
              <div className="relative">
                <AnimatePresence
                  mode={isMobileViewport && theme === 'spiderman' ? 'popLayout' : 'wait'}
                  initial={false}
                  custom={swingPull.dir}
                >
                  <motion.div
                    key={isMobileViewport ? page : `${page}-${selectedMonth}`}
                    custom={swingPull.dir}
                    className={
                      isMobileViewport
                        ? theme === 'spiderman'
                          ? 'origin-top w-full'
                          : undefined
                        : 'origin-top min-[1101px]:origin-top-left'
                    }
                    variants={
                      isMobileViewport && theme === 'spiderman' && transitionKindRef.current !== 'month'
                        ? {
                            enter: (dir: number) => ({
                              opacity: 0.25,
                              x: dir * (typeof window !== 'undefined' ? window.innerWidth : 390),
                              y: 26,
                              rotate: dir * 4.2,
                              scale: 0.94,
                            }),
                            center: {
                              opacity: 1,
                              x: 0,
                              y: 0,
                              rotate: 0,
                              scale: 1,
                              transition: {
                                type: 'spring',
                                stiffness: 195,
                                damping: 20,
                                mass: 1.15,
                              },
                            },
                            exit: (dir: number) => ({
                              opacity: 0.08,
                              x: -dir * (typeof window !== 'undefined' ? window.innerWidth : 390),
                              y: -22,
                              rotate: -dir * 4.5,
                              scale: 0.92,
                              transition: { duration: 0.48, ease: [0.32, 0, 0.2, 1] },
                            }),
                          }
                        : undefined
                    }
                    initial={
                      isMobileViewport && theme === 'spiderman' && transitionKindRef.current !== 'month'
                        ? 'enter'
                        : isMobileViewport && transitionKindRef.current === 'month'
                          ? false
                          : transitionKindRef.current === 'month'
                            ? {
                              opacity: 0,
                              scale: 0.93,
                              y: -24,
                              x: monthDir * 26,
                            }
                            : theme === 'spiderman'
                              ? {
                                opacity: 0.15,
                                x: swingPull.x,
                                y: swingPull.y,
                                rotate: swingPull.rot,
                                scale: 0.96,
                              }
                              : { opacity: 0, y: 10 }
                    }
                    animate={
                      isMobileViewport && theme === 'spiderman' && transitionKindRef.current !== 'month'
                        ? 'center'
                        : { opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }
                    }
                    exit={
                      isMobileViewport && theme === 'spiderman' && transitionKindRef.current !== 'month'
                        ? 'exit'
                        : isMobileViewport && transitionKindRef.current === 'month'
                          ? undefined
                          : transitionKindRef.current === 'month'
                            ? {
                              opacity: 0,
                              scale: 0.96,
                              y: 12,
                              x: -monthDir * 16,
                              transition: { duration: 0.14 },
                            }
                            : theme === 'spiderman'
                              ? { opacity: 0, scale: 0.97, transition: { duration: 0.12 } }
                              : { opacity: 0, y: -8 }
                    }
                    transition={
                      isMobileViewport && theme === 'spiderman' && transitionKindRef.current !== 'month'
                        ? undefined
                        : isMobileViewport && transitionKindRef.current === 'month'
                          ? { duration: 0 }
                          : transitionKindRef.current === 'month'
                            ? { type: 'spring', stiffness: 280, damping: 26, mass: 0.85 }
                            : theme === 'spiderman'
                              ? { type: 'spring', stiffness: 340, damping: 28, mass: 0.75 }
                              : { duration: 0.2, ease: 'easeOut' }
                    }
                  >
                  <Suspense
                    fallback={
                      <div className="space-y-4 animate-pulse">
                        <div className="h-10 w-56 rounded-2xl bg-[#EDE8DF]/8" />
                        <div className="h-64 rounded-3xl bg-[#EDE8DF]/5" />
                      </div>
                    }
                  >
                    {page === 'dashboard' && (
                      <DashboardPage
                        profile={store.profile}
                        entries={store.entries}
                        categories={effectiveCategories}
                        groups={store.groups}
                        budgetConfig={store.budgetConfig}
                        selectedMonth={selectedMonth}
                        excludeLumpy={excludeLumpy}
                        onToggleLumpy={() => setExcludeLumpy((v) => !v)}
                        dramaticMode={panicStage !== 'idle'}
                        theme={theme}
                        mobileWaveEnabled={isMobileViewport}
                        waveVelocity={waveVelocity}
                      />
                    )}
                    {page === 'analytics' && (
                      <WaveStage
                        pulse={secondaryWave.stagePulses.budgetRing}
                        leanDir={secondaryWave.leanDir}
                        strength={secondaryWave.strength}
                        reducedMotion={secondaryWave.reducedMotion}
                      >
                        <AnalyticsPage
                          entries={store.entries}
                          categories={effectiveCategories}
                          groups={store.groups}
                          selectedMonth={
                            isMobileViewport ? secondaryWave.stageMonths.budgetRing : selectedMonth
                          }
                          excludeLumpy={excludeLumpy}
                          onToggleLumpy={() => setExcludeLumpy((v) => !v)}
                          theme={theme}
                        />
                      </WaveStage>
                    )}
                    {page === 'manage' && (
                      <WaveStage
                        pulse={secondaryWave.stagePulses.budgetRing}
                        leanDir={secondaryWave.leanDir}
                        strength={secondaryWave.strength}
                        reducedMotion={secondaryWave.reducedMotion}
                      >
                        <ManagePage
                          activeTab={manageTab}
                          onChangeTab={(nextTab) => {
                            setCategoriesHighlightKey(0);
                            setManageTab(nextTab);
                          }}
                          entries={store.entries}
                          categories={effectiveCategories}
                          groups={store.groups}
                          budgetConfig={store.budgetConfig}
                          profile={store.profile}
                          selectedMonth={
                            isMobileViewport ? secondaryWave.stageMonths.budgetRing : selectedMonth
                          }
                          theme={theme}
                          onSelectTheme={handleSelectTheme}
                          searchInputRef={searchInputRef}
                          onOpenQuickAdd={() => setQuickAddOpen(true)}
                          categoriesHighlightKey={categoriesHighlightKey}
                          onHighlightConsumed={() => setCategoriesHighlightKey(0)}
                          onNotify={notify}
                        />
                      </WaveStage>
                    )}
                  </Suspense>
                </motion.div>
              </AnimatePresence>
              </div>
            )}
          </main>

          <BottomNav
            page={page}
            onNavigate={handleNavigate}
            onOpenQuickAdd={() => setQuickAddOpen(true)}
            theme={theme}
          />

          <QuickAddOverlay
            open={quickAddOpen}
            onClose={() => setQuickAddOpen(false)}
            categories={store.activeCategories}
            entries={store.entries}
            theme={theme}
            onSaved={(msg) => notify(msg, 'lime')}
            onAddCategory={() => {
              setQuickAddOpen(false);
              setManageTab('categories');
              setCategoriesHighlightKey((k) => k + 1);
              transitionKindRef.current = 'page';
              if (page !== 'manage') {
                setPage('manage');
              }
            }}
          />

          {isSupabaseConfigured && authUserId && migrationSummary && !migrationSnoozed && (
            <LocalMigrationPrompt
              userId={authUserId}
              summary={migrationSummary}
              onPostpone={() => {
                setMigrationSnoozed(true);
                try {
                  sessionStorage.setItem(`ef_mig_snooze:${authUserId}`, '1');
                } catch {
                  // ignore storage errors
                }
              }}
              onCompleted={(count) => {
                setMigrationSummary(null);
                if (count > 0) {
                  notify(`Imported ${count} local entries into your cloud account.`, 'lime');
                }
              }}
              onNotify={notify}
            />
          )}

          {hasSysAccess && sysPanelOpen && (
            <Suspense fallback={null}>
              <SysOpsPanel
                onClose={() => {
                  setSysPanelOpen(false);
                  if (window.location.hash === '#ops') {
                    window.history.replaceState(null, '', window.location.pathname + window.location.search);
                  }
                }}
                onNotify={notify}
              />
            </Suspense>
          )}

          <ToastHost toasts={toasts} onDismiss={dismissToast} />

          {themeWaveOrigin && (
            <div
              aria-hidden="true"
              style={{
                left: themeWaveOrigin.x - 120,
                top: themeWaveOrigin.y - 120,
                width: 240,
                height: 240,
                viewTransitionName: 'theme-wave',
                background:
                  themeWaveOrigin.targetTheme === 'spiderman'
                    ? 'radial-gradient(circle, transparent 68%, rgba(225, 29, 72, 0.58) 84%, rgba(59, 130, 246, 0.42) 94%, transparent 100%)'
                    : 'radial-gradient(circle, transparent 68%, rgba(198, 255, 61, 0.58) 86%, rgba(56, 189, 248, 0.35) 95%, transparent 100%)',
              }}
              className="fixed rounded-full pointer-events-none"
            />
          )}
        </div>
      </MotionConfig>
    </ErrorBoundary>
  );
}

export default App;
