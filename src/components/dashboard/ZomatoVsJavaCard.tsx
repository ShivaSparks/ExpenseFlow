import { memo, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Pencil, Swords, X } from 'lucide-react';
import { useCountUp } from '../../hooks/useCountUp';
import type { DuelSummary } from '../../lib/calculations';
import { formatINR } from '../../lib/format';
import { CategoryIcon } from '../../lib/icons';
import { resolveDisplayColor } from '../../lib/theme';
import type { AppTheme, Category, DuelConfig, Group } from '../../types/domain';
import { GlassCard } from '../ui/GlassCard';
import { SegmentedControl } from '../ui/SegmentedControl';

interface ZomatoVsJavaCardProps {
  duel: DuelSummary;
  duelConfig: DuelConfig;
  monthLabel: string;
  categories: Category[];
  groups: Group[];
  theme?: AppTheme;
  onSaveConfig: (config: DuelConfig) => void;
}

export const ZomatoVsJavaCard = memo(function ZomatoVsJavaCard({
  duel,
  duelConfig,
  monthLabel,
  categories,
  groups,
  theme = 'default',
  onSaveConfig,
}: ZomatoVsJavaCardProps) {
  const leftColor = resolveDisplayColor(duel.leftColor, theme);
  const rightColor = resolveDisplayColor(duel.rightColor, theme);
  const animatedTotal = useCountUp(duel.totalPaise, 420);
  const animatedLeft = useCountUp(duel.leftPaise, 420);
  const animatedRight = useCountUp(duel.rightPaise, 420);
  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(duelConfig.title);
  const [typeDraft, setTypeDraft] = useState<'categories' | 'groups'>(duelConfig.targetType);
  const [leftDraft, setLeftDraft] = useState(duelConfig.leftId);
  const [rightDraft, setRightDraft] = useState(duelConfig.rightId);

  useEffect(() => {
    setTitleDraft(duelConfig.title);
    setTypeDraft(duelConfig.targetType);
    setLeftDraft(duelConfig.leftId);
    setRightDraft(duelConfig.rightId);
    setEditing(false);
  }, [duelConfig, monthLabel]);

  const activeCategories = categories.filter((c) => !c.archived);

  const handleTypeSwitch = (nextType: 'categories' | 'groups') => {
    setTypeDraft(nextType);
    if (nextType === 'groups') {
      setLeftDraft(groups[0]?.id ?? '');
      setRightDraft(groups[1]?.id ?? groups[0]?.id ?? '');
    } else {
      const z = activeCategories.find((c) => c.id === 'cat-zomato') ?? activeCategories[0];
      const j = activeCategories.find((c) => c.id === 'cat-java') ?? activeCategories[1] ?? activeCategories[0];
      setLeftDraft(z?.id ?? '');
      setRightDraft(j?.id ?? '');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leftDraft || !rightDraft) return;
    onSaveConfig({
      title: titleDraft.trim() || 'Campus Duel',
      targetType: typeDraft,
      leftId: leftDraft,
      rightId: rightDraft,
    });
    setEditing(false);
  };

  const leftPct = Math.round(duel.leftShare * 100);
  const rightPct = 100 - leftPct;

  let verdict = `Both ${duel.leftName} and ${duel.rightName} are quiet this month.`;
  if (duel.totalPaise > 0) {
    if (duel.leftPaise > duel.rightPaise && duel.rightPaise > 0) {
      const ratio = (duel.leftPaise / duel.rightPaise).toFixed(1);
      verdict = `${duel.leftName} is costing ${ratio}× more than ${duel.rightName}.`;
    } else if (duel.leftPaise > duel.rightPaise) {
      verdict = `${duel.leftName} leads with ${formatINR(duel.leftPaise)} spent.`;
    } else if (duel.rightPaise > duel.leftPaise && duel.leftPaise > 0) {
      const ratio = (duel.rightPaise / duel.leftPaise).toFixed(1);
      verdict = `${duel.rightName} is costing ${ratio}× more than ${duel.leftName}.`;
    } else if (duel.rightPaise > duel.leftPaise) {
      verdict = `${duel.rightName} leads with ${formatINR(duel.rightPaise)} spent.`;
    } else {
      verdict = `Dead even between ${duel.leftName} and ${duel.rightName}.`;
    }
  }

  const options = typeDraft === 'groups' ? groups : activeCategories;

  return (
    <GlassCard
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.14, ease: 'easeOut' }}
      className="p-5 sm:p-6 flex flex-col justify-between gap-5"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8E92A4] block truncate">
            {duel.title} · {monthLabel}
          </span>
          <h2 className="font-serif-display text-2xl sm:text-3xl text-[#EDE8DF] mt-0.5 truncate">
            {duel.leftName} vs {duel.rightName}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono-num text-xs text-[#8E92A4]">
            {formatINR(animatedTotal)} total
          </span>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            aria-label={editing ? 'Close duel editor' : 'Edit duel name and sides'}
            title="Customize duel name & pick 2 groups or categories"
            className={`min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center border transition-colors cursor-pointer ${
              editing
                ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                : 'bg-[#14141F] text-[#8E92A4] border-[#EDE8DF]/12 hover:text-[#EDE8DF] hover:border-[var(--accent-border)]'
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="space-y-3.5 pt-1">
          <div>
            <label
              htmlFor="duel-title-input"
              className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8E92A4] mb-1.5"
            >
              Duel Name
            </label>
            <input
              id="duel-title-input"
              name="duelTitle"
              type="text"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              placeholder="e.g. Campus Duel, Food Battle"
              className="w-full min-h-[42px] rounded-xl bg-[#0B0B10]/90 border border-[#EDE8DF]/14 px-3.5 text-xs text-[#EDE8DF] focus:outline-none focus:border-[var(--accent-border)]"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8E92A4]">
              Battle Between
            </span>
            <SegmentedControl
              layoutId="duel-target-type"
              size="sm"
              value={typeDraft}
              onChange={handleTypeSwitch}
              options={[
                { value: 'groups', label: '2 Groups' },
                { value: 'categories', label: '2 Categories' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-[11px] text-[#8E92A4]">Side A</span>
              <select
                id="duel-left-select"
                name="duelLeft"
                value={leftDraft}
                onChange={(e) => setLeftDraft(e.target.value)}
                className="mt-1 w-full min-h-[42px] rounded-xl bg-[#0B0B10]/90 border border-[#EDE8DF]/14 px-3 text-xs text-[#EDE8DF] focus:outline-none focus:border-[var(--accent-border)]"
              >
                {options.map((item) => (
                  <option key={item.id} value={item.id} className="bg-[#12121A]">
                    {item.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] text-[#8E92A4]">Side B</span>
              <select
                id="duel-right-select"
                name="duelRight"
                value={rightDraft}
                onChange={(e) => setRightDraft(e.target.value)}
                className="mt-1 w-full min-h-[42px] rounded-xl bg-[#0B0B10]/90 border border-[#EDE8DF]/14 px-3 text-xs text-[#EDE8DF] focus:outline-none focus:border-[var(--accent-border)]"
              >
                {options.map((item) => (
                  <option key={item.id} value={item.id} className="bg-[#12121A]">
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#EDE8DF]/8 text-xs font-medium text-[#8E92A4] hover:text-[#EDE8DF] inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold inline-flex items-center gap-1.5 hover:brightness-110 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Save Duel
            </button>
          </div>
        </form>
      ) : (
        <>
          {/* Head-to-head amounts */}
          <div className="grid grid-cols-2 gap-4">
            <div
              className="rounded-2xl bg-[#0B0B10]/65 border p-3.5 space-y-1"
              style={{ borderColor: `${leftColor}38` }}
            >
              <div
                className="flex items-center gap-1.5 text-xs font-semibold truncate"
                style={{ color: leftColor }}
              >
                {duel.leftIcon ? (
                  <CategoryIcon name={duel.leftIcon} className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Swords className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate">{duel.leftName}</span>
              </div>
              <p className="font-serif-display text-3xl text-[#EDE8DF] tabular-nums">
                {formatINR(animatedLeft)}
              </p>
              <p className="font-mono-num text-[11px] text-[#8E92A4]">
                {duel.leftCount} {duel.leftCount === 1 ? 'entry' : 'entries'}
              </p>
            </div>

            <div
              className="rounded-2xl bg-[#0B0B10]/65 border p-3.5 space-y-1"
              style={{ borderColor: `${rightColor}38` }}
            >
              <div
                className="flex items-center gap-1.5 text-xs font-semibold truncate"
                style={{ color: rightColor }}
              >
                {duel.rightIcon ? (
                  <CategoryIcon name={duel.rightIcon} className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Swords className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate">{duel.rightName}</span>
              </div>
              <p className="font-serif-display text-3xl text-[#EDE8DF] tabular-nums">
                {formatINR(animatedRight)}
              </p>
              <p className="font-mono-num text-[11px] text-[#8E92A4]">
                {duel.rightCount} {duel.rightCount === 1 ? 'entry' : 'entries'}
              </p>
            </div>
          </div>

          {/* Split Comparison Bar */}
          <div className="space-y-2">
            <div className="h-2.5 rounded-full bg-[#0B0B10] overflow-hidden flex border border-[#EDE8DF]/8">
              <motion.div
                initial={{ width: '50%' }}
                animate={{ width: `${leftPct}%` }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="h-full"
                style={{ backgroundColor: leftColor }}
              />
              <motion.div
                initial={{ width: '50%' }}
                animate={{ width: `${rightPct}%` }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="h-full"
                style={{ backgroundColor: rightColor }}
              />
            </div>
            <p className="text-xs text-[#8E92A4]">{verdict}</p>
          </div>
        </>
      )}
    </GlassCard>
  );
});
