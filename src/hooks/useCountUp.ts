import { useEffect, useRef, useState } from 'react';

interface CountUpJob {
  startValue: number;
  delta: number;
  startTime: number;
  durationMs: number;
  onUpdate: (value: number) => void;
  onComplete: () => void;
}

const activeJobs = new Set<CountUpJob>();
let sharedRafId = 0;
let lastBatchTs = 0;
const MIN_FRAME_INTERVAL_MS = 28; // ~35fps batched updates to keep mobile main thread fluid

function stepSharedClock(now: number) {
  sharedRafId = 0;
  if (activeJobs.size === 0) return;

  const shouldFlush = now - lastBatchTs >= MIN_FRAME_INTERVAL_MS;
  if (shouldFlush) {
    lastBatchTs = now;
  }

  for (const job of Array.from(activeJobs)) {
    const elapsed = now - job.startTime;
    const t = Math.min(1, elapsed / job.durationMs);
    if (t >= 1) {
      job.onComplete();
      activeJobs.delete(job);
    } else if (shouldFlush) {
      const eased = 1 - Math.pow(1 - t, 3);
      job.onUpdate(Math.round(job.startValue + job.delta * eased));
    }
  }

  if (activeJobs.size > 0) {
    sharedRafId = requestAnimationFrame(stepSharedClock);
  }
}

function scheduleJob(job: CountUpJob) {
  activeJobs.add(job);
  if (!sharedRafId) {
    lastBatchTs = 0;
    sharedRafId = requestAnimationFrame(stepSharedClock);
  }
}

export function useCountUp(target: number, durationMs = 450): number {
  const [display, setDisplay] = useState(target);
  const previousRef = useRef(target);
  const latestDisplayRef = useRef(target);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || durationMs <= 0) {
      previousRef.current = target;
      latestDisplayRef.current = target;
      setDisplay(target);
      return;
    }

    const startValue = latestDisplayRef.current;
    const delta = target - startValue;
    if (delta === 0) {
      previousRef.current = target;
      setDisplay(target);
      return;
    }

    const job: CountUpJob = {
      startValue,
      delta,
      startTime: performance.now(),
      durationMs,
      onUpdate: (val) => {
        latestDisplayRef.current = val;
        setDisplay(val);
      },
      onComplete: () => {
        previousRef.current = target;
        latestDisplayRef.current = target;
        setDisplay(target);
      },
    };

    scheduleJob(job);

    return () => {
      activeJobs.delete(job);
      previousRef.current = latestDisplayRef.current;
    };
  }, [target, durationMs]);

  return display;
}
