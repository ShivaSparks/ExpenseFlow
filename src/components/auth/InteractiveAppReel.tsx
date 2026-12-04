import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Pause, Play, Plus } from 'lucide-react';

interface ReelScene {
  id: string;
  step: string;
  label: string;
  caption: string;
}

const SCENES: ReelScene[] = [
  {
    id: 'quick-log',
    step: '01',
    label: 'Quick Log',
    caption: 'Tap an amount & category — logged in under 3 seconds.',
  },
  {
    id: 'pace-ring',
    step: '02',
    label: 'Daily Pace',
    caption: 'Live monthly ring calculates exactly what is safe to spend today.',
  },
  {
    id: 'week-rhythm',
    step: '03',
    label: 'Week Rhythm',
    caption: 'Spot weekend spikes across a crisp Monday-to-Sunday bar strip.',
  },
  {
    id: 'duel-leaks',
    step: '04',
    label: 'Duels & Leaks',
    caption: 'Pit categories head-to-head and rank where money actually goes.',
  },
];

const QUICK_AMOUNTS = [
  { label: '₹120', note: 'Cold Coffee', cat: 'Java' },
  { label: '₹340', note: 'Dinner Bowl', cat: 'Zomato' },
  { label: '₹85', note: 'Campus Ride', cat: 'Auto' },
  { label: '₹490', note: 'Lab Printouts', cat: 'Academic' },
];

const WEEK_DATA = [
  { day: 'Mon', amt: '₹210', h: 32 },
  { day: 'Tue', amt: '₹390', h: 52 },
  { day: 'Wed', amt: '₹180', h: 26 },
  { day: 'Thu', amt: '₹840', h: 86, highlight: true },
  { day: 'Fri', amt: '₹460', h: 58 },
  { day: 'Sat', amt: '₹720', h: 76 },
  { day: 'Sun', amt: '₹310', h: 42 },
];

const SCENE_DURATION_MS = 4600;

export function InteractiveAppReel() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [cycleKey, setCycleKey] = useState(0);

  // Interactive controls inside scenes
  const [selectedChipIdx, setSelectedChipIdx] = useState(1);
  const [excludeRare, setExcludeRare] = useState(true);
  const [selectedDayIdx, setSelectedDayIdx] = useState(3);
  const [breakdownTab, setBreakdownTab] = useState<'categories' | 'groups'>('categories');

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
  const selectedChip = QUICK_AMOUNTS[selectedChipIdx];
  const spentDisplay = excludeRare ? '₹5,420' : '₹7,190';
  const dailySafeDisplay = excludeRare ? '₹286' : '₹176';
  const ringPct = excludeRare ? 54 : 72;
  const activeDay = WEEK_DATA[selectedDayIdx];

  return (
    <div className="rounded-3xl bg-[#0C0E16]/90 border border-[#EDE8DF]/14 overflow-hidden shadow-[0_26px_80px_rgba(0,0,0,0.65)] text-left">
      {/* Subtle App Window Bar */}
      <div className="px-4 sm:px-5 py-3 border-b border-[#EDE8DF]/8 bg-[#090A10]/90 flex items-center justify-between gap-3">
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

      {/* Animated Stage Viewport */}
      <div className="p-4 sm:p-5 min-h-[252px] flex flex-col justify-between gap-4 relative">
        <AnimatePresence mode="wait">
          {scene.id === 'quick-log' && (
            <motion.div
              key="scene-quick-log"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className="space-y-3.5"
            >
              {/* Simulated Quick-Add Sheet */}
              <div className="rounded-2xl bg-[#121521] border border-[#EDE8DF]/12 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[#8E92A4] font-semibold">
                    Quick Add Entry
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EF4444]/15 border border-[#EF4444]/35 px-2 py-0.5 text-[10px] text-[#FCA5A5] font-medium">
                    <Plus className="w-2.5 h-2.5" />
                    Tap chip to test
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-3">
                  <motion.span
                    key={selectedChip.label}
                    initial={{ opacity: 0.4, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="font-mono-num text-3xl font-semibold text-[#EDE8DF]"
                  >
                    {selectedChip.label}
                  </motion.span>
                  <span className="text-xs text-[#9CA3B5] truncate">
                    {selectedChip.cat} · {selectedChip.note}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {QUICK_AMOUNTS.map((item, idx) => {
                    const isPicked = idx === selectedChipIdx;
                    return (
                      <button
                        key={item.cat}
                        type="button"
                        onClick={() => {
                          setSelectedChipIdx(idx);
                          setPlaying(false);
                        }}
                        className={`h-7 px-2.5 rounded-lg text-[11px] font-medium border transition-all cursor-pointer ${
                          isPicked
                            ? 'bg-[#EF4444] border-[#EF4444] text-white shadow-[0_0_14px_rgba(239,68,68,0.35)]'
                            : 'bg-[#090B11] border-[#EDE8DF]/10 text-[#9CA3B5] hover:text-[#EDE8DF]'
                        }`}
                      >
                        {item.cat} · {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Resulting Logged Row */}
              <motion.div
                key={`logged-${selectedChip.cat}`}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.22 }}
                className="rounded-xl bg-[#090B11]/90 border border-[#EDE8DF]/10 px-3.5 py-2.5 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-[#EF4444] shrink-0" />
                  <span className="font-semibold text-[#EDE8DF] truncate">{selectedChip.cat}</span>
                  <span className="text-[#7C8096] truncate hidden sm:inline">{selectedChip.note}</span>
                </div>
                <span className="font-mono-num font-semibold text-[#EDE8DF] shrink-0">
                  {selectedChip.label}
                </span>
              </motion.div>
            </motion.div>
          )}

          {scene.id === 'pace-ring' && (
            <motion.div
              key="scene-pace-ring"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className="rounded-2xl bg-[#121521] border border-[#EDE8DF]/12 p-4 flex flex-col sm:flex-row items-center justify-between gap-5"
            >
              <div className="flex items-center gap-4">
                {/* Animated SVG Radial Budget Ring */}
                <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                  <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-hidden="true">
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      stroke="rgba(237,232,223,0.1)"
                      strokeWidth="9"
                      fill="none"
                    />
                    <motion.circle
                      cx="50"
                      cy="50"
                      r="40"
                      stroke="#EF4444"
                      strokeWidth="9"
                      strokeLinecap="round"
                      fill="none"
                      strokeDasharray={251.3}
                      initial={{ strokeDashoffset: 251.3 }}
                      animate={{ strokeDashoffset: 251.3 * (1 - ringPct / 100) }}
                      transition={{ duration: 0.7, ease: 'easeOut' }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono-num text-lg font-semibold text-[#EDE8DF]">{ringPct}%</span>
                    <span className="text-[9px] uppercase tracking-wider text-[#8E92A4]">Used</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-[#8E92A4] font-semibold">
                    Monthly Spend
                  </p>
                  <p className="font-mono-num text-2xl font-semibold text-[#EDE8DF]">{spentDisplay}</p>
                  <p className="text-xs text-[#9CA3B5]">
                    Safe today: <strong className="font-mono-num text-[#FCA5A5]">{dailySafeDisplay}</strong>/day
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setExcludeRare((v) => !v);
                  setPlaying(false);
                }}
                className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl bg-[#090B11] border border-[#EDE8DF]/12 hover:border-[#EF4444]/45 flex items-center justify-between sm:justify-start gap-3 transition-colors cursor-pointer"
              >
                <span className="text-[11px] text-[#EDE8DF] font-medium">Exclude Rare Purchases</span>
                <span
                  className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center ${
                    excludeRare ? 'bg-[#EF4444] justify-end' : 'bg-[#EDE8DF]/20 justify-start'
                  }`}
                >
                  <span className="w-3.5 h-3.5 rounded-full bg-white" />
                </span>
              </button>
            </motion.div>
          )}

          {scene.id === 'week-rhythm' && (
            <motion.div
              key="scene-week-rhythm"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className="rounded-2xl bg-[#121521] border border-[#EDE8DF]/12 p-4 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[#8E92A4] font-semibold">
                    This Week · Mon–Sun
                  </span>
                  <p className="font-mono-num text-xl font-semibold text-[#EDE8DF] mt-0.5">
                    {activeDay.day}: <span className="text-[#EF4444]">{activeDay.amt}</span>
                  </p>
                </div>
                <span className="text-[11px] text-[#8E92A4]">Click any day bar</span>
              </div>

              <div className="h-24 flex items-end justify-between gap-2 pt-2">
                {WEEK_DATA.map((bar, idx) => {
                  const picked = idx === selectedDayIdx;
                  return (
                    <button
                      key={bar.day}
                      type="button"
                      onClick={() => {
                        setSelectedDayIdx(idx);
                        setPlaying(false);
                      }}
                      className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer"
                    >
                      <motion.div
                        initial={{ height: '8%' }}
                        animate={{ height: `${bar.h}%` }}
                        transition={{ duration: 0.45, delay: idx * 0.04, ease: 'easeOut' }}
                        className={`w-full rounded-t-lg transition-colors ${
                          picked
                            ? 'bg-[#EF4444] shadow-[0_0_18px_rgba(239,68,68,0.45)]'
                            : 'bg-[#EDE8DF]/18 group-hover:bg-[#EDE8DF]/32'
                        }`}
                      />
                      <span
                        className={`font-mono-num text-[10px] ${
                          picked ? 'text-[#EDE8DF] font-semibold' : 'text-[#7C8096]'
                        }`}
                      >
                        {bar.day}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {scene.id === 'duel-leaks' && (
            <motion.div
              key="scene-duel-leaks"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className="rounded-2xl bg-[#121521] border border-[#EDE8DF]/12 p-4 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase tracking-[0.14em] text-[#8E92A4] font-semibold">
                  {breakdownTab === 'categories' ? 'Category Duel · Zomato vs Java' : 'Top Spend Groups'}
                </span>
                <div className="inline-flex rounded-lg bg-[#090B11] p-0.5 border border-[#EDE8DF]/10 text-[10px]">
                  <button
                    type="button"
                    onClick={() => {
                      setBreakdownTab('categories');
                      setPlaying(false);
                    }}
                    className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                      breakdownTab === 'categories' ? 'bg-[#EF4444] text-white font-semibold' : 'text-[#8E92A4]'
                    }`}
                  >
                    Categories
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBreakdownTab('groups');
                      setPlaying(false);
                    }}
                    className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                      breakdownTab === 'groups' ? 'bg-[#EF4444] text-white font-semibold' : 'text-[#8E92A4]'
                    }`}
                  >
                    Groups
                  </button>
                </div>
              </div>

              {breakdownTab === 'categories' ? (
                <div className="space-y-2.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#EDE8DF] font-medium">Zomato · ₹2,410</span>
                    <span className="text-[#9CA3B5] font-medium">Java · ₹980</span>
                  </div>
                  <div className="h-3 rounded-full bg-[#090B11] overflow-hidden flex p-0.5 gap-1">
                    <motion.div
                      initial={{ width: '0%' }}
                      animate={{ width: '71%' }}
                      transition={{ duration: 0.55, ease: 'easeOut' }}
                      className="h-full rounded-full bg-[#EF4444]"
                    />
                    <motion.div
                      initial={{ width: '0%' }}
                      animate={{ width: '29%' }}
                      transition={{ duration: 0.55, delay: 0.08, ease: 'easeOut' }}
                      className="h-full rounded-full bg-[#EDE8DF]/40"
                    />
                  </div>
                  <p className="text-[11px] text-[#8E92A4]">
                    Zomato is <strong className="text-[#FCA5A5] font-mono-num">2.5x</strong> higher this month.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {[
                    { name: 'Food & Dining', amt: '₹3,680', pct: 74, lead: true },
                    { name: 'Transport', amt: '₹1,140', pct: 34, lead: false },
                    { name: 'Outings', amt: '₹600', pct: 18, lead: false },
                  ].map((row) => (
                    <div key={row.name} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-[#EDE8DF]">{row.name}</span>
                        <span className="font-mono-num text-[#9CA3B5]">{row.amt}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#090B11] overflow-hidden">
                        <motion.div
                          initial={{ width: '0%' }}
                          animate={{ width: `${row.pct}%` }}
                          transition={{ duration: 0.5, ease: 'easeOut' }}
                          className={`h-full rounded-full ${row.lead ? 'bg-[#EF4444]' : 'bg-[#EDE8DF]/35'}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Active Caption + Timeline Filmstrip Controls */}
        <div className="space-y-3 pt-1">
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
