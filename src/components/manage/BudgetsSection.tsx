import { useEffect, useMemo, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { expenseRepository } from '../../data/repositoryClient';
import { DEFAULT_MONTHLY_BUDGET_PAISE, resolveMonthBudget } from '../../lib/calculations';
import { formatINR, formatMonthTitle, paiseToRupees, rupeesToPaise } from '../../lib/format';
import type { BudgetConfig } from '../../types/domain';
import { GlassCard } from '../ui/GlassCard';

interface BudgetsSectionProps {
  budgetConfig: BudgetConfig;
  selectedMonth: string;
  onNotify: (message: string, tone?: 'lime' | 'neutral' | 'coral') => void;
}

export function BudgetsSection({
  budgetConfig,
  selectedMonth,
  onNotify,
}: BudgetsSectionProps) {
  const resolved = useMemo(
    () => resolveMonthBudget(budgetConfig, selectedMonth),
    [budgetConfig, selectedMonth]
  );

  const [monthlyInput, setMonthlyInput] = useState(
    String(Math.round(paiseToRupees(resolved.monthlyBudgetPaise)))
  );

  useEffect(() => {
    setMonthlyInput(String(Math.round(paiseToRupees(resolved.monthlyBudgetPaise))));
  }, [resolved]);

  const monthlyPaise = rupeesToPaise(Number(monthlyInput) || 0);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (monthlyPaise <= 0) {
      onNotify('Monthly budget must be greater than ₹0', 'coral');
      return;
    }
    await expenseRepository.updateBudgetConfig({
      monthlyBudgetsByMonth: {
        ...(budgetConfig.monthlyBudgetsByMonth ?? {}),
        [selectedMonth]: monthlyPaise,
      },
    });
    onNotify(`Saved budget for ${formatMonthTitle(selectedMonth)}`, 'lime');
  };

  const handleResetMonthToDefault = async () => {
    const nextMonthly = { ...(budgetConfig.monthlyBudgetsByMonth ?? {}) };
    delete nextMonthly[selectedMonth];
    await expenseRepository.updateBudgetConfig({
      monthlyBudgetsByMonth: nextMonthly,
    });
    onNotify(
      `Reset ${formatMonthTitle(selectedMonth)} to ${formatINR(DEFAULT_MONTHLY_BUDGET_PAISE)}`,
      'neutral'
    );
  };

  return (
    <form onSubmit={handleSave}>
      <GlassCard className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-serif-display text-3xl text-[#EDE8DF]">Monthly Budget</h2>

          <div className="flex items-center gap-3">
            {resolved.isCustomMonthly && (
              <button
                type="button"
                onClick={() => void handleResetMonthToDefault()}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full bg-[#EDE8DF]/8 hover:bg-[#EDE8DF]/14 px-3 text-xs text-[#8E92A4] hover:text-[#EDE8DF] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
            <span className="font-mono-num text-sm text-[var(--accent)]">
              {formatINR(monthlyPaise)} / month
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0B0B10]/90 border border-[#EDE8DF]/10 focus-within:border-[var(--accent-border)] px-4 py-3 flex items-baseline gap-2">
          <span className="font-serif-display text-3xl sm:text-4xl text-[var(--accent)]">₹</span>
          <input
            id="monthly-budget-input"
            name="monthlyBudget"
            type="number"
            min="100"
            step="100"
            value={monthlyInput}
            onChange={(e) => setMonthlyInput(e.target.value)}
            aria-label="Monthly budget in rupees"
            className="w-full bg-transparent font-serif-display text-4xl sm:text-5xl text-[#EDE8DF] focus:outline-none tabular-nums"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] px-6 text-sm font-semibold hover:brightness-110 transition-all cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Save Budget</span>
          </button>
        </div>
      </GlassCard>
    </form>
  );
}
