import { useEffect, useRef, useState } from 'react';
import { useMediaQuery } from './useMediaQuery';

export type WaveStageKey =
  | 'greeting'
  | 'toggles'
  | 'budgetRing'
  | 'paceCard'
  | 'topLeakCard'
  | 'duelCard'
  | 'weekCard';

const STAGE_DELAY_FRACTION: Record<WaveStageKey, number> = {
  greeting: 0,
  toggles: 0.16,
  budgetRing: 0.34,
  paceCard: 0.54,
  topLeakCard: 0.69,
  duelCard: 0.85,
  weekCard: 1,
};

const ALL_STAGES = Object.keys(STAGE_DELAY_FRACTION) as WaveStageKey[];

function createMonthMap(month: string): Record<WaveStageKey, string> {
  return {
    greeting: month,
    toggles: month,
    budgetRing: month,
    paceCard: month,
    topLeakCard: month,
    duelCard: month,
    weekCard: month,
  };
}

function createPulseMap(initial = 0): Record<WaveStageKey, number> {
  return {
    greeting: initial,
    toggles: initial,
    budgetRing: initial,
    paceCard: initial,
    topLeakCard: initial,
    duelCard: initial,
    weekCard: initial,
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export interface MonthWaveState {
  stageMonths: Record<WaveStageKey, string>;
  stagePulses: Record<WaveStageKey, number>;
  /** +1 for later month (leans right), -1 for earlier month (leans left) */
  leanDir: 1 | -1;
  /** Normalized tactile wave strength [0.25 .. 1] based on dial velocity */
  strength: number;
  reducedMotion: boolean;
}

interface UseMonthWaveOptions {
  targetMonth: string;
  /** Normalized flick velocity [0 .. 1] from MonthWheel */
  velocity: number;
  /** Only schedule wave stagger & ripples when mobile wave mode is active */
  enabled: boolean;
}

/**
 * Coordinates the invisible downward wave across dashboard stages on mobile.
 * Each element keeps showing its previous month until the wave crosses it,
 * cancels stale pending timers if the user dials rapidly, and respects
 * `prefers-reduced-motion`.
 */
export function useMonthWave({
  targetMonth,
  velocity,
  enabled,
}: UseMonthWaveOptions): MonthWaveState {
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [stageMonths, setStageMonths] = useState<Record<WaveStageKey, string>>(() =>
    createMonthMap(targetMonth)
  );
  const [stagePulses, setStagePulses] = useState<Record<WaveStageKey, number>>(() =>
    createPulseMap(0)
  );
  const [leanDir, setLeanDir] = useState<1 | -1>(1);
  const [strength, setStrength] = useState(0.5);

  const prevTargetRef = useRef(targetMonth);
  const lastTriggerAtRef = useRef(0);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const clearTimers = () => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };

    const prevTarget = prevTargetRef.current;
    if (targetMonth === prevTarget) {
      return;
    }
    prevTargetRef.current = targetMonth;
    clearTimers();

    // Desktop or disabled mode: commit immediately with zero mobile ripple
    if (!enabled) {
      setStageMonths(createMonthMap(targetMonth));
      return;
    }

    const dir: 1 | -1 = targetMonth.localeCompare(prevTarget) >= 0 ? 1 : -1;
    setLeanDir(dir);

    if (reducedMotion) {
      setStrength(0);
      setStageMonths(createMonthMap(targetMonth));
      setStagePulses((prev) => ({
        greeting: prev.greeting + 1,
        toggles: prev.toggles + 1,
        budgetRing: prev.budgetRing + 1,
        paceCard: prev.paceCard + 1,
        topLeakCard: prev.topLeakCard + 1,
        duelCard: prev.duelCard + 1,
        weekCard: prev.weekCard + 1,
      }));
      return;
    }

    const now = performance.now();
    const msSinceLast = now - lastTriggerAtRef.current;
    lastTriggerAtRef.current = now;

    // Rapid scrubbing skips intermediate animations and compresses travel span
    const rapidFlick = msSinceLast > 0 && msSinceLast < 140;
    const effectiveVel = clamp(
      rapidFlick ? Math.max(velocity, 0.88) : velocity,
      0.25,
      1
    );
    setStrength(effectiveVel);

    // Wavefront span: ~340ms for calm tap (total ~450ms w/ settle), ~230ms for fast flick
    const waveSpanMs = Math.round(375 - effectiveVel * 145);

    const triggerStage = (stage: WaveStageKey) => {
      setStageMonths((prev) =>
        prev[stage] === targetMonth ? prev : { ...prev, [stage]: targetMonth }
      );
      setStagePulses((prev) => ({ ...prev, [stage]: prev[stage] + 1 }));
    };

    // Greeting sits right under the focal pill and reacts immediately
    triggerStage('greeting');

    const pendingTimers: ReturnType<typeof setTimeout>[] = [];
    for (const stage of ALL_STAGES) {
      if (stage === 'greeting') continue;
      // Add slight directional lean across columns / stages
      const dirBias = dir > 0 ? 4 : -4;
      const rawDelay = STAGE_DELAY_FRACTION[stage] * waveSpanMs;
      const delayMs = Math.max(16, Math.round(rawDelay + (stage === 'topLeakCard' ? dirBias : 0)));
      const id = setTimeout(() => triggerStage(stage), delayMs);
      pendingTimers.push(id);
    }

    timersRef.current = pendingTimers;

    return () => {
      clearTimers();
    };
  }, [targetMonth, velocity, enabled, reducedMotion]);

  return {
    stageMonths,
    stagePulses,
    leanDir,
    strength,
    reducedMotion,
  };
}
