import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bus,
  Check,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Flame,
  GraduationCap,
  Navigation,
  Package,
  Pause,
  Play,
  Sparkles,
  Tag,
  Utensils,
} from 'lucide-react';

interface ReelScene {
  id: string;
  step: string;
  label: string;
  caption: string;
}

const SCENES: ReelScene[] = [
  {
    id: 'dashboard',
    step: '01',
    label: 'Dashboard',
    caption: 'Budget ring, pace projection, top category & Mon–Sun rhythm at one glance.',
  },
  {
    id: 'month-wheel',
    step: '02',
    label: 'Month Wheel',
    caption: 'Spin the curved month dial to jump across budgets, entries, and comparisons.',
  },
  {
    id: 'easy-add',
    step: '03',
    label: 'Easy Add & Icons',
    caption: 'Pick custom category icons, tap quick amounts, and log in two taps.',
  },
  {
    id: 'campus-duel',
    step: '04',
    label: 'Campus Duel',
    caption: 'Pit any two categories or groups head-to-head to tame recurring habits.',
  },
];

const WHEEL_MONTHS = [
  { key: 'OCT ’26', hasData: true, spent: '₹7,840', pct: '78%', entries: 29, status: 'amber' as const },
  { key: 'NOV ’26', hasData: true, spent: '₹9,120', pct: '91%', entries: 34, status: 'coral' as const },
  { key: 'DEC ’26', hasData: true, spent: '₹5,420', pct: '54%', entries: 18, status: 'red' as const },
  { key: 'JAN ’27', hasData: false, spent: '₹0', pct: '0%', entries: 0, status: 'muted' as const },
];

const ICON_CATEGORIES = [
  { id: 'zomato', name: 'Zomato', Icon: Utensils, amt: '340', group: 'Food' },
  { id: 'java', name: 'Java', Icon: Coffee, amt: '120', group: 'Food' },
  { id: 'auto', name: 'Auto', Icon: Navigation, amt: '85', group: 'Transport' },
  { id: 'bus', name: 'Bus', Icon: Bus, amt: '45', group: 'Transport' },
  { id: 'outing', name: 'Outing', Icon: Sparkles, amt: '650', group: 'Outings' },
  { id: 'fees', name: 'Books', Icon: GraduationCap, amt: '490', group: 'Academic' },
  { id: 'vending', name: 'Vending', Icon: Package, amt: '60', group: 'Food' },
  { id: 'misc', name: 'Misc', Icon: Tag, amt: '150', group: 'Other' },
];

const DUEL_MATCHUPS = [
  {
    id: 'zomato-java',
    title: 'Zomato vs Java',
    leftName: 'Zomato',
    leftAmt: '₹2,410',
    leftPct: 71,
    rightName: 'Java',
    rightAmt: '₹980',
    rightPct: 29,
    verdict: 'Zomato leads by ₹1,430 this month',
  },
  {
    id: 'auto-bus',
    title: 'Auto vs Bus',
    leftName: 'Auto',
    leftAmt: '₹1,120',
    leftPct: 68,
    rightName: 'Bus',
    rightAmt: '₹520',
    rightPct: 32,
    verdict: 'Switching 4 rides saves ~₹380/wk',
  },
];

const WEEK_BARS = [
  { d: 'M', h: 30 },
  { d: 'T', h: 52 },
  { d: 'W', h: 24 },
  { d: 'T', h: 86, peak: true },
  { d: 'F', h: 48 },
  { d: 'S', h: 72 },
  { d: 'S', h: 38 },
];

const SCENE_DURATION_MS = 5000;

export function InteractiveAppReel() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [cycleKey, setCycleKey] = useState(0);

  // Interactive preview controls
  const [excludeRare, setExcludeRare] = useState(true);
  const [wheelIdx, setWheelIdx] = useState(2);
  const [selectedCatId, setSelectedCatId] = useState('zomato');
  const [bonusAmount, setBonusAmount] = useState(0);
  const [loggedFlash, setLoggedFlash] = useState(false);
  const [duelIdx, setDuelIdx] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % SCENES.length);
      setCycleKey((k) => k + 1);
    }, SCENE_DURATION_MS);
    return () => clearInterval(timer);
  }, [playing]);

  const selectScene = (idx: number) => {
    setActiveIdx(idx);
    setCycleKey((k) => k + 1);
  };

  const scene = SCENES[activeIdx];
  const activeMonth = WHEEL_MONTHS[wheelIdx];
  const activeCat = ICON_CATEGORIES.find((c) => c.id === selectedCatId) ?? ICON_CATEGORIES[0];
  const activeDuel = DUEL_MATCHUPS[duelIdx];

  const dashPct = excludeRare ? 54 : 72;
  const dashSpent = excludeRare ? '₹5,420' : '₹7,190';
  const dashDaily = excludeRare ? '₹286' : '₹176';
  const dashProj = excludeRare ? '₹8,870' : '₹11,420';
  const quickTotal = Number(activeCat.amt) + bonusAmount;

  return (
    <div className="rounded-3xl bg-[#0B0D14]/92 border border-[#EDE8DF]/14 overflow-hidden shadow-[0_28px_90px_rgba(0,0,0,0.72)] text-left">
      {/* Window Header */}
      <div className="px-4 sm:px-5 py-3 border-b border-[#EDE8DF]/8 bg-[#080A0F]/95 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
            <span className="w-2 h-2 rounded-full bg-[#EDE8DF]/20" />
            <span className="w-2 h-2 rounded-full bg-[#EDE8DF]/20" />
          </span>
          <span className="font-mono-num text-[11px] text-[#8E92A4] truncate pl-1.5">
            {scene.step} · {scene.label}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? 'Pause walkthrough' : 'Play walkthrough'}
          className="h-7 px-2.5 rounded-lg bg-[#EDE8DF]/6 hover:bg-[#EDE8DF]/12 border border-[#EDE8DF]/10 text-[11px] font-medium text-[#EDE8DF] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          {playing ? <Pause className="w-3 h-3 text-[#EF4444]" /> : <Play className="w-3 h-3 text-[#EF4444]" />}
          <span>{playing ? 'Pause' : 'Play'}</span>
        </button>
      </div>

      {/* Stage Area */}
      <div className="p-4 sm:p-5 min-h-[304px] flex flex-col justify-between gap-4">
        <AnimatePresence mode="wait">
          {/* SCENE 01: REAL DASHBOARD MINIATURE */}
          {scene.id === 'dashboard' && (
            <motion.div
              key="scene-dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className="space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#8E92A4]">
                    Day 16 of 31 · December
                  </span>
                  <p className="font-serif-display text-xl text-[#EDE8DF] leading-tight">
                    Evening, Dashboard
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setExcludeRare((v) => !v);
                    setPlaying(false);
                  }}
                  className="px-2.5 py-1.5 rounded-full bg-[#121521] border border-[#EDE8DF]/14 hover:border-[#EF4444]/45 inline-flex items-center gap-2 text-[10px] text-[#EDE8DF] cursor-pointer transition-colors"
                >
                  <span>Rare purchases</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full font-mono-num text-[9px] font-semibold ${
                      excludeRare ? 'bg-[#EF4444] text-white' : 'bg-[#EDE8DF]/15 text-[#9CA3B5]'
                    }`}
                  >
                    {excludeRare ? 'EXCLUDED' : 'INCLUDED'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[1.15fr_0.85fr] gap-2.5">
                {/* Main Ring Card */}
                <div className="rounded-2xl bg-[#121521] border border-[#EDE8DF]/12 p-3.5 flex items-center gap-3.5">
                  <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                    <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-hidden="true">
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        stroke="rgba(237,232,223,0.1)"
                        strokeWidth="10"
                        fill="none"
                      />
                      <motion.circle
                        cx="50"
                        cy="50"
                        r="40"
                        stroke="#EF4444"
                        strokeWidth="10"
                        strokeLinecap="round"
                        fill="none"
                        strokeDasharray={251.3}
                        initial={{ strokeDashoffset: 251.3 }}
                        animate={{ strokeDashoffset: 251.3 * (1 - dashPct / 100) }}
                        transition={{ duration: 0.65, ease: 'easeOut' }}
                      />
                    </svg>
                    <span className="absolute font-mono-num text-sm font-semibold text-[#EDE8DF]">
                      {dashPct}%
                    </span>
                  </div>

                  <div className="min-w-0 space-y-1">
                    <span className="text-[9px] uppercase tracking-[0.14em] text-[#8E92A4]">
                      Spent of ₹10,000
                    </span>
                    <p className="font-mono-num text-xl font-semibold text-[#EDE8DF]">{dashSpent}</p>
                    <p className="text-[11px] text-[#9CA3B5]">
                      Daily limit <strong className="font-mono-num text-[#FCA5A5]">{dashDaily}</strong>
                    </p>
                  </div>
                </div>

                {/* Pace + Top Category */}
                <div className="grid grid-rows-2 gap-2.5">
                  <div className="rounded-xl bg-[#121521] border border-[#EDE8DF]/12 px-3 py-2 flex items-center justify-between">
                    <div>
                      <span className="block text-[9px] uppercase tracking-[0.12em] text-[#8E92A4]">
                        Pace Projection
                      </span>
                      <span className="font-mono-num text-sm font-semibold text-[#EDE8DF]">{dashProj}</span>
                    </div>
                    <span className="text-[10px] font-mono-num text-[#FCA5A5]">
                      {excludeRare ? 'On pace' : 'Over cap'}
                    </span>
                  </div>
                  <div className="rounded-xl bg-[#121521] border border-[#EDE8DF]/12 px-3 py-2 flex items-center justify-between">
                    <div>
                      <span className="block text-[9px] uppercase tracking-[0.12em] text-[#8E92A4]">
                        Top Category
                      </span>
                      <span className="text-xs font-semibold text-[#EDE8DF]">Zomato</span>
                    </div>
                    <span className="font-mono-num text-xs font-semibold text-[#EF4444]">₹2,410</span>
                  </div>
                </div>
              </div>

              {/* Mon-Sun Strip */}
              <div className="rounded-xl bg-[#121521]/80 border border-[#EDE8DF]/10 px-3.5 py-2.5 flex items-center justify-between gap-4">
                <span className="text-[10px] uppercase tracking-[0.12em] text-[#8E92A4] font-semibold shrink-0">
                  Week · Mon–Sun
                </span>
                <div className="flex items-end gap-1.5 h-7 flex-1 max-w-[200px]">
                  {WEEK_BARS.map((b, i) => (
                    <div key={`${b.d}-${i}`} className="flex-1 h-full flex flex-col justify-end items-center gap-0.5">
                      <motion.div
                        initial={{ height: '10%' }}
                        animate={{ height: `${b.h}%` }}
                        transition={{ duration: 0.4, delay: i * 0.04 }}
                        className={`w-full rounded-t ${b.peak ? 'bg-[#EF4444]' : 'bg-[#EDE8DF]/22'}`}
                      />
                    </div>
                  ))}
                </div>
                <span className="font-mono-num text-xs font-semibold text-[#EDE8DF] shrink-0">₹3,110</span>
              </div>
            </motion.div>
          )}

          {/* SCENE 02: ORBITAL MONTH WHEEL */}
          {scene.id === 'month-wheel' && (
            <motion.div
              key="scene-month-wheel"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className="rounded-2xl bg-[#121521] border border-[#EDE8DF]/12 p-4 grid grid-cols-1 sm:grid-cols-[0.95fr_1.05fr] gap-4 items-center"
            >
              {/* Mini Curved Month Dial */}
              <div className="relative flex flex-col gap-2 py-1 pl-3 border-l border-[#EF4444]/25">
                <div className="flex items-center justify-between pb-1">
                  <span className="font-mono-num text-[9px] uppercase tracking-[0.18em] text-[#8E92A4]">
                    Dial Month
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Previous month"
                      onClick={() => {
                        setWheelIdx((i) => Math.max(0, i - 1));
                        setPlaying(false);
                      }}
                      className="w-6 h-6 rounded-full bg-[#090B11] border border-[#EDE8DF]/12 flex items-center justify-center text-[#9CA3B5] hover:text-white cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next month"
                      onClick={() => {
                        setWheelIdx((i) => Math.min(WHEEL_MONTHS.length - 1, i + 1));
                        setPlaying(false);
                      }}
                      className="w-6 h-6 rounded-full bg-[#090B11] border border-[#EDE8DF]/12 flex items-center justify-center text-[#9CA3B5] hover:text-white cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {WHEEL_MONTHS.map((m, idx) => {
                  const isSelected = idx === wheelIdx;
                  const dist = Math.abs(idx - wheelIdx);
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => {
                        setWheelIdx(idx);
                        setPlaying(false);
                      }}
                      style={{ marginLeft: dist === 0 ? 14 : dist === 1 ? 6 : 0 }}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full font-mono-num text-[11px] transition-all w-fit cursor-pointer ${
                        isSelected
                          ? 'bg-[#EF4444] text-white font-semibold shadow-[0_0_20px_rgba(239,68,68,0.4)]'
                          : 'bg-[#090B11]/85 border border-[#EDE8DF]/10 text-[#8E92A4] hover:text-[#EDE8DF]'
                      }`}
                    >
                      {m.hasData && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? 'bg-white' : 'bg-[#EF4444]/80'
                          }`}
                        />
                      )}
                      <span>{m.key}</span>
                    </button>
                  );
                })}
              </div>

              {/* Reactive Month Summary Card */}
              <motion.div
                key={activeMonth.key}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.22 }}
                className="rounded-xl bg-[#090B11]/90 border border-[#EF4444]/25 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-[10px] uppercase tracking-widest text-[#FCA5A5]">
                    {activeMonth.key}
                  </span>
                  <span className="font-mono-num text-[10px] text-[#8E92A4]">
                    {activeMonth.entries} entries
                  </span>
                </div>
                <div>
                  <p className="font-mono-num text-3xl font-semibold text-[#EDE8DF]">
                    {activeMonth.spent}
                  </p>
                  <p className="text-[11px] text-[#8E92A4] mt-0.5">
                    {activeMonth.pct} of monthly ₹10,000 target
                  </p>
                </div>
                <p className="text-[11px] text-[#9CA3B5]">
                  Click any pill or arrow on the wheel — Dashboard &amp; Analytics snap instantly.
                </p>
              </motion.div>
            </motion.div>
          )}

          {/* SCENE 03: EASY ADD & ICON GRID */}
          {scene.id === 'easy-add' && (
            <motion.div
              key="scene-easy-add"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className="rounded-2xl bg-[#121521] border border-[#EDE8DF]/12 p-4 space-y-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <span className="font-mono-num text-3xl font-semibold text-[#EDE8DF]">
                    ₹{quickTotal}
                  </span>
                  <span className="text-xs text-[#9CA3B5]">
                    in <strong className="text-[#EDE8DF]">{activeCat.name}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {[50, 100, 500].map((inc) => (
                    <button
                      key={inc}
                      type="button"
                      onClick={() => {
                        setBonusAmount((b) => (b + inc > 2000 ? 0 : b + inc));
                        setPlaying(false);
                      }}
                      className="h-7 px-2 rounded-lg bg-[#090B11] border border-[#EDE8DF]/12 hover:border-[#EF4444]/50 font-mono-num text-[11px] text-[#EDE8DF] cursor-pointer"
                    >
                      +{inc}
                    </button>
                  ))}
                </div>
              </div>

              {/* Real Category Icon Picker Grid */}
              <div className="grid grid-cols-4 gap-2">
                {ICON_CATEGORIES.map((cat) => {
                  const IconComponent = cat.Icon;
                  const active = cat.id === selectedCatId;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedCatId(cat.id);
                        setBonusAmount(0);
                        setLoggedFlash(false);
                        setPlaying(false);
                      }}
                      className={`rounded-xl px-2 py-2 border flex items-center gap-2 text-[11px] font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-[#EF4444]/16 border-[#EF4444] text-white'
                          : 'bg-[#090B11]/85 border-[#EDE8DF]/10 text-[#9CA3B5] hover:text-[#EDE8DF]'
                      }`}
                    >
                      <IconComponent
                        className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#EF4444]' : 'text-[#8E92A4]'}`}
                      />
                      <span className="truncate">{cat.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-3 pt-0.5">
                <span className="text-[11px] text-[#8E92A4]">
                  Group: <strong className="text-[#EDE8DF]">{activeCat.group}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setLoggedFlash(true);
                    setPlaying(false);
                  }}
                  className="h-8 px-4 rounded-xl bg-[#EF4444] hover:brightness-110 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {loggedFlash ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Logged ₹{quickTotal}</span>
                    </>
                  ) : (
                    <span>+ Log Entry</span>
                  )}
                </button>
              </div>
            </motion.div>
          )}

          {/* SCENE 04: CAMPUS DUEL */}
          {scene.id === 'campus-duel' && (
            <motion.div
              key="scene-campus-duel"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className="rounded-2xl bg-[#121521] border border-[#EDE8DF]/12 p-4 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-[#EF4444]/16 border border-[#EF4444]/35 flex items-center justify-center text-[#EF4444]">
                    <Flame className="w-3.5 h-3.5" />
                  </span>
                  <div>
                    <span className="block font-mono-num text-[9px] uppercase tracking-[0.14em] text-[#8E92A4]">
                      Campus Duel · Dec ’26
                    </span>
                    <span className="font-serif-display text-xl text-[#EDE8DF]">
                      {activeDuel.title}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setDuelIdx((i) => (i + 1) % DUEL_MATCHUPS.length);
                    setPlaying(false);
                  }}
                  className="h-7 px-3 rounded-lg bg-[#090B11] border border-[#EDE8DF]/12 hover:border-[#EF4444]/45 text-[11px] font-medium text-[#EDE8DF] cursor-pointer"
                >
                  Swap duel
                </button>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="text-xs text-[#EDE8DF] font-semibold">{activeDuel.leftName}</span>
                    <span className="ml-2 font-mono-num text-sm font-semibold text-[#EF4444]">
                      {activeDuel.leftAmt}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="mr-2 font-mono-num text-sm font-semibold text-[#9CA3B5]">
                      {activeDuel.rightAmt}
                    </span>
                    <span className="text-xs text-[#EDE8DF] font-semibold">{activeDuel.rightName}</span>
                  </div>
                </div>

                <div className="h-3.5 rounded-full bg-[#090B11] overflow-hidden flex p-0.5 gap-1">
                  <motion.div
                    key={`left-${activeDuel.id}`}
                    initial={{ width: '0%' }}
                    animate={{ width: `${activeDuel.leftPct}%` }}
                    transition={{ duration: 0.55, ease: 'easeOut' }}
                    className="h-full rounded-full bg-[#EF4444] shadow-[0_0_14px_rgba(239,68,68,0.4)]"
                  />
                  <motion.div
                    key={`right-${activeDuel.id}`}
                    initial={{ width: '0%' }}
                    animate={{ width: `${activeDuel.rightPct}%` }}
                    transition={{ duration: 0.55, delay: 0.08, ease: 'easeOut' }}
                    className="h-full rounded-full bg-[#EDE8DF]/40"
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#9CA3B5]">
                  <span>{activeDuel.verdict}</span>
                  <span className="font-mono-num text-[#EDE8DF]">
                    {activeDuel.leftPct}% / {activeDuel.rightPct}%
                  </span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Caption & Interactive Chapter Strip */}
        <div className="space-y-2.5">
          <p className="text-xs text-[#9CA3B5]">{scene.caption}</p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {SCENES.map((item, idx) => {
              const isActive = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectScene(idx)}
                  className={`relative rounded-xl px-2.5 py-2 text-left border transition-colors cursor-pointer overflow-hidden ${
                    isActive
                      ? 'bg-[#141724] border-[#EF4444]/50 text-[#EDE8DF]'
                      : 'bg-[#090B11]/80 border-[#EDE8DF]/8 text-[#7C8096] hover:text-[#EDE8DF]'
                  }`}
                >
                  <span className="block font-mono-num text-[9px] text-[#EF4444]">{item.step}</span>
                  <span className="block text-[11px] font-semibold truncate">{item.label}</span>
                  {isActive && (
                    <motion.span
                      key={`progress-${cycleKey}-${playing}`}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: playing ? 1 : 0.35 }}
                      transition={{
                        duration: playing ? SCENE_DURATION_MS / 1000 : 0.2,
                        ease: 'linear',
                      }}
                      style={{ transformOrigin: 'left center' }}
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#EF4444]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
