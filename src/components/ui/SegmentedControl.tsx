import { motion } from 'motion/react';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  badge?: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T, rect?: DOMRect) => void;
  layoutId: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  size = 'md',
  className = '',
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      className={`inline-flex items-center rounded-full bg-[#111420] border border-[#EDE8DF]/10 ${
        size === 'sm' ? 'p-0.5 sm:p-1' : 'p-1'
      } ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={(e) => onChange(opt.value, e.currentTarget.getBoundingClientRect())}
            className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full font-medium transition-colors cursor-pointer whitespace-nowrap ${
              size === 'sm' ? 'min-h-[32px] sm:min-h-[36px] px-2 sm:px-3.5 text-[11px] sm:text-xs' : 'min-h-[40px] px-4 text-sm'
            } ${active ? 'text-[var(--accent-ink)]' : 'text-[#8E92A4] hover:text-[#EDE8DF]'}`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 -z-10 rounded-full bg-[var(--accent)]"
              />
            )}
            <span>{opt.label}</span>
            {opt.badge && (
              <kbd
                className={`hidden sm:inline-flex items-center justify-center rounded px-1.5 py-0.5 font-mono-num text-[10px] leading-none ${
                  active
                    ? 'bg-black/20 text-[var(--accent-ink)]'
                    : 'bg-[#EDE8DF]/8 text-[#8E92A4]'
                }`}
              >
                {opt.badge}
              </kbd>
            )}
          </button>
        );
      })}
    </div>
  );
}
