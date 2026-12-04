import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Calendar, Download, FileText, Printer, X } from 'lucide-react';
import { expenseRepository } from '../../data/repositoryClient';
import { resolveMonthBudget } from '../../lib/calculations';
import {
  formatINR,
  formatMonthTitle,
  getMonthBounds,
  getMonthKey,
  getTodayString,
  parseLocalDate,
} from '../../lib/format';
import {
  generateExpenseReportHtml,
  getPeriodLabel,
  triggerPdfPrint,
} from '../../lib/pdfExport';
import { escapeCsvCell } from '../../lib/validation';
import type { BudgetConfig, Category, Entry, Group, UserProfile } from '../../types/domain';
import { GlassCard } from '../ui/GlassCard';
import { MiniCalendar } from '../ui/MiniCalendar';
import { SegmentedControl } from '../ui/SegmentedControl';

interface DataSectionProps {
  profile: UserProfile;
  entries: Entry[];
  categories: Category[];
  groups: Group[];
  budgetConfig: BudgetConfig;
  selectedMonth: string;
  onNotify: (message: string, tone?: 'lime' | 'neutral' | 'coral') => void;
}

function formatShortDate(dateStr: string): string {
  return parseLocalDate(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function DataSection({
  profile,
  entries,
  categories,
  groups,
  budgetConfig,
  selectedMonth,
  onNotify,
}: DataSectionProps) {
  const [scope, setScope] = useState<'month' | 'custom'>('month');
  const monthBounds = useMemo(() => getMonthBounds(selectedMonth), [selectedMonth]);

  const [customStart, setCustomStart] = useState(monthBounds.start);
  const [customEnd, setCustomEnd] = useState(getTodayString());
  const [activeCalendar, setActiveCalendar] = useState<'start' | 'end' | null>(null);

  useEffect(() => {
    setCustomStart(monthBounds.start);
    const today = getTodayString();
    setCustomEnd(today >= monthBounds.start && today <= monthBounds.end ? today : monthBounds.end);
  }, [monthBounds]);

  useEffect(() => {
    if (!activeCalendar) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveCalendar(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeCalendar]);

  const [rangeStart, rangeEnd] =
    customStart <= customEnd ? [customStart, customEnd] : [customEnd, customStart];

  const scopedEntries = useMemo(() => {
    const list =
      scope === 'month'
        ? entries.filter((e) => getMonthKey(e.date) === selectedMonth)
        : entries.filter((e) => e.date >= rangeStart && e.date <= rangeEnd);
    return [...list].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }, [entries, scope, selectedMonth, rangeStart, rangeEnd]);

  const totalPaise = useMemo(
    () => scopedEntries.reduce((sum, e) => sum + e.amountPaise, 0),
    [scopedEntries]
  );

  const periodLabel = getPeriodLabel(scope, selectedMonth, rangeStart, rangeEnd);

  const handleExportPdf = () => {
    const resolvedBudget =
      scope === 'month'
        ? resolveMonthBudget(budgetConfig, selectedMonth).monthlyBudgetPaise
        : undefined;

    const html = generateExpenseReportHtml({
      entries: scopedEntries,
      categories,
      groups,
      profile,
      periodLabel,
      monthlyBudgetPaise: resolvedBudget,
    });

    triggerPdfPrint(html);
    onNotify(`Prepared PDF statement for ${periodLabel}`, 'lime');
  };

  const handleDownloadCsv = () => {
    const catMap = new Map(categories.map((c) => [c.id, c]));
    const groupMap = new Map(groups.map((g) => [g.id, g]));
    const header = ['Date', 'Category', 'Group', 'Amount (INR)', 'Amount (Paise)', 'Note'].join(',');
    const rows = scopedEntries.map((e) => {
      const cat = catMap.get(e.categoryId);
      const grp = cat ? groupMap.get(cat.groupId) : undefined;
      return [
        e.date,
        escapeCsvCell(cat?.name ?? 'Unknown'),
        escapeCsvCell(grp?.name ?? 'Other'),
        (e.amountPaise / 100).toFixed(2),
        String(e.amountPaise),
        escapeCsvCell(e.note ?? ''),
      ].join(',');
    });
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `expenseflow-${scope === 'month' ? selectedMonth : `${rangeStart}-to-${rangeEnd}`}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported CSV (${scopedEntries.length} entries)`, 'lime');
  };

  const handleDownloadJsonBackup = async () => {
    try {
      const payload = await expenseRepository.exportJSON();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `expenseflow-backup-${getTodayString()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify(`Exported full JSON backup (${payload.entries.length} entries)`, 'lime');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Export failed.', 'coral');
    }
  };

  return (
    <div className="space-y-5">
      <GlassCard className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-[var(--accent)]" />
            <h2 className="font-serif-display text-2xl sm:text-3xl text-[#EDE8DF]">
              Statement Export
            </h2>
          </div>

          <SegmentedControl
            layoutId="pdf-export-scope"
            size="sm"
            value={scope}
            onChange={(next) => {
              setScope(next);
              if (next === 'custom') {
                setActiveCalendar('start');
              } else {
                setActiveCalendar(null);
              }
            }}
            options={[
              { value: 'month', label: formatMonthTitle(selectedMonth) },
              { value: 'custom', label: 'Custom Dates' },
            ]}
          />
        </div>

        {/* Custom Dates Selector (opens Calendar Popup) */}
        {scope === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#0B0B10]/70 border border-[#EDE8DF]/10 p-3.5">
            <button
              type="button"
              onClick={() => setActiveCalendar('start')}
              className={`min-h-[42px] inline-flex items-center gap-2 rounded-xl px-3.5 border text-xs font-medium transition-colors cursor-pointer ${
                activeCalendar === 'start'
                  ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent)]'
                  : 'bg-[#14141F] border-[#EDE8DF]/12 text-[#EDE8DF] hover:border-[#EDE8DF]/30'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span className="text-[#8E92A4]">From:</span>
              <span className="font-mono-num font-semibold">{formatShortDate(rangeStart)}</span>
            </button>

            <span className="text-xs text-[#8E92A4]">→</span>

            <button
              type="button"
              onClick={() => setActiveCalendar('end')}
              className={`min-h-[42px] inline-flex items-center gap-2 rounded-xl px-3.5 border text-xs font-medium transition-colors cursor-pointer ${
                activeCalendar === 'end'
                  ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent)]'
                  : 'bg-[#14141F] border-[#EDE8DF]/12 text-[#EDE8DF] hover:border-[#EDE8DF]/30'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span className="text-[#8E92A4]">To:</span>
              <span className="font-mono-num font-semibold">{formatShortDate(rangeEnd)}</span>
            </button>
          </div>
        )}

        {/* Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#0B0B10]/70 border border-[#EDE8DF]/8 p-3.5">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#8E92A4]">Period</p>
            <p className="font-serif-display text-xl sm:text-2xl text-[#EDE8DF] mt-0.5 truncate">
              {periodLabel}
            </p>
          </div>
          <div className="rounded-2xl bg-[#0B0B10]/70 border border-[#EDE8DF]/8 p-3.5">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#8E92A4]">Entries</p>
            <p className="font-mono-num text-xl font-semibold text-[#EDE8DF] mt-1">
              {scopedEntries.length}
            </p>
          </div>
          <div className="rounded-2xl bg-[#0B0B10]/70 border border-[#EDE8DF]/8 p-3.5">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[#8E92A4]">Total Amount</p>
            <p className="font-mono-num text-xl font-semibold text-[var(--accent)] mt-1">
              {formatINR(totalPaise)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={scopedEntries.length === 0}
            onClick={handleDownloadCsv}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-[#EDE8DF]/8 hover:bg-[#EDE8DF]/14 disabled:opacity-40 disabled:cursor-not-allowed text-[#EDE8DF] px-4 text-xs font-semibold transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => void handleDownloadJsonBackup()}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-[#EDE8DF]/8 hover:bg-[#EDE8DF]/14 text-[#EDE8DF] px-4 text-xs font-semibold transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>JSON Backup</span>
          </button>
          <button
            type="button"
            disabled={scopedEntries.length === 0}
            onClick={handleExportPdf}
            className="min-h-[46px] inline-flex items-center gap-2 rounded-full bg-[var(--accent)] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-[var(--accent-ink)] px-6 text-sm font-semibold shadow-[0_0_28px_var(--accent-glow)] transition-all cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Export PDF Statement</span>
          </button>
        </div>
      </GlassCard>

      {/* Calendar Popup for Custom Dates */}
      <AnimatePresence>
        {activeCalendar && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div
              onClick={() => setActiveCalendar(null)}
              className="fixed inset-0 bg-[#050508]/75 backdrop-blur-md"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Choose statement date"
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              className="relative z-10 w-full max-w-[320px] rounded-3xl bg-[#13141C] border border-[#EDE8DF]/15 p-4 shadow-[0_32px_90px_rgba(0,0,0,0.92)] space-y-3"
            >
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
                  {activeCalendar === 'start' ? 'Pick Start Date' : 'Pick End Date'}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveCalendar(null)}
                  aria-label="Close calendar"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#8E92A4] hover:text-[#EDE8DF] hover:bg-[#EDE8DF]/8 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <MiniCalendar
                value={activeCalendar === 'start' ? customStart : customEnd}
                onChange={(picked) => {
                  if (activeCalendar === 'start') {
                    setCustomStart(picked);
                    setActiveCalendar('end');
                  } else {
                    setCustomEnd(picked);
                    setActiveCalendar(null);
                  }
                }}
                className="border-0 bg-[#0B0B10]/75"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
