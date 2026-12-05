import { useMemo, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Hand, ShieldAlert } from 'lucide-react';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import {
  DEFAULT_BUDGET_CONFIG,
  DEFAULT_CATEGORIES,
  DEFAULT_GROUPS,
  DEFAULT_PROFILE,
  generateDemoEntries,
} from '../../data/seed';
import { claimInviteForSignup, signInWithGoogleOAuth } from '../../data/supabaseRepository';
import { calculateMonthMetrics, resolveMonthBudget } from '../../lib/calculations';
import { getMonthKey, getTodayString } from '../../lib/format';
import { isSupabaseConfigured } from '../../lib/supabase';

function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
import { DashboardPage } from '../../pages/DashboardPage';
import type { AppAvailability, BudgetConfig } from '../../types/domain';
import { MonthWheel } from '../layout/MonthWheel';

interface AuthScreenProps {
  availability: AppAvailability;
  onContinueLocal?: () => void;
}

type AuthTab = 'login' | 'signup';

const PREVIEW_THEME_VARS: CSSProperties = {
  ['--accent' as string]: '#EF4444',
  ['--accent-ink' as string]: '#FFFFFF',
  ['--accent-soft' as string]: 'rgba(239, 68, 68, 0.15)',
  ['--accent-border' as string]: 'rgba(239, 68, 68, 0.46)',
  ['--accent-glow' as string]: 'rgba(239, 68, 68, 0.36)',
  ['--accent-secondary' as string]: '#3B82F6',
};

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.6 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.6 7.4l3.2 2.3C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5c-3.7 0-6.9 2.1-8.4 4.9z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.5c2.6 0 4.8-.9 6.4-2.4l-3-2.4c-.8.6-1.9 1-3.4 1-3.7 0-5.1-2.5-5.4-3.8l-3.2 2.5c1.5 2.9 4.7 5.1 8.6 5.1z"
      />
      <path
        fill="#4285F4"
        d="M20.9 10.7H12v3.4h5.4c-.3 1.2-1 2.1-2 2.7l3 2.4c1.8-1.6 2.7-4 2.7-6.9 0-.6-.1-1.1-.2-1.6z"
      />
    </svg>
  );
}

function BrandLogoMark() {
  return (
    <span className="w-10 h-10 rounded-xl bg-[#111420] border border-[#EF4444]/35 flex items-center justify-center">
      <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none" aria-hidden="true">
        <path
          d="M7 23C7 14.16 14.16 7 23 7"
          stroke="#EF4444"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M12.5 24.5C12.5 18.15 17.65 13 24 13"
          stroke="#EDE8DF"
          strokeOpacity="0.72"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="23" cy="7" r="2.5" fill="#EF4444" />
      </svg>
    </span>
  );
}

export function AuthScreen({ availability, onContinueLocal }: AuthScreenProps) {
  const [tab, setTab] = useState<AuthTab>('login');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [inviteUnlocked, setInviteUnlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Live Dummy Showcase State driven by real MonthWheel + DashboardPage
  const currentMonthKey = useMemo(() => getMonthKey(getTodayString()), []);
  const [previewMonth, setPreviewMonth] = useState<string>(currentMonthKey);
  const [monthDir, setMonthDir] = useState(1);
  const [previewWaveVelocity, setPreviewWaveVelocity] = useState(0.45);
  const isMobileViewport = useMediaQuery('(max-width: 1023px)');
  const [hasDialed, setHasDialed] = useState(false);
  const [excludeLumpy, setExcludeLumpy] = useState(true);
  const [previewBudgetConfig, setPreviewBudgetConfig] = useState<BudgetConfig>(() => ({
    ...DEFAULT_BUDGET_CONFIG,
    monthlyBudgetPaise: 1200000,
    monthlyBudgetsByMonth: {
      [shiftMonthKey(currentMonthKey, -1)]: 900000,
    },
    duelsByMonth: {},
  }));

  const previewEntries = useMemo(() => generateDemoEntries(), []);
  const previewProfile = useMemo(
    () => ({ ...DEFAULT_PROFILE, name: 'Demo Account' }),
    []
  );

  const { previewMonths, monthsWithData } = useMemo(() => {
    const keys: string[] = [
      shiftMonthKey(currentMonthKey, -4),
      shiftMonthKey(currentMonthKey, -3),
      shiftMonthKey(currentMonthKey, -2),
      shiftMonthKey(currentMonthKey, -1),
      currentMonthKey,
      shiftMonthKey(currentMonthKey, 1),
      shiftMonthKey(currentMonthKey, 2),
    ];
    const withData = new Set<string>();
    for (const e of previewEntries) {
      withData.add(getMonthKey(e.date));
    }
    return { previewMonths: keys, monthsWithData: withData };
  }, [currentMonthKey, previewEntries]);

  const previewMetrics = useMemo(() => {
    const resolved = resolveMonthBudget(previewBudgetConfig, previewMonth);
    return calculateMonthMetrics({
      entries: previewEntries,
      categories: DEFAULT_CATEGORIES,
      monthKey: previewMonth,
      monthlyBudgetPaise: resolved.monthlyBudgetPaise,
      excludeLumpy,
    });
  }, [previewEntries, previewBudgetConfig, previewMonth, excludeLumpy]);

  if (availability.state === 'MAINTENANCE') {
    return (
      <div className="min-h-dvh relative flex items-center justify-center p-4 bg-[#07080D] overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_65%_50%_at_50%_0%,rgba(239,68,68,0.18),transparent_70%)]"
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-editorial-grid opacity-55" />
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="relative max-w-md w-full rounded-3xl bg-[#11131D]/90 backdrop-blur-2xl border border-[#EF4444]/25 p-7 sm:p-8 text-center space-y-4 shadow-[0_24px_80px_rgba(0,0,0,0.75)]"
        >
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#EF4444]/15 border border-[#EF4444]/35 flex items-center justify-center text-[#EF4444]">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="font-serif-display text-3xl text-[#EDE8DF]">Scheduled Maintenance</h1>
          <p className="text-sm text-[#8E92A4] leading-relaxed">
            {availability.maintenance_message ||
              'ExpenseFLOW is temporarily paused for maintenance. Your financial records are safe.'}
          </p>
        </motion.div>
      </div>
    );
  }

  const handleGoogleAuth = async () => {
    setErrorMsg(null);
    if (!isSupabaseConfigured) {
      setErrorMsg(
        'Cloud authentication is not configured in this local preview yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env, or return to your local workspace below.'
      );
      return;
    }
    setBusy(true);
    try {
      await signInWithGoogleOAuth();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start Google sign-in.');
      setBusy(false);
    }
  };

  const handleUnlockInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const ok = await claimInviteForSignup(inviteEmail, inviteCode);
      if (!ok) {
        setErrorMsg('Invalid or expired invite code for that email address.');
        setBusy(false);
        return;
      }
      setInviteUnlocked(true);
      await signInWithGoogleOAuth();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to verify invite code.');
      setBusy(false);
    }
  };

  const regClosed = availability.registration_mode === 'closed';
  const inviteOnly = availability.registration_mode === 'invite_only';

  return (
    <div className="min-h-dvh relative flex flex-col bg-[#090B12] text-[#EDE8DF] overflow-x-hidden">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 bg-editorial-grid opacity-55" />

      {/* Sticky Minimal Header Line (Logo + Title Only) */}
      <header className="sticky top-0 z-30 h-[60px] sm:h-[72px] border-b border-[#EDE8DF]/8 bg-[#090B12]">
        <div className="max-w-[1440px] mx-auto h-full px-3.5 sm:px-6 lg:px-8 flex items-center">
          <div className="inline-flex items-center gap-2.5 sm:gap-3">
            <BrandLogoMark />
            <span className="font-serif-display text-2xl sm:text-3xl tracking-tight text-[#EDE8DF] leading-none">
              Expense<span className="text-[#EF4444]">FLOW</span>
            </span>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-9 space-y-6 sm:space-y-8">
        {/* Top Row: Editorial Welcome + Focused Google Auth */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-6 sm:gap-8 lg:gap-12 items-center">
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="space-y-2.5 sm:space-y-3 text-center lg:text-left"
          >
            <h1 className="font-serif-display text-[2.15rem] sm:text-5xl lg:text-[3.9rem] leading-[1.02] tracking-tight text-[#EDE8DF]">
              Your money.{' '}
              <span className="italic text-[#EF4444]">Your clarity.</span>
            </h1>
            <p className="text-sm sm:text-base text-[#9CA3B5] max-w-xl mx-auto lg:mx-0 leading-relaxed">
              Dial the month wheel below to try the real dashboard — toggle rare purchases, switch breakdown views, or edit a monthly duel before you sign in.
            </p>
          </motion.section>

          {/* Focused Google Auth Panel (Matte Surface) */}
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.35, delay: 0.05, ease: 'easeOut' }}
            className="w-full max-w-[430px] mx-auto lg:ml-auto lg:mr-0 rounded-3xl bg-[#111420] border border-[#EDE8DF]/12 p-6 space-y-4 relative overflow-hidden"
          >
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 p-1 rounded-2xl bg-[#08090E] border border-[#EDE8DF]/10"
            >
              {(
                [
                  { value: 'login', label: 'Login' },
                  { value: 'signup', label: 'Create account' },
                ] as { value: AuthTab; label: string }[]
              ).map((item) => {
                const active = tab === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setTab(item.value);
                      setErrorMsg(null);
                    }}
                    className={`relative min-h-[38px] rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${active ? 'text-white' : 'text-[#8E92A4] hover:text-[#EDE8DF]'
                      }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="auth-tab-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-[#EF4444]"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-2xl bg-[#FF5A5F]/12 border border-[#FF5A5F]/35 px-4 py-3 text-xs text-[#FCA5A5]"
              >
                {errorMsg}
              </div>
            )}

            <AnimatePresence mode="wait">
              {tab === 'login' ? (
                <motion.div
                  key="login-panel"
                  role="tabpanel"
                  aria-label="Login"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className="space-y-4"
                >
                  <p className="text-xs text-[#8E92A4] leading-relaxed">
                    Sign in with Google to open your dashboard, analytics, and exports.
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleGoogleAuth()}
                    className="w-full min-h-[48px] rounded-2xl bg-[#EF4444] hover:brightness-110 text-white font-semibold text-sm flex items-center justify-center gap-2.5 disabled:opacity-50 transition-all cursor-pointer"
                  >
                    <GoogleMark />
                    <span>{busy ? 'Redirecting...' : 'Continue with Google'}</span>
                  </button>
                </motion.div>
              ) : (
                <motion.div
                  key="signup-panel"
                  role="tabpanel"
                  aria-label="Create account"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className="space-y-4"
                >
                  <p className="text-xs text-[#8E92A4] leading-relaxed">
                    Google is the supported public registration method for ExpenseFLOW.
                  </p>

                  {regClosed && (
                    <div className="rounded-2xl bg-[#FFB020]/10 border border-[#FFB020]/30 px-4 py-3 text-xs text-[#FFB020]">
                      New signups are currently paused. Existing users can switch to Login.
                    </div>
                  )}

                  {inviteOnly && !inviteUnlocked && !regClosed && (
                    <form
                      onSubmit={(e) => void handleUnlockInvite(e)}
                      className="space-y-3 rounded-2xl bg-[#08090E]/90 border border-[#EF4444]/25 p-4"
                    >
                      <p className="text-xs font-semibold text-[#EDE8DF]">
                        Invite-only registration is active
                      </p>
                      <input
                        type="email"
                        required
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="Your Google email"
                        className="w-full min-h-[42px] rounded-xl bg-[#14141F] border border-[#EDE8DF]/12 px-3.5 text-xs text-[#EDE8DF] focus:outline-none focus:border-[#EF4444]/65"
                      />
                      <input
                        type="text"
                        required
                        value={inviteCode}
                        onChange={(e) => setInviteCode(e.target.value)}
                        placeholder="Invite code (e.g. EF-...)"
                        className="w-full min-h-[42px] rounded-xl bg-[#14141F] border border-[#EDE8DF]/12 px-3.5 font-mono-num text-xs text-[#EDE8DF] focus:outline-none focus:border-[#EF4444]/65"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full min-h-[44px] rounded-xl bg-[#EF4444] text-white text-xs font-semibold hover:brightness-110 disabled:opacity-50 cursor-pointer"
                      >
                        Verify Invite &amp; Continue with Google
                      </button>
                    </form>
                  )}

                  {(!inviteOnly || inviteUnlocked) && (
                    <button
                      type="button"
                      disabled={busy || regClosed}
                      onClick={() => void handleGoogleAuth()}
                      className="w-full min-h-[48px] rounded-2xl bg-[#EF4444] hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold text-sm flex items-center justify-center gap-2.5 transition-all cursor-pointer"
                    >
                      <GoogleMark />
                      <span>{busy ? 'Redirecting...' : 'Continue with Google'}</span>
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {!isSupabaseConfigured && onContinueLocal && (
              <div className="pt-3 border-t border-[#EDE8DF]/10 text-center">
                <button
                  type="button"
                  onClick={onContinueLocal}
                  className="text-xs font-medium text-[#9CA3B5] hover:text-[#EDE8DF] underline underline-offset-4 cursor-pointer"
                >
                  Return to local device workspace
                </button>
              </div>
            )}
          </motion.div>
        </div>

        {/* Persistent Hand-Drawn Loop Arrow Prompt until the visitor dials the wheel */}
        <AnimatePresence>
          {!hasDialed && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.22 } }}
              className="pointer-events-none select-none relative z-20 -mt-5 -mb-5 min-[1024px]:-mb-7"
            >
              {/* Desktop curved double-loop arrow pointing prominently onto the rotary wheel */}
              <div className="hidden min-[1024px]:flex items-start gap-3 ml-[118px]">
                <motion.svg
                  viewBox="0 0 360 96"
                  className="w-[330px] sm:w-[360px] h-[90px] shrink-0 overflow-visible"
                  fill="none"
                  aria-hidden="true"
                  animate={{ y: [0, -3.5, 0] }}
                  transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
                  style={{ filter: 'drop-shadow(0 0 14px rgba(239, 68, 68, 0.6))' }}
                >
                  <path
                    d="M 348 12 C 304 12, 268 28, 254 46 C 242 62, 266 68, 272 52 C 278 38, 252 30, 214 42 C 176 54, 152 62, 138 52 C 126 43, 144 30, 156 41 C 168 52, 122 72, 18 82"
                    stroke="#EF4444"
                    strokeWidth="2.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 34 71 L 13 83 L 36 91"
                    stroke="#EF4444"
                    strokeWidth="2.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </motion.svg>
                <span className="font-serif-display italic text-xl sm:text-[1.45rem] text-[#FCA5A5] tracking-wide pt-0.5 whitespace-nowrap drop-shadow-[0_0_12px_rgba(239,68,68,0.35)]">
                  Try dialing the wheel
                </span>
              </div>

              {/* Mobile / Tablet compact hint pointing onto semicircular wheel */}
              <div className="min-[1024px]:hidden flex items-center justify-center gap-2 pt-1 pb-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#111420] border border-[#EF4444]/35 px-3 py-1 font-serif-display italic text-sm text-[#FCA5A5]">
                  ↓ Drag the wheel arc to dial months
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Live Embedded App Preview seamlessly integrated on unified matte canvas */}
        <section
          aria-label="Live interactive dashboard preview"
          style={PREVIEW_THEME_VARS}
          className="relative bg-transparent overflow-visible min-[1024px]:rounded-3xl min-[1024px]:border min-[1024px]:border-[#EDE8DF]/10 min-[1024px]:bg-[#0C0E17] min-[1024px]:overflow-hidden"
        >
          <div className="flex flex-col min-[1024px]:flex-row items-stretch">
            <div className="min-[1024px]:w-[196px] shrink-0 relative">
              <MonthWheel
                months={previewMonths}
                monthsWithData={monthsWithData}
                selectedMonth={previewMonth}
                onSelectMonth={(nextMonth, meta) => {
                  setMonthDir(nextMonth.localeCompare(previewMonth) >= 0 ? 1 : -1);
                  setPreviewWaveVelocity(meta?.velocity ?? 0.45);
                  setPreviewMonth(nextMonth);
                  setHasDialed(true);
                }}
                status={previewMetrics.status}
                theme="spiderman"
                embedded
              />

              {/* Animated hand-drag gesture gliding along the desktop rotary arc until user dials */}
              <AnimatePresence>
                {!hasDialed && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.2 } }}
                    aria-hidden="true"
                    className="hidden min-[1024px]:block pointer-events-none absolute left-0 top-0 w-[196px] h-[196px] z-40"
                  >
                    <svg viewBox="0 0 196 196" className="w-full h-full overflow-visible">
                      <path
                        d="M 92 48 A 118 118 0 0 1 40 97"
                        fill="none"
                        stroke="#EF4444"
                        strokeOpacity="0.45"
                        strokeWidth="1.8"
                        strokeDasharray="4 4"
                        strokeLinecap="round"
                      />
                    </svg>
                    <motion.div
                      animate={{
                        x: [92, 74, 42, 74, 92],
                        y: [46, 74, 97, 74, 46],
                        rotate: [-14, -6, 6, -6, -14],
                      }}
                      transition={{
                        duration: 2.8,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2"
                    >
                      <span className="relative w-7 h-7 rounded-full bg-[#111420] border border-[#EF4444]/65 flex items-center justify-center text-[#EDE8DF]">
                        <Hand className="w-3.5 h-3.5" />
                      </span>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Mobile animated hand-drag gesture gliding along the semicircular top arc */}
              <AnimatePresence>
                {!hasDialed && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.2 } }}
                    aria-hidden="true"
                    className="min-[1024px]:hidden pointer-events-none absolute left-1/2 -translate-x-1/2 top-2 w-[380px] h-[168px] z-40"
                  >
                    <svg viewBox="0 0 380 168" className="w-full h-full overflow-visible">
                      <path
                        d="M 118 94 A 174 174 0 0 1 262 94"
                        fill="none"
                        stroke="#EF4444"
                        strokeOpacity="0.45"
                        strokeWidth="1.8"
                        strokeDasharray="4 4"
                        strokeLinecap="round"
                      />
                    </svg>
                    <motion.div
                      animate={{
                        x: [262, 190, 118, 190, 262],
                        y: [94, 78, 94, 78, 94],
                        rotate: [10, 0, -10, 0, 10],
                      }}
                      transition={{
                        duration: 2.8,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2"
                    >
                      <span className="relative w-7 h-7 rounded-full bg-[#111420] border border-[#EF4444]/65 flex items-center justify-center text-[#EDE8DF]">
                        <Hand className="w-3.5 h-3.5" />
                      </span>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="flex-1 min-w-0 px-0 sm:px-4 min-[1024px]:pl-2 min-[1024px]:pr-8 pt-2 sm:pt-5 pb-6 sm:pb-8">
              <AnimatePresence mode="wait">
                <motion.div
                  key={isMobileViewport ? 'mobile-preview' : previewMonth}
                  className={isMobileViewport ? undefined : 'origin-top min-[1024px]:origin-top-left'}
                  initial={
                    isMobileViewport
                      ? false
                      : {
                          opacity: 0,
                          scale: 0.93,
                          y: -22,
                          x: monthDir * 24,
                        }
                  }
                  animate={
                    isMobileViewport
                      ? { opacity: 1 }
                      : {
                          opacity: 1,
                          scale: 1,
                          y: 0,
                          x: 0,
                        }
                  }
                  exit={
                    isMobileViewport
                      ? undefined
                      : {
                          opacity: 0,
                          scale: 0.96,
                          y: 12,
                          x: -monthDir * 16,
                        }
                  }
                  transition={
                    isMobileViewport
                      ? { duration: 0 }
                      : {
                          type: 'spring',
                          stiffness: 290,
                          damping: 26,
                          mass: 0.85,
                        }
                  }
                >
                  <DashboardPage
                    profile={previewProfile}
                    entries={previewEntries}
                    categories={DEFAULT_CATEGORIES}
                    groups={DEFAULT_GROUPS}
                    budgetConfig={previewBudgetConfig}
                    selectedMonth={previewMonth}
                    excludeLumpy={excludeLumpy}
                    onToggleLumpy={() => setExcludeLumpy((v) => !v)}
                    theme="spiderman"
                    mobileWaveEnabled={isMobileViewport}
                    waveVelocity={previewWaveVelocity}
                    onSaveDuel={(nextDuel) =>
                      setPreviewBudgetConfig((prev) => ({
                        ...prev,
                        duelsByMonth: {
                          ...(prev.duelsByMonth ?? {}),
                          [previewMonth]: nextDuel,
                        },
                      }))
                    }
                  />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 py-4 px-4 sm:px-6 text-center text-xs text-[#5B5F71]">
        ExpenseFLOW
      </footer>
    </div>
  );
}
