import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  BarChart3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  claimInviteForSignup,
  signInWithEmailPassword,
  signInWithGoogleOAuth,
} from '../../data/supabaseRepository';
import { ENV } from '../../env';
import { isSupabaseConfigured } from '../../lib/supabase';
import type { AppAvailability } from '../../types/domain';
import { TurnstileWidget } from './TurnstileWidget';

interface AuthScreenProps {
  availability: AppAvailability;
  onContinueLocal?: () => void;
}

type AuthTab = 'login' | 'signup';

const PREVIEW_WEEKLY_BARS = [
  { day: 'M', pct: 34 },
  { day: 'T', pct: 52 },
  { day: 'W', pct: 28 },
  { day: 'T', pct: 84, peak: true },
  { day: 'F', pct: 46 },
  { day: 'S', pct: 68 },
  { day: 'S', pct: 40 },
];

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
    <span className="w-10 h-10 rounded-xl bg-[#121420] border border-[#EF4444]/35 flex items-center justify-center shadow-[0_0_24px_rgba(239,68,68,0.22)]">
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
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [inviteUnlocked, setInviteUnlocked] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const authPanelRef = useRef<HTMLDivElement>(null);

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

  const jumpToAuthTab = (nextTab: AuthTab) => {
    setTab(nextTab);
    setErrorMsg(null);
    authPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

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

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (ENV.TURNSTILE_SITE_KEY && !captchaToken) {
      setErrorMsg('Please complete the verification check first.');
      return;
    }
    setBusy(true);
    try {
      await signInWithEmailPassword(email, password, captchaToken);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      setBusy(false);
    }
  };

  const regClosed = availability.registration_mode === 'closed';
  const inviteOnly = availability.registration_mode === 'invite_only';

  return (
    <div className="min-h-dvh relative flex flex-col bg-[#07080D] text-[#EDE8DF] overflow-x-hidden">
      {/* Ambient Editorial Crimson Glows & Architectural Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 left-1/2 -translate-x-1/2 w-[1080px] h-[580px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(239,68,68,0.22),rgba(239,68,68,0.06)_48%,transparent_72%)] blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[44%] -left-40 w-[520px] h-[520px] rounded-full bg-[radial-gradient(circle_at_center,rgba(239,68,68,0.09),transparent_70%)] blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-[-10%] w-[560px] h-[440px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(59,130,246,0.10),transparent_72%)] blur-2xl"
      />
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 bg-editorial-grid opacity-50" />

      {/* Top Editorial Navigation Bar */}
      <header className="sticky top-0 z-30 h-[72px] border-b border-[#EDE8DF]/8 bg-[#07080D]/80 backdrop-blur-xl">
        <div className="max-w-[1220px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-3">
            <BrandLogoMark />
            <span className="font-serif-display text-2xl sm:text-3xl tracking-tight text-[#EDE8DF] leading-none">
              Expense<span className="text-[#EF4444]">FLOW</span>
            </span>
          </div>

          <nav aria-label="Landing sections" className="hidden md:flex items-center gap-7 text-xs font-medium text-[#9CA3B5]">
            <a href="#clarity" className="hover:text-[#EDE8DF] transition-colors">
              Clarity
            </a>
            <a href="#isolation" className="hover:text-[#EDE8DF] transition-colors">
              Privacy
            </a>
            <a href="#exports" className="hover:text-[#EDE8DF] transition-colors">
              Exports
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => jumpToAuthTab('login')}
              className="min-h-[38px] px-3.5 rounded-full text-xs font-semibold text-[#EDE8DF] hover:bg-[#EDE8DF]/8 transition-colors cursor-pointer"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => jumpToAuthTab('signup')}
              className="min-h-[38px] px-4 rounded-full bg-[#EF4444] hover:brightness-110 text-xs font-semibold text-white shadow-[0_0_20px_rgba(239,68,68,0.3)] transition-all cursor-pointer"
            >
              Create account
            </button>
          </div>
        </div>
      </header>

      {/* Main Hero + Interactive Auth Card */}
      <main className="relative z-10 flex-1 w-full max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16 space-y-16 sm:space-y-20">
        <div className="grid grid-cols-1 lg:grid-cols-[1.12fr_0.88fr] gap-10 lg:gap-12 items-center">
          {/* Left: Welcome Hero + Editorial Preview Stage */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="space-y-7 text-center lg:text-left"
          >
            <div className="space-y-4">
              <p className="inline-flex items-center gap-2 rounded-full bg-[#EF4444]/10 border border-[#EF4444]/30 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FCA5A5]">
                <Sparkles className="w-3.5 h-3.5 text-[#EF4444]" />
                Private Personal Finance Ledger
              </p>

              <h1 className="font-serif-display text-5xl sm:text-6xl lg:text-[4.25rem] leading-[1.01] tracking-tight text-[#EDE8DF]">
                Your money.{' '}
                <span className="italic text-[#EF4444] block sm:inline">Your clarity.</span>
              </h1>

              <p className="text-sm sm:text-base text-[#9CA3B5] max-w-xl mx-auto lg:mx-0 leading-relaxed">
                A quiet, editorial personal finance workspace crafted to expose spending leaks in five seconds — with exact paise accounting, rhythmic daily pacing, and strict account-level privacy.
              </p>
            </div>

            {/* Editorial Showcase Bento Preview (Visual App Craft) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-xl mx-auto lg:mx-0 text-left">
              <div className="rounded-2xl bg-[#10121B]/85 border border-[#EDE8DF]/12 p-4 space-y-3 shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[#8E92A4] font-semibold">
                    Daily Safe Pace
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EF4444]/15 border border-[#EF4444]/30 px-2 py-0.5 text-[10px] font-mono-num text-[#FCA5A5]">
                    On track
                  </span>
                </div>
                <div>
                  <p className="font-mono-num text-2xl font-semibold text-[#EDE8DF]">₹1,180</p>
                  <p className="text-[11px] text-[#7C8096] mt-0.5">Remaining headroom per day</p>
                </div>
                <div className="h-1.5 rounded-full bg-[#1C1F2E] overflow-hidden">
                  <div className="h-full w-[62%] rounded-full bg-gradient-to-r from-[#EF4444] to-[#FB7185]" />
                </div>
              </div>

              <div className="rounded-2xl bg-[#10121B]/85 border border-[#EDE8DF]/12 p-4 space-y-3 shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[#8E92A4] font-semibold">
                    Mon → Sun Rhythm
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#EF4444]" />
                </div>
                <div className="h-14 flex items-end justify-between gap-1.5 pt-1">
                  {PREVIEW_WEEKLY_BARS.map((bar, idx) => (
                    <div key={`${bar.day}-${idx}`} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                      <div
                        className={`w-full rounded-t-md transition-all ${
                          bar.peak
                            ? 'bg-[#EF4444] shadow-[0_0_16px_rgba(239,68,68,0.45)]'
                            : 'bg-[#EDE8DF]/18'
                        }`}
                        style={{ height: `${bar.pct}%` }}
                      />
                      <span className="text-[9px] font-mono-num text-[#6E7385]">{bar.day}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.section>

          {/* Right: Segmented Auth Card */}
          <motion.div
            ref={authPanelRef}
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.38, delay: 0.06, ease: 'easeOut' }}
            className="w-full max-w-[448px] mx-auto rounded-3xl bg-[#0F111A]/92 backdrop-blur-2xl border border-[#EDE8DF]/14 p-6 sm:p-7 shadow-[0_28px_90px_rgba(0,0,0,0.8)] space-y-5 relative overflow-hidden"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 w-48 h-48 rounded-full bg-[#EF4444]/12 blur-3xl"
            />

            {/* Polished Segmented Switch */}
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="relative z-10 grid grid-cols-2 p-1 rounded-2xl bg-[#08090E] border border-[#EDE8DF]/10"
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
                    className={`relative min-h-[40px] rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      active ? 'text-white' : 'text-[#8E92A4] hover:text-[#EDE8DF]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="auth-tab-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-[#EF4444] shadow-[0_0_24px_rgba(239,68,68,0.34)]"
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
                className="relative z-10 rounded-2xl bg-[#FF5A5F]/12 border border-[#FF5A5F]/35 px-4 py-3 text-xs text-[#FCA5A5]"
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
                  className="relative z-10 space-y-4"
                >
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleGoogleAuth()}
                    className="w-full min-h-[48px] rounded-2xl bg-[#EDE8DF] hover:bg-white text-[#0B0B10] font-semibold text-sm flex items-center justify-center gap-2.5 shadow-sm disabled:opacity-50 transition-all cursor-pointer"
                  >
                    <GoogleMark />
                    <span>Continue with Google</span>
                  </button>

                  <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#6E7385]">
                    <span className="h-px flex-1 bg-[#EDE8DF]/10" />
                    <span>or sign in with email</span>
                    <span className="h-px flex-1 bg-[#EDE8DF]/10" />
                  </div>

                  <form onSubmit={(e) => void handlePasswordSignIn(e)} className="space-y-3.5">
                    <label htmlFor="auth-login-email" className="block space-y-1.5">
                      <span className="text-[11px] uppercase tracking-wider text-[#8E92A4] font-semibold">
                        Email address
                      </span>
                      <input
                        id="auth-login-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@gmail.com"
                        className="w-full min-h-[44px] rounded-xl bg-[#08090E]/95 border border-[#EDE8DF]/14 px-3.5 text-sm text-[#EDE8DF] placeholder:text-[#5B5F71] focus:outline-none focus:border-[#EF4444]/70 transition-colors"
                      />
                    </label>

                    <label htmlFor="auth-login-password" className="block space-y-1.5">
                      <span className="text-[11px] uppercase tracking-wider text-[#8E92A4] font-semibold">
                        Password
                      </span>
                      <div className="relative">
                        <input
                          id="auth-login-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full min-h-[44px] rounded-xl bg-[#08090E]/95 border border-[#EDE8DF]/14 pl-3.5 pr-11 text-sm text-[#EDE8DF] placeholder:text-[#5B5F71] focus:outline-none focus:border-[#EF4444]/70 transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#8E92A4] hover:text-[#EDE8DF] hover:bg-[#EDE8DF]/8 transition-colors cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </label>

                    <TurnstileWidget
                      onToken={(tok) => setCaptchaToken(tok)}
                      onExpire={() => setCaptchaToken(undefined)}
                    />

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full min-h-[48px] rounded-2xl bg-[#EF4444] hover:brightness-110 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_0_28px_rgba(239,68,68,0.34)] transition-all cursor-pointer"
                    >
                      <Lock className="w-4 h-4" />
                      <span>{busy ? 'Signing in...' : 'Sign in'}</span>
                    </button>
                  </form>

                  <p className="text-[11px] text-[#7C8096] text-center leading-relaxed pt-1">
                    Email/password login works once you set a password in your account menu. Forgot your password? Sign in with Google to set a new one.
                  </p>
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
                  className="relative z-10 space-y-4"
                >
                  <div className="rounded-2xl bg-[#08090E]/90 border border-[#EDE8DF]/10 p-4 space-y-2">
                    <p className="text-xs font-semibold text-[#EDE8DF]">
                      Google is the supported public registration method.
                    </p>
                    <p className="text-xs text-[#8E92A4] leading-relaxed">
                      Start your private ExpenseFLOW ledger cleanly with your Google account. Once signed in, you can optionally set a login password from the top-right account menu.
                    </p>
                  </div>

                  {regClosed && (
                    <div className="rounded-2xl bg-[#FFB020]/10 border border-[#FFB020]/30 px-4 py-3 text-xs text-[#FFB020]">
                      New signups are currently paused. Existing users can switch to the Login tab.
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
                      className="w-full min-h-[48px] rounded-2xl bg-[#EF4444] hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold text-sm flex items-center justify-center gap-2.5 shadow-[0_0_28px_rgba(239,68,68,0.34)] transition-all cursor-pointer"
                    >
                      <GoogleMark />
                      <span>Continue with Google</span>
                    </button>
                  )}

                  <p className="text-[11px] text-[#7C8096] text-center leading-relaxed">
                    Open email/password signup is disabled so every account remains securely linked to a verified Google identity.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            {!isSupabaseConfigured && onContinueLocal && (
              <div className="relative z-10 pt-3 border-t border-[#EDE8DF]/10 text-center">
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

        {/* Below-Hero 3-Pillar Editorial Showcase */}
        <section aria-label="Key capabilities" className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 pt-4 border-t border-[#EDE8DF]/8">
          <div id="clarity" className="rounded-3xl bg-[#0E1019]/75 border border-[#EDE8DF]/10 p-6 space-y-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#EF4444]/14 border border-[#EF4444]/30 flex items-center justify-center text-[#EF4444]">
              <BarChart3 className="w-4 h-4" />
            </span>
            <h2 className="font-serif-display text-2xl text-[#EDE8DF]">5-Second Clarity</h2>
            <p className="text-xs sm:text-sm text-[#8E92A4] leading-relaxed">
              Interactive month wheel, Monday-to-Sunday pacing bars, and category discipline without spreadsheet bloat.
            </p>
          </div>

          <div id="isolation" className="rounded-3xl bg-[#0E1019]/75 border border-[#EDE8DF]/10 p-6 space-y-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#EF4444]/14 border border-[#EF4444]/30 flex items-center justify-center text-[#EF4444]">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <h2 className="font-serif-display text-2xl text-[#EDE8DF]">Isolated Ledgers</h2>
            <p className="text-xs sm:text-sm text-[#8E92A4] leading-relaxed">
              Every transaction, budget, and category is scoped strictly to your authenticated identity with PostgreSQL Row-Level Security.
            </p>
          </div>

          <div id="exports" className="rounded-3xl bg-[#0E1019]/75 border border-[#EDE8DF]/10 p-6 space-y-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#EF4444]/14 border border-[#EF4444]/30 flex items-center justify-center text-[#EF4444]">
              <FileSpreadsheet className="w-4 h-4" />
            </span>
            <h2 className="font-serif-display text-2xl text-[#EDE8DF]">Portable Statements</h2>
            <p className="text-xs sm:text-sm text-[#8E92A4] leading-relaxed">
              Safe browser-to-cloud IndexedDB migration on first login, exact integer paise math, plus clean PDF, CSV, and JSON exports.
            </p>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-[#EDE8DF]/8 py-5 px-4 sm:px-6 text-center text-xs text-[#6E7385]">
        ExpenseFLOW — Built for calm financial clarity.
      </footer>
    </div>
  );
}
