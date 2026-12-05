import { useEffect, useMemo, useRef, useState } from 'react';
import { Hand } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { AppTheme, BudgetStatus } from '../../types/domain';

interface MonthWheelProps {
  months: string[]; // chronological YYYY-MM list (e.g. 2025-01 .. 2027-12)
  monthsWithData: Set<string>;
  selectedMonth: string;
  onSelectMonth: (monthKey: string) => void;
  status: BudgetStatus;
  theme?: AppTheme;
  embedded?: boolean;
  showSwipeHint?: boolean;
}

const STATUS_ACCENT: Record<BudgetStatus, string> = {
  lime: '#C6FF3D',
  amber: '#FFB020',
  coral: '#FF5A5F',
};

function formatShortMonth(monthKey: string): { short: string; year: string; full: string } {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1, 1);
  return {
    short: d.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase(),
    year: String(y).slice(-2),
    full: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function MonthWheel({
  months,
  monthsWithData,
  selectedMonth,
  onSelectMonth,
  status,
  theme = 'default',
  embedded = false,
  showSwipeHint = false,
}: MonthWheelProps) {
  const isSpidey = theme === 'spiderman';
  const accent = isSpidey && status === 'lime' ? '#EF4444' : STATUS_ACCENT[status];
  const focalInk = isSpidey ? '#FFFFFF' : '#0B0B10';
  const selectedIndex = Math.max(0, months.indexOf(selectedMonth));
  const bezelGradId = embedded ? 'previewMobileWheelBezelGrad' : 'appMobileWheelBezelGrad';

  // Desktop rotary dial geometry anchored top-left under TopBar
  const arcCenter = { x: -14, y: -10 };
  const labelRadius = 118;
  const rimRadius = 158;
  const focalAngleDeg = 46;
  const stepAngleDeg = 27;

  // Mobile semicircular curved rotary wheel geometry (centered 340x132 stage)
  const mobileArcCenter = { x: 170, y: 200 };
  const mobileLabelRadius = 138;
  const mobileRimRadius = 170;
  const mobileFocalAngleDeg = -90;
  const mobileStepAngleDeg = 28;

  const dialRef = useRef<HTMLDivElement>(null);
  const mobileDialRef = useRef<HTMLDivElement>(null);

  // Shared pointer drag state for desktop & mobile curved dials
  const [draggingTarget, setDraggingTarget] = useState<'desktop' | 'mobile' | null>(null);
  const [dragDeltaDeg, setDragDeltaDeg] = useState(0);
  const dragMetaRef = useRef<{
    active: boolean;
    target: 'desktop' | 'mobile';
    pointerId: number;
    startAngle: number;
    lastAngle: number;
    lastMoveAt: number;
    velocityDegPerMs: number;
    accumulatedDeg: number;
    movedPx: number;
    startX: number;
    startY: number;
  }>({
    active: false,
    target: 'desktop',
    pointerId: -1,
    startAngle: 0,
    lastAngle: 0,
    lastMoveAt: 0,
    velocityDegPerMs: 0,
    accumulatedDeg: 0,
    movedPx: 0,
    startX: 0,
    startY: 0,
  });
  const suppressClickRef = useRef(false);
  const lastHapticIdxRef = useRef<number>(selectedIndex);

  const isDragging = draggingTarget === 'desktop';
  const isMobileDragging = draggingTarget === 'mobile';

  const stepMonth = (delta: number) => {
    const nextIdx = clamp(selectedIndex + delta, 0, months.length - 1);
    if (months[nextIdx] && months[nextIdx] !== selectedMonth) {
      onSelectMonth(months[nextIdx]);
    }
  };

  // Continuous virtual index while dragging (desktop vs mobile dial)
  const activeStepAngle = draggingTarget === 'mobile' ? mobileStepAngleDeg : stepAngleDeg;
  const desktopDeltaDeg = isDragging ? dragDeltaDeg : 0;
  const mobileDeltaDeg = isMobileDragging ? dragDeltaDeg : 0;

  const minDesktopDelta = -selectedIndex * stepAngleDeg;
  const maxDesktopDelta = (months.length - 1 - selectedIndex) * stepAngleDeg;
  const clampedDragDelta = clamp(desktopDeltaDeg, minDesktopDelta - 10, maxDesktopDelta + 10);
  const virtualIndex = selectedIndex + clampedDragDelta / stepAngleDeg;
  const previewIndex = clamp(Math.round(virtualIndex), 0, months.length - 1);
  const previewMonth = months[previewIndex] ?? selectedMonth;

  const minMobileDelta = -(months.length - 1 - selectedIndex) * mobileStepAngleDeg;
  const maxMobileDelta = selectedIndex * mobileStepAngleDeg;
  const clampedMobileDragDelta = clamp(mobileDeltaDeg, minMobileDelta - 12, maxMobileDelta + 12);
  const mobileVirtualIndex = selectedIndex - clampedMobileDragDelta / mobileStepAngleDeg;
  const mobilePreviewIndex = clamp(Math.round(mobileVirtualIndex), 0, months.length - 1);
  const mobilePreviewMonth = months[mobilePreviewIndex] ?? selectedMonth;

  // Tactile micro-haptic tick whenever a drag crosses into another month slot
  const activeDragIdx = isMobileDragging ? mobilePreviewIndex : previewIndex;
  useEffect(() => {
    if (!draggingTarget) {
      lastHapticIdxRef.current = selectedIndex;
      return;
    }
    if (activeDragIdx !== lastHapticIdxRef.current) {
      lastHapticIdxRef.current = activeDragIdx;
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(6);
        } catch {
          // ignore browsers blocking vibration
        }
      }
    }
  }, [draggingTarget, activeDragIdx, selectedIndex]);

  const getPointerAngleDeg = (
    target: 'desktop' | 'mobile',
    clientX: number,
    clientY: number
  ): number => {
    const el = target === 'mobile' ? mobileDialRef.current : dialRef.current;
    const center = target === 'mobile' ? mobileArcCenter : arcCenter;
    const fallback = target === 'mobile' ? mobileFocalAngleDeg : focalAngleDeg;
    const rect = el?.getBoundingClientRect();
    if (!rect) return fallback;
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    return (Math.atan2(localY - center.y, localX - center.x) * 180) / Math.PI;
  };

  const handleDialPointerDown = (
    target: 'desktop' | 'mobile',
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if ((e.target as HTMLElement).closest('[data-dial-stepper="true"]')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const angle = getPointerAngleDeg(target, e.clientX, e.clientY);
    const now = performance.now();
    dragMetaRef.current = {
      active: true,
      target,
      pointerId: e.pointerId,
      startAngle: angle,
      lastAngle: angle,
      lastMoveAt: now,
      velocityDegPerMs: 0,
      accumulatedDeg: 0,
      movedPx: 0,
      startX: e.clientX,
      startY: e.clientY,
    };
    lastHapticIdxRef.current = selectedIndex;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingTarget(target);
    setDragDeltaDeg(0);
  };

  const handleDialPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const meta = dragMetaRef.current;
    if (!meta.active || meta.pointerId !== e.pointerId) return;

    const dist = Math.hypot(e.clientX - meta.startX, e.clientY - meta.startY);
    meta.movedPx = Math.max(meta.movedPx, dist);

    const angle = getPointerAngleDeg(meta.target, e.clientX, e.clientY);
    const now = performance.now();
    const dt = Math.max(1, now - meta.lastMoveAt);
    let step = angle - meta.lastAngle;
    if (step > 180) step -= 360;
    if (step < -180) step += 360;
    meta.lastAngle = angle;
    meta.lastMoveAt = now;
    meta.accumulatedDeg += step;

    const instVel = step / dt;
    meta.velocityDegPerMs = meta.velocityDegPerMs * 0.55 + instVel * 0.45;

    setDragDeltaDeg(meta.accumulatedDeg);
  };

  const finishDialDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const meta = dragMetaRef.current;
    if (!meta.active || meta.pointerId !== e.pointerId) return;

    meta.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const wasDrag = meta.movedPx >= 6;
    if (wasDrag) {
      suppressClickRef.current = true;
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);

      const staleFlick = performance.now() - meta.lastMoveAt > 90;
      const flickBoostDeg = staleFlick
        ? 0
        : clamp(meta.velocityDegPerMs * 135, -72, 72);
      const totalDeg = meta.accumulatedDeg + flickBoostDeg;
      const stepAngle = meta.target === 'mobile' ? mobileStepAngleDeg : stepAngleDeg;
      const rawNext =
        meta.target === 'mobile'
          ? selectedIndex - totalDeg / stepAngle
          : selectedIndex + totalDeg / stepAngle;
      const targetIdx = clamp(Math.round(rawNext), 0, months.length - 1);
      const targetMonth = months[targetIdx];
      if (targetMonth && targetMonth !== selectedMonth) {
        onSelectMonth(targetMonth);
      }
    }

    setDraggingTarget(null);
    setDragDeltaDeg(0);
    void activeStepAngle;
  };

  const arcItems = useMemo(() => {
    return months.map((mk, idx) => {
      const offset = idx - virtualIndex;
      const angleDeg = focalAngleDeg - offset * stepAngleDeg;
      const rad = (angleDeg * Math.PI) / 180;
      const x = arcCenter.x + labelRadius * Math.cos(rad);
      const y = arcCenter.y + labelRadius * Math.sin(rad);
      const visible = angleDeg >= 2 && angleDeg <= 88;
      const distFromFocal = Math.abs(angleDeg - focalAngleDeg);
      return {
        monthKey: mk,
        idx,
        angleDeg,
        x,
        y,
        visible,
        distFromFocal,
        hasData: monthsWithData.has(mk),
        meta: formatShortMonth(mk),
      };
    });
  }, [months, virtualIndex, monthsWithData]);

  const mobileArcItems = useMemo(() => {
    return months.map((mk, idx) => {
      const offset = idx - mobileVirtualIndex;
      const angleDeg = mobileFocalAngleDeg + offset * mobileStepAngleDeg;
      const rad = (angleDeg * Math.PI) / 180;
      const x = mobileArcCenter.x + mobileLabelRadius * Math.cos(rad);
      const y = mobileArcCenter.y + mobileLabelRadius * Math.sin(rad);
      const visible = angleDeg >= -152 && angleDeg <= -28;
      const distFromFocal = Math.abs(angleDeg - mobileFocalAngleDeg);
      return {
        monthKey: mk,
        idx,
        angleDeg,
        x,
        y,
        visible,
        distFromFocal,
        hasData: monthsWithData.has(mk),
        meta: formatShortMonth(mk),
      };
    });
  }, [months, mobileVirtualIndex, monthsWithData]);

  // Continuous rotating outer dial ticks (desktop + mobile)
  const dialTickAngles = useMemo(() => {
    const ticks: number[] = [];
    const phase = ((clampedDragDelta % 9) + 9) % 9;
    for (let deg = 6 + phase; deg <= 86; deg += 9) {
      ticks.push(deg);
    }
    return ticks;
  }, [clampedDragDelta]);

  const mobileTickAngles = useMemo(() => {
    const ticks: number[] = [];
    const phase = ((clampedMobileDragDelta % 8) + 8) % 8;
    for (let deg = -148 + phase; deg <= -32; deg += 8) {
      ticks.push(deg);
    }
    return ticks;
  }, [clampedMobileDragDelta]);

  const previewMeta = formatShortMonth(previewMonth);
  const mobilePreviewMeta = formatShortMonth(mobilePreviewMonth);

  return (
    <>
      {/* Desktop (>= 1101px): Top-left Rotary Phone-Style Dial Wheel */}
      <aside
        aria-label="Rotary month wheel"
        onWheel={(e) => {
          if (Math.abs(e.deltaY) < 4) return;
          e.preventDefault();
          stepMonth(e.deltaY > 0 ? -1 : 1);
        }}
        className={
          embedded
            ? 'hidden min-[1024px]:block relative w-[196px] h-[196px] z-30 select-none'
            : 'hidden min-[1101px]:block fixed left-0 top-[72px] z-30 w-[196px] h-[196px] select-none'
        }
      >
        <div
          ref={dialRef}
          onPointerDown={(e) => handleDialPointerDown('desktop', e)}
          onPointerMove={handleDialPointerMove}
          onPointerUp={finishDialDrag}
          onPointerCancel={finishDialDrag}
          title="Drag along the arc like a rotary dial, scroll, or click a month"
          className={`relative w-full h-full touch-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {/* Curved Dial SVG Bezel */}
          <svg
            viewBox="0 0 196 196"
            className="w-full h-full overflow-visible pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="wheelBezelGrad" cx="0%" cy="0%" r="100%">
                <stop offset="0%" stopColor="#14141F" stopOpacity="0.98" />
                <stop offset="76%" stopColor="#101018" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#0B0B10" stopOpacity="0" />
              </radialGradient>
            </defs>

            <circle cx={arcCenter.x} cy={arcCenter.y} r={rimRadius} fill="url(#wheelBezelGrad)" />
            <circle
              cx={arcCenter.x}
              cy={arcCenter.y}
              r={rimRadius}
              fill="none"
              stroke={isDragging ? `${accent}66` : 'rgba(237, 232, 223, 0.14)'}
              strokeWidth={isDragging ? '1.5' : '1'}
            />
            <circle
              cx={arcCenter.x}
              cy={arcCenter.y}
              r={labelRadius - 30}
              fill="none"
              stroke="rgba(237, 232, 223, 0.07)"
              strokeDasharray="2 4"
              strokeWidth="1"
            />

            {/* Rotating Dial Ticks */}
            {dialTickAngles.map((deg, idx) => {
              const rad = (deg * Math.PI) / 180;
              const r1 = rimRadius - 7;
              const r2 = rimRadius - 2;
              return (
                <line
                  key={idx}
                  x1={arcCenter.x + r1 * Math.cos(rad)}
                  y1={arcCenter.y + r1 * Math.sin(rad)}
                  x2={arcCenter.x + r2 * Math.cos(rad)}
                  y2={arcCenter.y + r2 * Math.sin(rad)}
                  stroke="rgba(237, 232, 223, 0.22)"
                  strokeWidth="1"
                  strokeLinecap="round"
                />
              );
            })}

            {/* Fixed Focal Pointer Needle at 46 deg */}
            {(() => {
              const rad = (focalAngleDeg * Math.PI) / 180;
              const r1 = rimRadius - 15;
              const r2 = rimRadius + 3;
              return (
                <line
                  x1={arcCenter.x + r1 * Math.cos(rad)}
                  y1={arcCenter.y + r1 * Math.sin(rad)}
                  x2={arcCenter.x + r2 * Math.cos(rad)}
                  y2={arcCenter.y + r2 * Math.sin(rad)}
                  stroke={accent}
                  strokeWidth="2.75"
                  strokeLinecap="round"
                />
              );
            })()}
          </svg>

          {/* Corner Dial Readout */}
          <div className="absolute left-3.5 top-3">
            <span className="text-[10px] font-mono-num uppercase tracking-[0.14em] text-[#8E92A4]">
              {isDragging ? `${previewMeta.short} '${previewMeta.year}` : 'Dial Month'}
            </span>
          </div>

          {/* Rotating Month Nodes along the Arc */}
          {arcItems.map((item) => {
            if (!item.visible && item.distFromFocal > 52) return null;
            const isFocal = item.monthKey === previewMonth;
            const fadeOpacity = item.visible
              ? isFocal
                ? 1
                : Math.max(0.45, 1 - item.distFromFocal / 55)
              : 0;

            return (
              <motion.button
                key={item.monthKey}
                type="button"
                onClick={() => {
                  if (suppressClickRef.current) return;
                  onSelectMonth(item.monthKey);
                }}
                aria-pressed={item.monthKey === selectedMonth}
                aria-label={`Show ${item.meta.full}`}
                initial={false}
                animate={{
                  left: item.x,
                  top: item.y,
                  scale: isFocal ? 1.08 : 0.9,
                  opacity: fadeOpacity,
                }}
                transition={
                  isDragging
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 360, damping: 28 }
                }
                style={{
                  transform: 'translate(-50%, -50%)',
                  pointerEvents: item.visible ? 'auto' : 'none',
                  boxShadow: isFocal ? `0 0 24px ${accent}52` : undefined,
                  borderColor: isFocal ? accent : 'rgba(237, 232, 223, 0.14)',
                  backgroundColor: isFocal ? accent : 'rgba(18, 18, 26, 0.94)',
                  color: isFocal ? focalInk : '#EDE8DF',
                }}
                className="absolute min-h-[34px] px-2.5 rounded-full border font-mono-num text-[11px] font-semibold tracking-wider flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                {item.hasData && !isFocal && (
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: accent }}
                  />
                )}
                <span>{item.meta.short}</span>
                <span className="text-[9px] opacity-75">&apos;{item.meta.year}</span>
              </motion.button>
            );
          })}
          {/* Animated swipe hand hint along desktop rotary arc until user dials */}
          <AnimatePresence>
            {showSwipeHint && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.2 } }}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-40"
              >
                <svg viewBox="0 0 196 196" className="w-full h-full overflow-visible">
                  <path
                    d="M 92 48 A 118 118 0 0 1 40 97"
                    fill="none"
                    stroke={accent}
                    strokeOpacity="0.45"
                    strokeWidth="1.8"
                    strokeDasharray="4 4"
                    strokeLinecap="round"
                  />
                </svg>
                <motion.div
                  animate={{
                    x: [92, 74, 42, 74, 92],
                    y: [46, 74, 97, 74, 46],
                    rotate: [-14, -6, 6, -6, -14],
                  }}
                  transition={{
                    duration: 2.8,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                  className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2"
                >
                  <span className="relative flex items-center justify-center w-8 h-8">
                    <span
                      className="absolute inset-0 rounded-full animate-ping"
                      style={{ backgroundColor: `${accent}4D` }}
                    />
                    <span
                      className="relative w-7 h-7 rounded-full bg-[#121420]/95 shadow-[0_0_16px_rgba(239,68,68,0.55)] flex items-center justify-center text-[#EDE8DF]"
                      style={{ border: `1px solid ${accent}B3` }}
                    >
                      <Hand className="w-3.5 h-3.5" />
                    </span>
                  </span>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </aside>

      {/* Tablet & Mobile (< 1101px): Glass-Card Curved Semicircular Rotary Wheel */}
      <div
        aria-label="Rotary month wheel"
        className={
          embedded
            ? 'min-[1024px]:hidden px-3 pt-3 sm:px-6 sm:pt-4'
            : 'min-[1101px]:hidden px-3.5 min-[700px]:px-6 pt-3'
        }
      >
        <div className="max-w-[440px] mx-auto glass-card rounded-2xl sm:rounded-3xl relative overflow-hidden">
          {/* Subtle internal ambient accent glow matching other dashboard cards */}
          <div
            aria-hidden="true"
            className="absolute left-1/2 -translate-x-1/2 -top-20 w-56 h-32 rounded-full blur-3xl opacity-22 pointer-events-none transition-colors duration-700"
            style={{ backgroundColor: accent }}
          />

          <div
            className="w-full flex justify-center overflow-hidden"
            style={{
              maskImage:
                'linear-gradient(to right, transparent 0%, black 11%, black 89%, transparent 100%)',
              WebkitMaskImage:
                'linear-gradient(to right, transparent 0%, black 11%, black 89%, transparent 100%)',
            }}
          >
            <div
              ref={mobileDialRef}
              onPointerDown={(e) => handleDialPointerDown('mobile', e)}
              onPointerMove={handleDialPointerMove}
              onPointerUp={finishDialDrag}
              onPointerCancel={finishDialDrag}
              onWheel={(e) => {
                if (Math.abs(e.deltaY) < 4 && Math.abs(e.deltaX) < 4) return;
                e.preventDefault();
                const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
                stepMonth(delta > 0 ? 1 : -1);
              }}
              title="Flick or drag along the curved dial"
              className={`relative w-[340px] h-[132px] shrink-0 select-none touch-none ${
                isMobileDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              {/* Top Instrument Eyebrow */}
              <div className="absolute inset-x-0 top-2 z-20 flex items-center justify-center pointer-events-none">
                <span className="text-[9px] uppercase tracking-[0.22em] text-[#8E92A4] font-semibold">
                  Dial Month
                </span>
              </div>

              {/* Curved Semicircular SVG Bezel */}
              <svg
                viewBox="0 0 340 132"
                className="w-full h-full overflow-visible pointer-events-none"
                aria-hidden="true"
              >
                <defs>
                  <radialGradient id={bezelGradId} cx="50%" cy="152%" r="96%">
                    <stop offset="48%" stopColor="#14141F" stopOpacity="0.96" />
                    <stop offset="86%" stopColor="#101018" stopOpacity="0.88" />
                    <stop offset="100%" stopColor="#0B0B10" stopOpacity="0" />
                  </radialGradient>
                </defs>

                <circle
                  cx={mobileArcCenter.x}
                  cy={mobileArcCenter.y}
                  r={mobileRimRadius}
                  fill={`url(#${bezelGradId})`}
                />
                <circle
                  cx={mobileArcCenter.x}
                  cy={mobileArcCenter.y}
                  r={mobileRimRadius}
                  fill="none"
                  stroke={isMobileDragging ? `${accent}75` : 'rgba(237, 232, 223, 0.16)'}
                  strokeWidth={isMobileDragging ? '1.5' : '1'}
                />
                <circle
                  cx={mobileArcCenter.x}
                  cy={mobileArcCenter.y}
                  r={mobileLabelRadius - 34}
                  fill="none"
                  stroke="rgba(237, 232, 223, 0.09)"
                  strokeDasharray="2 4"
                  strokeWidth="1"
                />

                {/* Rotating Dial Ticks */}
                {mobileTickAngles.map((deg, idx) => {
                  const rad = (deg * Math.PI) / 180;
                  const r1 = mobileRimRadius - 7;
                  const r2 = mobileRimRadius - 2;
                  return (
                    <line
                      key={idx}
                      x1={mobileArcCenter.x + r1 * Math.cos(rad)}
                      y1={mobileArcCenter.y + r1 * Math.sin(rad)}
                      x2={mobileArcCenter.x + r2 * Math.cos(rad)}
                      y2={mobileArcCenter.y + r2 * Math.sin(rad)}
                      stroke="rgba(237, 232, 223, 0.24)"
                      strokeWidth="1"
                    />
                  );
                })}

                {/* Top-center glowing focal needle + radial detent bracket */}
                <line
                  x1={mobileArcCenter.x}
                  y1={23}
                  x2={mobileArcCenter.x}
                  y2={37}
                  stroke={accent}
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <polygon
                  points={`${mobileArcCenter.x - 4},34 ${mobileArcCenter.x + 4},34 ${mobileArcCenter.x},40`}
                  fill={accent}
                />
              </svg>

              {/* Month Pills arranged along the curved top arc */}
              {mobileArcItems.map((item) => {
                if (!item.visible && item.distFromFocal > 56) return null;
                const isFocal = item.monthKey === mobilePreviewMonth;
                const proximityOpacity = item.visible
                  ? isFocal
                    ? 1
                    : clamp(1 - (item.distFromFocal / 62) * 0.65, 0.28, 0.9)
                  : 0;
                const scale = isFocal ? 1.07 : item.visible ? 0.88 : 0.72;

                return (
                  <motion.button
                    key={item.monthKey}
                    type="button"
                    onClick={() => {
                      if (suppressClickRef.current) return;
                      if (item.monthKey !== selectedMonth) {
                        onSelectMonth(item.monthKey);
                      }
                    }}
                    aria-pressed={item.monthKey === selectedMonth}
                    aria-label={`Show ${item.meta.full}`}
                    tabIndex={item.visible ? 0 : -1}
                    initial={false}
                    animate={{
                      left: item.x,
                      top: item.y,
                      opacity: proximityOpacity,
                      scale,
                    }}
                    transition={
                      isMobileDragging
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 330, damping: 28 }
                    }
                    style={{
                      transform: 'translate(-50%, -50%)',
                      pointerEvents: item.visible ? 'auto' : 'none',
                      boxShadow: isFocal ? `0 0 22px ${accent}52` : undefined,
                      borderColor: isFocal ? accent : 'rgba(237, 232, 223, 0.14)',
                      backgroundColor: isFocal ? accent : 'rgba(18, 18, 26, 0.94)',
                      color: isFocal ? focalInk : '#EDE8DF',
                    }}
                    className="absolute min-h-[31px] px-2.5 rounded-full border font-mono-num text-[11px] font-semibold tracking-wider flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    {item.hasData && !isFocal && (
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: accent }}
                      />
                    )}
                    <span>{item.meta.short}</span>
                    <span className="text-[9px] opacity-75">&apos;{item.meta.year}</span>
                  </motion.button>
                );
              })}

              {/* Inner Sub-Dial Cockpit Readout */}
              <div className="absolute inset-x-0 bottom-2 z-20 flex items-center justify-center gap-2 pointer-events-none">
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-[#EDE8DF]/10 bg-[#0B0B10]/70 font-serif-display text-sm tracking-tight text-[#EDE8DF]"
                >
                  {monthsWithData.has(mobilePreviewMonth) && (
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: accent }}
                    />
                  )}
                  <span>{mobilePreviewMeta.full}</span>
                </span>
              </div>

              {/* Animated hand-drag gesture gliding along the mobile semicircular arc */}
              <AnimatePresence>
                {showSwipeHint && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.2 } }}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-40"
                  >
                    <svg viewBox="0 0 340 132" className="w-full h-full overflow-visible">
                      <path
                        d="M 105 78 A 138 138 0 0 1 235 78"
                        fill="none"
                        stroke={accent}
                        strokeOpacity="0.48"
                        strokeWidth="1.8"
                        strokeDasharray="4 4"
                        strokeLinecap="round"
                      />
                    </svg>
                    <motion.div
                      animate={{
                        x: [232, 170, 108, 170, 232],
                        y: [79, 62, 79, 62, 79],
                        rotate: [10, 0, -10, 0, 10],
                      }}
                      transition={{
                        duration: 2.8,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2"
                    >
                      <span className="relative flex items-center justify-center w-8 h-8">
                        <span
                          className="absolute inset-0 rounded-full animate-ping"
                          style={{ backgroundColor: `${accent}4D` }}
                        />
                        <span
                          className="relative w-7 h-7 rounded-full bg-[#121420]/95 shadow-[0_0_16px_rgba(239,68,68,0.55)] flex items-center justify-center text-[#EDE8DF]"
                          style={{ border: `1px solid ${accent}B3` }}
                        >
                          <Hand className="w-3.5 h-3.5" />
                        </span>
                      </span>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
