import { Layers } from 'lucide-react';
import { motion } from 'motion/react';

interface RarePurchasesToggleProps {
  excluded: boolean;
  onToggle: () => void;
  layoutId: string;
}

export function RarePurchasesToggle({
  excluded,
  onToggle,
  layoutId,
}: RarePurchasesToggleProps) {
  return (
    <div
      role="group"
      aria-label="Rare Purchases filter"
      className="max-w-full inline-flex items-center gap-1.5 sm:gap-2 rounded-full bg-[#12121A]/90 border border-[#EDE8DF]/10 p-1 pl-2.5 sm:pl-3.5 backdrop-blur-md"
    >
      <span className="inline-flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-medium text-[#8E92A4] whitespace-nowrap">
        <Layers className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />
        <span>Rare Purchases</span>
      </span>

      <div className="inline-flex items-center rounded-full bg-[#0B0B10]/80 p-0.5 border border-[#EDE8DF]/8">
        <button
          type="button"
          onClick={() => {
            if (excluded) onToggle();
          }}
          aria-pressed={!excluded}
          className={`relative z-10 min-h-[32px] sm:min-h-[34px] px-2.5 sm:px-3 rounded-full text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            !excluded ? 'text-[#0B0B10]' : 'text-[#8E92A4] hover:text-[#EDE8DF]'
          }`}
        >
          {!excluded && (
            <motion.span
              layoutId={layoutId}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 -z-10 rounded-full bg-[#A78BFA] shadow-[0_0_18px_rgba(167,139,250,0.38)]"
            />
          )}
          Include
        </button>

        <button
          type="button"
          onClick={() => {
            if (!excluded) onToggle();
          }}
          aria-pressed={excluded}
          className={`relative z-10 min-h-[32px] sm:min-h-[34px] px-2.5 sm:px-3 rounded-full text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            excluded ? 'text-[#0B0B10]' : 'text-[#8E92A4] hover:text-[#EDE8DF]'
          }`}
        >
          {excluded && (
            <motion.span
              layoutId={layoutId}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 -z-10 rounded-full bg-[#A78BFA] shadow-[0_0_18px_rgba(167,139,250,0.38)]"
            />
          )}
          Exclude
        </button>
      </div>
    </div>
  );
}
