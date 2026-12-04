import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, ShieldAlert } from 'lucide-react';
import { claimInviteForSignup, signInWithGoogleOAuth } from '../../data/supabaseRepository';
import { isSupabaseConfigured } from '../../lib/supabase';
import type { AppAvailability } from '../../types/domain';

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
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [inviteUnlocked, setInviteUnlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
    <div className="min-h-dvh relative flex flex-col justify-between bg-[#07080D] text-[#EDE8DF] overflow-x-hidden">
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

      {/* Minimal Brand Header */}
      <header className="relative z-20 w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        <div className="inline-flex items-center gap-3">
          <BrandLogoMark />
          <span className="font-serif-display text-2xl sm:text-3xl tracking-tight text-[#EDE8DF] leading-none">
            Expense<span className="text-[#EF4444]">FLOW</span>
          </span>
        </div>
      </header>

      {/* Main Centered Hero + Google Auth Card */}
      <main className="relative z-10 flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-[1.12fr_0.88fr] gap-10 lg:gap-12 items-center">
          {/* Left: Welcome Hero + Editorial Preview Stage */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="space-y-7 text-center lg:text-left"
          >
            <div className="space-y-4">
              <h1 className="font-serif-display text-5xl sm:text-6xl lg:text-[4.25rem] leading-[1.01] tracking-tight text-[#EDE8DF]">
                Your money.{' '}
                <span className="italic text-[#EF4444] block sm:inline">Your clarity.</span>
              </h1>

              <p className="text-sm sm:text-base text-[#9CA3B5] max-w-xl mx-auto lg:mx-0 leading-relaxed">
                Track daily expenses with quiet discipline, spot spending leaks in five seconds, and keep your monthly pace effortless.
              </p>
            </div>

            {/* Editorial Showcase Bento Preview */}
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

          {/* Right: Segmented Google Auth Card */}
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.38, delay: 0.06, ease: 'easeOut' }}
            className="w-full max-w-[430px] mx-auto rounded-3xl bg-[#0F111A]/92 backdrop-blur-2xl border border-[#EDE8DF]/14 p-6 sm:p-7 shadow-[0_28px_90px_rgba(0,0,0,0.8)] space-y-5 relative overflow-hidden"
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
                  <div className="space-y-1">
                    <h2 className="font-serif-display text-2xl text-[#EDE8DF]">Welcome back</h2>
                    <p className="text-xs text-[#8E92A4] leading-relaxed">
                      Sign in with your Google account to open your expense dashboard.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleGoogleAuth()}
                    className="w-full min-h-[50px] rounded-2xl bg-[#EF4444] hover:brightness-110 text-white font-semibold text-sm flex items-center justify-center gap-2.5 shadow-[0_0_28px_rgba(239,68,68,0.34)] disabled:opacity-50 transition-all cursor-pointer"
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
                  className="relative z-10 space-y-4"
                >
                  <div className="space-y-1">
                    <h2 className="font-serif-display text-2xl text-[#EDE8DF]">Get started</h2>
                    <p className="text-xs text-[#8E92A4] leading-relaxed">
                      Google is the supported public registration method for ExpenseFLOW.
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
                      className="w-full min-h-[50px] rounded-2xl bg-[#EF4444] hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold text-sm flex items-center justify-center gap-2.5 shadow-[0_0_28px_rgba(239,68,68,0.34)] transition-all cursor-pointer"
                    >
                      <GoogleMark />
                      <span>{busy ? 'Redirecting...' : 'Continue with Google'}</span>
                    </button>
                  )}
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
      </main>

      <footer className="relative z-10 py-5 px-4 sm:px-6 text-center text-xs text-[#5B5F71]">
        ExpenseFLOW
      </footer>
    </div>
  );
}
