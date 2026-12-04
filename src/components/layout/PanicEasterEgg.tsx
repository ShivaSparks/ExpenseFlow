import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ShieldAlert, Siren } from 'lucide-react';
import type { Category } from '../../types/domain';

export type PanicStage = 'idle' | 'text' | 'falling';

interface PanicEasterEggProps {
  stage: PanicStage;
  onTrigger: () => void;
}

const FUNNY_TEXT_BY_NAME: Record<string, string> = {
  zomato: '3AM Biryani Regret',
  java: 'Liquid Survival',
  vending: 'Midnight Mistake',
  outing: 'Bad Financial Choices',
  bus: 'Sardine Express',
  auto: 'Negotiation Tax',
  'exam fees': 'Academic Damage',
  misc: 'Mystery Vanished ₹',
  spotify: 'Sad Lo-Fi Tax',
  netflix: 'Procrastination Fee',
  youtube: '2x Speed Coping',
};

/**
 * Progressively transforms categories one-by-one as `revealCount` increases.
 */
export function applyFunnyTextOverride(categories: Category[], revealCount: number): Category[] {
  return categories.map((c, idx) => {
    if (idx >= revealCount) return c;
    const key = c.name.trim().toLowerCase();
    return {
      ...c,
      name: FUNNY_TEXT_BY_NAME[key] ?? 'Questionable Spend',
    };
  });
}

/**
 * Slowly types out `dramaticText` character-by-character after `delayMs` when `active` is true.
 */
export function useDramaticText(
  normalText: string,
  dramaticText: string,
  active: boolean,
  delayMs = 0,
  charIntervalMs = 45
): { text: string; typing: boolean } {
  const [shown, setShown] = useState(normalText);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    if (!active) {
      setShown(normalText);
      setTyping(false);
      return;
    }

    let charIdx = 0;
    let charTimer: ReturnType<typeof setInterval> | null = null;

    const startTimer = setTimeout(() => {
      setTyping(true);
      setShown('');
      charTimer = setInterval(() => {
        charIdx += 1;
        setShown(dramaticText.slice(0, charIdx));
        if (charIdx >= dramaticText.length) {
          if (charTimer) clearInterval(charTimer);
          setTyping(false);
        }
      }, charIntervalMs);
    }, delayMs);

    return () => {
      clearTimeout(startTimer);
      if (charTimer) clearInterval(charTimer);
    };
  }, [active, normalText, dramaticText, delayMs, charIntervalMs]);

  return { text: active ? shown : normalText, typing };
}

export function PanicEasterEgg({ stage, onTrigger }: PanicEasterEggProps) {
  const active = stage !== 'idle';
  const [secondsLeft, setSecondsLeft] = useState(8.0);

  useEffect(() => {
    if (!active) {
      setSecondsLeft(8.0);
      return;
    }
    const start = Date.now();
    const interval = setInterval(() => {
      const remaining = Math.max(0, 8 - (Date.now() - start) / 1000);
      setSecondsLeft(remaining);
    }, 100);
    return () => clearInterval(interval);
  }, [active]);

  const bannerText = useDramaticText(
    'WAIT A SECOND...',
    stage === 'falling'
      ? 'GRAVITY DISABLED · EVERYTHING MUST GO'
      : 'WAIT A SECOND... WHAT DID YOU JUST BUY?',
    active,
    120,
    34
  );

  return (
    <>
      {/* Trigger Button below Month Wheel */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.92 }}
        onClick={onTrigger}
        disabled={active}
        aria-label="Trigger dramatic collapse mode"
        title="Do not press"
        className={`fixed left-3.5 bottom-24 min-[1101px]:bottom-auto min-[1101px]:left-4 min-[1101px]:top-[296px] z-30 w-11 h-11 rounded-full border flex items-center justify-center transition-all cursor-pointer ${
          active
            ? 'opacity-0 pointer-events-none'
            : 'bg-[#14141F]/90 border-[#FF5A5F]/40 text-[#FF5A5F] hover:bg-[#FF5A5F]/15 hover:border-[#FF5A5F] shadow-[0_8px_24px_rgba(0,0,0,0.6)]'
        }`}
      >
        <ShieldAlert className="w-5 h-5" />
      </motion.button>

      {/* Slow Dramatic Top Warning Pill */}
      <AnimatePresence>
        {active && (
          <motion.div
            initial={{ y: -24, opacity: 0, scale: 0.94 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -16, opacity: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            aria-hidden="true"
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 pointer-events-none rounded-full bg-[#190C10]/95 border border-[#FF5A5F] px-5 py-2 shadow-[0_20px_50px_rgba(255,90,95,0.4)] backdrop-blur-xl flex items-center gap-3 max-w-[92vw]"
          >
            <Siren className="w-4 h-4 text-[#FF5A5F] shrink-0 animate-pulse" />
            <span className="text-xs sm:text-sm font-semibold text-[#EDE8DF] truncate">
              {bannerText.text || '...'}
            </span>
            <span className="font-mono-num text-xs font-bold text-[#FF5A5F] shrink-0">
              {secondsLeft.toFixed(1)}s
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
