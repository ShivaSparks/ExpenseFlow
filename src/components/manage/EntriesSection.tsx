import { useEffect, useMemo, useState } from 'react';
import { Check, Minus, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { expenseRepository } from '../../data/repositoryClient';
import {
  formatDayHeader,
  formatINR,
  formatMonthTitle,
  getMonthKey,
  paiseToRupees,
  rupeesToPaise,
} from '../../lib/format';
import { CategoryIcon } from '../../lib/icons';
import type { Category, Entry } from '../../types/domain';
import { EmptyState } from '../ui/EmptyState';
import { GlassCard } from '../ui/GlassCard';

interface EntriesSectionProps {
  entries: Entry[];
  categories: Category[];
  selectedMonth: string;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onOpenQuickAdd: () => void;
  onNotify: (
    message: string,
    tone?: 'lime' | 'neutral' | 'coral',
    action?: { label: string; onAction: () => void }
  ) => void;
}

export function EntriesSection({
  entries,
  categories,
  selectedMonth,
  searchInputRef,
  onOpenQuickAdd,
  onNotify,
}: EntriesSectionProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editNote, setEditNote] = useState('');

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const monthEntries = useMemo(
    () => entries.filter((e) => getMonthKey(e.date) === selectedMonth),
    [entries, selectedMonth]
  );

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return monthEntries.filter((entry) => {
      if (categoryFilter !== 'all' && entry.categoryId !== categoryFilter) return false;
      if (!q) return true;
      const cat = catMap.get(entry.categoryId);
      const hay = `${cat?.name ?? ''} ${entry.note ?? ''} ${entry.date} ${paiseToRupees(entry.amountPaise)}`.toLowerCase();
      return hay.includes(q);
    });
  }, [monthEntries, categoryFilter, search, catMap]);

  // Prune any selected IDs that are no longer present in the filtered view
  useEffect(() => {
    const validIds = new Set(filteredEntries.map((e) => e.id));
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (validIds.has(id)) next.add(id);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [filteredEntries]);

  const groupedByDay = useMemo(() => {
    const groups: { date: string; totalPaise: number; items: Entry[] }[] = [];
    const byDate = new Map<string, Entry[]>();
    for (const e of filteredEntries) {
      const list = byDate.get(e.date);
      if (list) list.push(e);
      else byDate.set(e.date, [e]);
    }
    const sortedDates = Array.from(byDate.keys()).sort((a, b) => b.localeCompare(a));
    for (const date of sortedDates) {
      const items = byDate.get(date)!;
      const totalPaise = items.reduce((acc, item) => acc + item.amountPaise, 0);
      groups.push({ date, totalPaise, items });
    }
    return groups;
  }, [filteredEntries]);

  const allSelected =
    filteredEntries.length > 0 && selectedIds.size === filteredEntries.length;
  const someSelected =
    selectedIds.size > 0 && selectedIds.size < filteredEntries.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredEntries.map((e) => e.id)));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDeleteSelected = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const deleted = await expenseRepository.deleteEntries(ids);
    setSelectedIds(new Set());
    setEditingId(null);
    if (deleted.length === 0) return;

    onNotify(
      `Deleted ${deleted.length} ${deleted.length === 1 ? 'entry' : 'entries'}`,
      'neutral',
      {
        label: 'Undo',
        onAction: () => {
          void expenseRepository.restoreEntries(deleted);
        },
      }
    );
  };

  const startEdit = (entry: Entry) => {
    setEditingId(entry.id);
    setEditDate(entry.date);
    setEditAmount(String(entry.amountPaise / 100));
    setEditCategoryId(entry.categoryId);
    setEditNote(entry.note ?? '');
  };

  const saveEdit = async (id: string) => {
    const paise = rupeesToPaise(Number(editAmount));
    if (paise <= 0 || !editCategoryId || !editDate) return;
    await expenseRepository.updateEntry(id, {
      date: editDate,
      amountPaise: paise,
      categoryId: editCategoryId,
      note: editNote,
    });
    setEditingId(null);
    onNotify('Entry updated', 'lime');
  };

  const handleDelete = async (entry: Entry) => {
    const deleted = await expenseRepository.deleteEntry(entry.id);
    if (!deleted) return;
    const catName = catMap.get(deleted.categoryId)?.name ?? 'Entry';
    onNotify(`Deleted ${catName} · ${formatINR(deleted.amountPaise)}`, 'neutral', {
      label: 'Undo',
      onAction: () => {
        void expenseRepository.restoreEntry(deleted);
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* Header + Filters + Bulk Selection Bar */}
      <GlassCard className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif-display text-2xl sm:text-3xl text-[#EDE8DF]">Entries</h2>
            <p className="text-xs text-[#8E92A4]">
              {filteredEntries.length} {filteredEntries.length === 1 ? 'entry' : 'entries'} in{' '}
              <span className="text-[var(--accent)] font-medium">{formatMonthTitle(selectedMonth)}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="hidden min-[700px]:inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent)] hover:brightness-110 px-4 text-xs font-semibold text-[var(--accent-ink)] transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Quick Add</span>
          </button>
        </div>

        {/* Search + Category Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[#7C8096] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              id="entries-search"
              name="entriesSearch"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes, category... (/)"
              aria-label="Search entries"
              className="w-full min-h-[44px] rounded-xl bg-[#0B0B10]/85 border border-[#EDE8DF]/10 pl-10 pr-3 text-xs text-[#EDE8DF] placeholder:text-[#7C8096] focus:outline-none focus:border-[var(--accent-border)]"
            />
          </div>

          <select
            id="entries-category-filter"
            name="entriesCategoryFilter"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="min-h-[44px] rounded-xl bg-[#0B0B10]/85 border border-[#EDE8DF]/10 px-3.5 text-xs text-[#EDE8DF] focus:outline-none focus:border-[var(--accent-border)]"
          >
            <option value="all" className="bg-[#12121A]">
              All categories
            </option>
            {categories.map((c) => (
              <option key={c.id} value={c.id} className="bg-[#12121A]">
                {c.name}
                {c.archived ? ' (archived)' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Select All & Bulk Delete Bar */}
        {filteredEntries.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#EDE8DF]/8">
            <button
              type="button"
              onClick={toggleSelectAll}
              aria-pressed={allSelected}
              className="min-h-[44px] inline-flex items-center gap-2.5 rounded-xl px-2.5 text-xs font-medium text-[#EDE8DF] hover:bg-[#EDE8DF]/6 transition-colors cursor-pointer"
            >
              <span
                className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                  allSelected || someSelected
                    ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]'
                    : 'bg-[#0B0B10] border-[#EDE8DF]/25'
                }`}
              >
                {allSelected ? (
                  <Check className="w-3.5 h-3.5" strokeWidth={3} />
                ) : someSelected ? (
                  <Minus className="w-3.5 h-3.5" strokeWidth={3} />
                ) : null}
              </span>
              <span>
                {allSelected ? 'Deselect all' : `Select all (${filteredEntries.length})`}
              </span>
            </button>

            {selectedIds.size > 0 && (
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-xs text-[#8E92A4]">
                  {selectedIds.size} selected
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="min-h-[40px] rounded-xl px-3 text-xs font-medium text-[#8E92A4] hover:text-[#EDE8DF] hover:bg-[#EDE8DF]/8 transition-colors cursor-pointer"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteSelected()}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A5F]/15 hover:bg-[#FF5A5F]/25 border border-[#FF5A5F]/40 px-3.5 text-xs font-semibold text-[#FF5A5F] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete ({selectedIds.size})</span>
                </button>
              </div>
            )}
          </div>
        )}
      </GlassCard>

      {/* Day-Grouped Entry List */}
      {groupedByDay.length === 0 ? (
        <EmptyState
          title={`No entries in ${formatMonthTitle(selectedMonth)}`}
          description="Turn the month wheel to inspect another month, or log a new expense."
          action={
            <button
              type="button"
              onClick={onOpenQuickAdd}
              className="min-h-[44px] px-5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold cursor-pointer"
            >
              + Add Expense
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {groupedByDay.map((dayGroup) => (
            <GlassCard key={dayGroup.date} className="overflow-hidden">
              <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-[#EDE8DF]/8 bg-[#12121A]/60">
                <span className="text-xs font-semibold uppercase tracking-[0.1em] text-[#8E92A4]">
                  {formatDayHeader(dayGroup.date)}
                </span>
                <span className="font-mono-num text-sm font-semibold text-[#EDE8DF]">
                  {formatINR(dayGroup.totalPaise)}
                </span>
              </div>

              <div className="divide-y divide-[#EDE8DF]/6">
                {dayGroup.items.map((entry) => {
                  const cat = catMap.get(entry.categoryId);
                  const isEditing = editingId === entry.id;
                  const isSelected = selectedIds.has(entry.id);

                  if (isEditing) {
                    return (
                      <div
                        key={entry.id}
                        className="p-4 bg-[#0B0B10]/60 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[135px_110px_140px_1fr_auto] gap-2.5 items-center"
                      >
                        <input
                          id={`edit-date-${entry.id}`}
                          name="editDate"
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          aria-label="Edit date"
                          className="min-h-[44px] rounded-xl bg-[#14141F] border border-[#EDE8DF]/14 px-3 text-xs text-[#EDE8DF]"
                        />
                        <input
                          id={`edit-amount-${entry.id}`}
                          name="editAmount"
                          type="number"
                          step="any"
                          min="1"
                          value={editAmount}
                          onChange={(e) => setEditAmount(e.target.value)}
                          aria-label="Edit amount"
                          className="min-h-[44px] rounded-xl bg-[#14141F] border border-[#EDE8DF]/14 px-3 text-xs font-mono-num text-[#EDE8DF]"
                        />
                        <select
                          id={`edit-category-${entry.id}`}
                          name="editCategory"
                          value={editCategoryId}
                          onChange={(e) => setEditCategoryId(e.target.value)}
                          aria-label="Edit category"
                          className="min-h-[44px] rounded-xl bg-[#14141F] border border-[#EDE8DF]/14 px-3 text-xs text-[#EDE8DF]"
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id} className="bg-[#12121A]">
                              {c.name}
                            </option>
                          ))}
                        </select>
                        <input
                          id={`edit-note-${entry.id}`}
                          name="editNote"
                          type="text"
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          placeholder="Note"
                          aria-label="Edit note"
                          className="min-h-[44px] rounded-xl bg-[#14141F] border border-[#EDE8DF]/14 px-3 text-xs text-[#EDE8DF]"
                        />
                        <div className="flex items-center gap-1.5 justify-end">
                          <button
                            type="button"
                            onClick={() => void saveEdit(entry.id)}
                            aria-label="Save edit"
                            className="min-w-[44px] min-h-[44px] rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] flex items-center justify-center cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            aria-label="Cancel edit"
                            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#EDE8DF]/8 text-[#8E92A4] flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={entry.id}
                      className={`flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-5 py-2.5 transition-colors ${
                        isSelected
                          ? 'bg-[var(--accent-soft)]'
                          : 'hover:bg-[#EDE8DF]/[0.02]'
                      }`}
                    >
                      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isSelected}
                          aria-label={`Select ${cat?.name ?? 'entry'} ${formatINR(entry.amountPaise)}`}
                          onClick={() => toggleSelectOne(entry.id)}
                          className="min-w-[44px] min-h-[44px] -ml-1 flex items-center justify-center rounded-xl hover:bg-[#EDE8DF]/6 transition-colors cursor-pointer shrink-0"
                        >
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                              isSelected
                                ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--accent-ink)]'
                                : 'bg-[#0B0B10]/80 border-[#EDE8DF]/22'
                            }`}
                          >
                            {isSelected && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                          </span>
                        </button>

                        <span className="w-10 h-10 rounded-xl bg-[#181826] border border-[#EDE8DF]/10 flex items-center justify-center text-[#EDE8DF] shrink-0">
                          <CategoryIcon name={cat?.icon ?? 'tag'} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-[#EDE8DF] truncate">
                              {cat?.name ?? 'Unknown'}
                            </span>
                            {cat?.lumpy && (
                              <span className="rounded-full bg-[#A78BFA]/15 border border-[#A78BFA]/30 px-2 py-0.5 text-[10px] font-medium text-[#A78BFA]">
                                Rare
                              </span>
                            )}
                          </div>
                          {entry.note && (
                            <p className="text-xs text-[#8E92A4] truncate">{entry.note}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                        <span className="font-mono-num text-sm font-medium text-[#EDE8DF] mr-1">
                          {formatINR(entry.amountPaise)}
                        </span>
                        <button
                          type="button"
                          onClick={() => startEdit(entry)}
                          aria-label={`Edit ${cat?.name ?? 'entry'}`}
                          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#8E92A4] hover:text-[#EDE8DF] hover:bg-[#EDE8DF]/8 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(entry)}
                          aria-label={`Delete ${cat?.name ?? 'entry'}`}
                          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#8E92A4] hover:text-[#FF5A5F] hover:bg-[#FF5A5F]/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
