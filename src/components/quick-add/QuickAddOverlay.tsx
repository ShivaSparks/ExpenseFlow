import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Calendar, Check, Plus, RotateCcw, Sparkles, X } from 'lucide-react';
import { expenseRepository } from '../../data/repositoryClient';
import {
  formatINR,
  getTodayString,
  getYesterdayString,
  parseLocalDate,
  rupeesToPaise,
} from '../../lib/format';
import { CategoryIcon } from '../../lib/icons';
import type { AppTheme, Category, Entry } from '../../types/domain';
import { MiniCalendar } from '../ui/MiniCalendar';
import { TinySpiderIcon } from '../ui/SpiderMotifs';

interface QuickAddOverlayProps {
  open: boolean;
  onClose: () => void;
  categories: Category[];
  entries: Entry[];
  onSaved: (message: string) => void;
  onAddCategory?: () => void;
  theme?: AppTheme;
}

const AMOUNT_PRESETS = [50, 80, 100, 200, 500];

export function QuickAddOverlay({
  open,
  onClose,
  categories,
  entries,
  onSaved,
  onAddCategory,
  theme = 'default',
}: QuickAddOverlayProps) {
  const isSpidey = theme === 'spiderman';
  const [amountInput, setAmountInput] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [date, setDate] = useState(getTodayString());
  const [note, setNote] = useState('');
  const [justSaved, setJustSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const amountRef = useRef<HTMLInputElement>(null);

  const todayStr = getTodayString();
  const yesterdayStr = getYesterdayString();

  useEffect(() => {
    if (!open) return;
    setAmountInput('');
    setDate(getTodayString());
    setNote('');
    setJustSaved(false);
    setSubmitting(false);

    const activeIds = new Set(categories.map((c) => c.id));
    const recentValid = entries.find((e) => activeIds.has(e.categoryId));
    setCategoryId(recentValid?.categoryId ?? categories[0]?.id ?? '');

    const timer = setTimeout(() => {
      amountRef.current?.focus();
    }, 60);
    return () => clearTimeout(timer);
  }, [open, categories, entries]);

  const recentAmountByCat = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of entries) {
      if (!map.has(e.categoryId)) {
        map.set(e.categoryId, e.amountPaise);
      }
    }
    return map;
  }, [entries]);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? categories[0],
    [categories, categoryId]
  );

  const suggestedChip = useMemo(() => {
    if (!selectedCategory) return null;
    const recentPaise = recentAmountByCat.get(selectedCategory.id);
    if (!recentPaise || recentPaise <= 0) return null;
    return {
      category: selectedCategory,
      amountPaise: recentPaise,
    };
  }, [selectedCategory, recentAmountByCat]);

  const yesterdayLatest = useMemo(() => {
    const catMap = new Map(categories.map((c) => [c.id, c]));
    const found = entries.find((e) => e.date === yesterdayStr && catMap.has(e.categoryId));
    if (!found) return null;
    return {
      entry: found,
      category: catMap.get(found.categoryId)!,
    };
  }, [entries, categories, yesterdayStr]);

  const commitSave = async (
    paise: number,
    targetCategoryId: string,
    targetDate: string,
    targetNote?: string
  ) => {
    if (submitting || paise <= 0 || !targetCategoryId) return;
    setSubmitting(true);
    try {
      const cat = categories.find((c) => c.id === targetCategoryId);
      await expenseRepository.addEntry({
        date: targetDate,
        amountPaise: paise,
        categoryId: targetCategoryId,
        note: targetNote,
      });
      setJustSaved(true);
      onSaved(`Logged ${cat?.name ?? 'expense'} · ${formatINR(paise)}`);
      setTimeout(() => {
        onClose();
      }, 420);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amountInput.replace(/,/g, '').trim());
    const paise = rupeesToPaise(numeric);
    if (!Number.isFinite(numeric) || paise <= 0) {
      amountRef.current?.focus();
      return;
    }
    await commitSave(paise, categoryId, date, note);
  };

  const handleQuickChipSave = async () => {
    if (!suggestedChip) return;
    setAmountInput(String(suggestedChip.amountPaise / 100));
    await commitSave(suggestedChip.amountPaise, suggestedChip.category.id, date, note);
  };

  const handleRepeatYesterday = async () => {
    if (!yesterdayLatest) return;
    setAmountInput(String(yesterdayLatest.entry.amountPaise / 100));
    setCategoryId(yesterdayLatest.category.id);
    await commitSave(
      yesterdayLatest.entry.amountPaise,
      yesterdayLatest.category.id,
      todayStr,
      yesterdayLatest.entry.note
    );
  };

  const formattedPickedDate = parseLocalDate(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="quick-add-backdrop-host"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-end min-[700px]:items-center justify-center p-0 min-[700px]:p-6"
        >
          {/* Backdrop */}
          <div
            onClick={onClose}
            className="fixed inset-0 bg-[#050508]/75 backdrop-blur-md"
          />

          {/* Centered Quick Add + Compact Side Calendar */}
          <div className="relative z-10 w-full min-[700px]:w-auto flex flex-col min-[840px]:flex-row items-center justify-center gap-4 min-[840px]:gap-6 max-h-[94dvh]">
            {/* Main Quick Add Panel */}
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Quick add expense"
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98, transition: { duration: 0.12 } }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className={`relative w-full min-[700px]:w-[470px] rounded-t-3xl min-[700px]:rounded-3xl bg-[#101116] p-5 sm:p-6 shadow-[0_32px_90px_rgba(0,0,0,0.92)] max-h-[92dvh] overflow-y-auto no-scrollbar border ${
                isSpidey ? 'border-[#E11D48]/30' : 'border-[#EDE8DF]/15'
              }`}
            >
              {/* Dangling mini spider motif at top center of modal */}
              {isSpidey && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none flex flex-col items-center -mt-3 mb-1"
                >
                  <div className="w-[1px] h-3.5 bg-white/55" />
                  <TinySpiderIcon className="w-3.5 h-3.5 text-[#E11D48] -mt-0.5 rotate-180" />
                </div>
              )}
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[var(--accent)] shadow-[0_0_12px_var(--accent-glow)]" />
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8E92A4]">
                    Quick Log
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close quick add"
                  className="min-w-[40px] min-h-[40px] -mr-1.5 flex items-center justify-center rounded-full text-[#8E92A4] hover:text-[#EDE8DF] hover:bg-[#EDE8DF]/8 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {justSaved ? (
                <motion.div
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="py-12 flex flex-col items-center justify-center gap-3"
                >
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                    className="w-16 h-16 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] flex items-center justify-center shadow-[0_0_40px_var(--accent-glow)]"
                  >
                    <Check className="w-8 h-8" strokeWidth={2.75} />
                  </motion.div>
                  <p className="font-serif-display text-3xl text-[#EDE8DF]">Logged</p>
                </motion.div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* Amount-First Hero Input + 1-Click Rupee Presets */}
                  <div className="space-y-2">
                    <div className="rounded-2xl bg-[#0B0B10] border border-[#EDE8DF]/12 focus-within:border-[var(--accent-border)] transition-colors px-4 py-2.5 flex items-baseline gap-2">
                      <span className="font-serif-display text-4xl sm:text-5xl text-[var(--accent)] select-none">
                        ₹
                      </span>
                      <input
                        ref={amountRef}
                        id="quick-add-amount"
                        name="amount"
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="1"
                        placeholder="0"
                        value={amountInput}
                        onChange={(e) => setAmountInput(e.target.value)}
                        aria-label="Amount in rupees"
                        className="w-full bg-transparent font-serif-display text-5xl text-[#EDE8DF] placeholder:text-[#7C8096]/60 focus:outline-none tabular-nums"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {AMOUNT_PRESETS.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => {
                            const cur = Number(amountInput) || 0;
                            setAmountInput(String(cur + amt));
                          }}
                          className="min-h-[34px] rounded-full bg-[#191A26] hover:bg-[#232436] border border-[#EDE8DF]/10 px-3 font-mono-num text-[11px] font-medium text-[#EDE8DF] transition-colors cursor-pointer"
                        >
                          +₹{amt}
                        </button>
                      ))}
                      {amountInput && (
                        <button
                          type="button"
                          onClick={() => setAmountInput('')}
                          className="min-h-[34px] rounded-full px-2.5 text-[11px] text-[#8E92A4] hover:text-[#EDE8DF] cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Smart One-Click Suggestions */}
                  {(suggestedChip || yesterdayLatest) && (
                    <div className="flex flex-wrap items-center gap-2">
                      {suggestedChip && (
                        <button
                          type="button"
                          onClick={handleQuickChipSave}
                          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-border)] px-3.5 text-xs font-semibold text-[var(--accent)] hover:brightness-110 transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {suggestedChip.category.name} {formatINR(suggestedChip.amountPaise)}?
                          </span>
                        </button>
                      )}

                      {yesterdayLatest && (
                        <button
                          type="button"
                          onClick={handleRepeatYesterday}
                          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-[#EDE8DF]/6 border border-[#EDE8DF]/12 px-3.5 text-xs font-medium text-[#EDE8DF] hover:bg-[#EDE8DF]/12 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-[#8E92A4]" />
                          <span>
                            Repeat yesterday ({yesterdayLatest.category.name}{' '}
                            {formatINR(yesterdayLatest.entry.amountPaise)})
                          </span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Fine Category Chips Only */}
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8E92A4] mb-2">
                      Category
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {categories.map((cat) => {
                        const active = cat.id === categoryId;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setCategoryId(cat.id)}
                            className={`min-h-[40px] inline-flex items-center gap-2 rounded-xl px-3 text-xs sm:text-sm font-medium border transition-all cursor-pointer ${
                              active
                                ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)] shadow-[0_0_20px_var(--accent-glow)]'
                                : 'bg-[#171722] text-[#EDE8DF] border-[#EDE8DF]/10 hover:border-[#EDE8DF]/25'
                            }`}
                          >
                            <CategoryIcon name={cat.icon} className="w-4 h-4" />
                            <span>{cat.name}</span>
                          </button>
                        );
                      })}
                      {onAddCategory && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onAddCategory();
                          }}
                          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl px-3 text-xs sm:text-sm font-medium border border-dashed border-[var(--accent-border)] bg-[var(--accent-soft)]/60 text-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Category</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Date Shortcut Pills + Mobile Compulsory Calendar */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDate(todayStr)}
                          className={`min-h-[38px] rounded-full px-3.5 text-xs font-medium border transition-colors cursor-pointer ${
                            date === todayStr
                              ? 'bg-[#EDE8DF]/14 border-[#EDE8DF]/30 text-[#EDE8DF]'
                              : 'bg-transparent border-[#EDE8DF]/10 text-[#8E92A4] hover:text-[#EDE8DF]'
                          }`}
                        >
                          Today
                        </button>
                        <button
                          type="button"
                          onClick={() => setDate(yesterdayStr)}
                          className={`min-h-[38px] rounded-full px-3.5 text-xs font-medium border transition-colors cursor-pointer ${
                            date === yesterdayStr
                              ? 'bg-[#EDE8DF]/14 border-[#EDE8DF]/30 text-[#EDE8DF]'
                              : 'bg-transparent border-[#EDE8DF]/10 text-[#8E92A4] hover:text-[#EDE8DF]'
                          }`}
                        >
                          Yesterday
                        </button>
                      </div>

                      <span className="inline-flex items-center gap-1.5 font-mono-num text-xs text-[var(--accent)]">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{formattedPickedDate}</span>
                      </span>
                    </div>

                    {/* Compulsory Inline Calendar on Mobile (< 840px) */}
                    <div className="min-[840px]:hidden">
                      <MiniCalendar value={date} onChange={setDate} />
                    </div>

                    <input
                      id="quick-add-note"
                      name="note"
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Optional note (e.g. cold coffee + maggi)"
                      className="w-full min-h-[42px] rounded-xl bg-[#0B0B10]/85 border border-[#EDE8DF]/10 px-3.5 text-xs sm:text-sm text-[#EDE8DF] placeholder:text-[#7C8096] focus:outline-none focus:border-[var(--accent-border)]"
                    />
                  </div>

                  {/* Primary Save Action */}
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.98 }}
                    disabled={!amountInput || Number(amountInput) <= 0 || !categoryId || submitting}
                    className="w-full min-h-[46px] rounded-2xl bg-[var(--accent)] text-[var(--accent-ink)] font-semibold text-sm flex items-center justify-center gap-2 shadow-[0_0_32px_var(--accent-glow)] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                  >
                    <span>Save Expense</span>
                    <kbd className="rounded bg-black/20 px-2 py-0.5 font-mono-num text-[11px]">
                      Enter
                    </kbd>
                  </motion.button>
                </form>
              )}
            </motion.div>

            {/* Desktop (>= 840px) Compact Pop-Out Calendar Card */}
            {!justSaved && (
              <div className="hidden min-[840px]:block min-[1180px]:absolute min-[1180px]:left-[calc(100%+24px)] min-[1180px]:top-1/2 min-[1180px]:-translate-y-1/2 w-[292px]">
                <motion.div
                  initial={{ opacity: 0, x: -24, scale: 0.95 }}
                  animate={{
                    opacity: 1,
                    x: 0,
                    scale: 1,
                    transition: { type: 'spring', stiffness: 360, damping: 28, delay: 0.05 },
                  }}
                  exit={{ opacity: 0, x: -16, scale: 0.97, transition: { duration: 0.1, delay: 0 } }}
                  className="w-full rounded-3xl bg-[#13141C] border border-[#EDE8DF]/15 p-4 shadow-[0_32px_90px_rgba(0,0,0,0.92)]"
                >
                  <div className="flex items-center justify-between mb-2.5 px-1">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8E92A4]">
                      Pick Date
                    </span>
                    <span className="font-mono-num text-xs font-medium text-[var(--accent)]">
                      {formattedPickedDate}
                    </span>
                  </div>
                  <MiniCalendar
                    value={date}
                    onChange={setDate}
                    className="border-0 bg-[#0B0B10]/75"
                  />
                </motion.div>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
