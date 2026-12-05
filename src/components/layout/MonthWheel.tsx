import { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import type { AppTheme, BudgetStatus } from '../../types/domain';

export interface MonthSelectMeta {
  /** Normalized flick velocity in [0 .. 1] */
  velocity: number;
}

interface MonthWheelProps {
  months: string[]; // chronological YYYY-MM list (e.g. 2025-01 .. 2027-12)
  monthsWithData: Set<string>;
  selectedMonth: string;
  onSelectMonth: (monthKey: string, meta?: MonthSelectMeta) => void;
  status: BudgetStatus;
  theme?: AppTheme;
  embedded?: boolean;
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

function triggerHaptic(ms: number) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore environments where vibration is blocked or unsupported
    }
  }
}

export function MonthWheel({
  months,
  monthsWithData,
  selectedMonth,
  onSelectMonth,
  status,
  theme = 'default',
  embedded = false,
}: MonthWheelProps) {
  const isSpidey = theme === 'spiderman';
  const accent = isSpidey && status === 'lime' ? '#EF4444' : STATUS_ACCENT[status];
  const focalInk = isSpidey ? '#FFFFFF' : '#0B0B10';
  const selectedIndex = Math.max(0, months.indexOf(selectedMonth));

  // Desktop rotary dial geometry anchored top-left under TopBar
  const arcCenter = { x: -14, y: -10 };
  const labelRadius = 118;
  const rimRadius = 158;
  const focalAngleDeg = 46;
  const stepAngleDeg = 27;

  // Mobile semicircular curved rotary wheel geometry (centered 380x168 stage)
  const mobileArcCenter = { x: 190, y: 252 };
  const mobileLabelRadius = 174;
  const mobileRimRadius = 214;
  const mobileFocalAngleDeg = -90;
  const mobileStepAngleDeg = 24.5;

  const dialRef = useRef<HTMLDivElement>(null);
  const mobileDialRef = useRef<HTMLDivElement>(null);
  const lastHapticIdxRef = useRef<number>(selectedIndex);

  // Shared pointer drag state for desktop & mobile curved dials
  const [draggingTarget, setDraggingTarget] = useState<'desktop' | 'mobile' | null>(null);
  const [dragDeltaDeg, setDragDeltaDeg] = useState(0);
  const dragMetaRef = useRef<{
    active: boolean;
    target: 'desktop' | 'mobile';
    pointerId: number;
    startAngle: number;
    lastAngle: number;
    accumulatedDeg: number;
    movedPx: number;
    startX: number;
    startY: number;
    lastMoveTs: number;
    peakVelocity: number;
  }>({
    active: false,
    target: 'desktop',
    pointerId: -1,
    startAngle: 0,
    lastAngle: 0,
    accumulatedDeg: 0,
    movedPx: 0,
    startX: 0,
    startY: 0,
    lastMoveTs: 0,
    peakVelocity: 0.45,
  });
  const suppressClickRef = useRef(false);

  const isDragging = draggingTarget === 'desktop';
  const isMobileDragging = draggingTarget === 'mobile';

  const stepMonth = (delta: number, haptic = false) => {
    const nextIdx = clamp(selectedIndex + delta, 0, months.length - 1);
    if (months[nextIdx] && months[nextIdx] !== selectedMonth) {
      if (haptic) triggerHaptic(16);
      onSelectMonth(months[nextIdx], { velocity: 0.45 });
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
    dragMetaRef.current = {
      active: true,
      target,
      pointerId: e.pointerId,
      startAngle: angle,
      lastAngle: angle,
      accumulatedDeg: 0,
      movedPx: 0,
      startX: e.clientX,
      startY: e.clientY,
      lastMoveTs: performance.now(),
      peakVelocity: 0.4,
    };
    lastHapticIdxRef.current = selectedIndex;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingTarget(target);
    setDragDeltaDeg(0);
  };

  const handleDialPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const meta = dragMetaRef.current;
    if (!meta.active || meta.pointerId !== e.pointerId) return;

    const now = performance.now();
    const dtMs = Math.max(8, now - meta.lastMoveTs);
    meta.lastMoveTs = now;

    const dist = Math.hypot(e.clientX - meta.startX, e.clientY - meta.startY);
    meta.movedPx = Math.max(meta.movedPx, dist);

    const angle = getPointerAngleDeg(meta.target, e.clientX, e.clientY);
    let step = angle - meta.lastAngle;
    if (step > 180) step -= 360;
    if (step < -180) step += 360;
    meta.lastAngle = angle;
    const gain = meta.target === 'mobile' ? 1.32 : 1;
    const deltaStep = step * gain;
    meta.accumulatedDeg += deltaStep;

    const instDegPerMs = Math.abs(deltaStep) / dtMs;
    const normalizedInst = clamp((instDegPerMs - 0.06) / 0.72, 0.25, 1);
    meta.peakVelocity = Math.max(meta.peakVelocity * 0.88, normalizedInst);

    const stepAngle = meta.target === 'mobile' ? mobileStepAngleDeg : stepAngleDeg;
    const liveRaw =
      meta.target === 'mobile'
        ? selectedIndex - meta.accumulatedDeg / stepAngle
        : selectedIndex + meta.accumulatedDeg / stepAngle;
    const liveIdx = clamp(Math.round(liveRaw), 0, months.length - 1);
    if (liveIdx !== lastHapticIdxRef.current) {
      lastHapticIdxRef.current = liveIdx;
      if (meta.target === 'mobile' || e.pointerType !== 'mouse') {
        triggerHaptic(11);
      }
    }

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

      const stepAngle = meta.target === 'mobile' ? mobileStepAngleDeg : stepAngleDeg;
      const rawNext =
        meta.target === 'mobile'
          ? selectedIndex - meta.accumulatedDeg / stepAngle
          : selectedIndex + meta.accumulatedDeg / stepAngle;
      const targetIdx = clamp(Math.round(rawNext), 0, months.length - 1);
      const targetMonth = months[targetIdx];
      if (targetMonth && targetMonth !== selectedMonth) {
        if (meta.target === 'mobile' || e.pointerType !== 'mouse') {
          triggerHaptic(18);
        }
        onSelectMonth(targetMonth, { velocity: clamp(meta.peakVelocity, 0.3, 1) });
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
      const visible = angleDeg >= -146 && angleDeg <= -34;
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
          className={`relative w-full h-full touch-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
        >
          {/* Curved Matte Dial SVG Bezel */}
          <svg
            viewBox="0 0 196 196"
            className="w-full h-full overflow-visible pointer-events-none"
            aria-hidden="true"
          >
            <circle
              cx={arcCenter.x}
              cy={arcCenter.y}
              r={rimRadius}
              fill="none"
              stroke={isDragging ? `${accent}88` : 'rgba(237, 232, 223, 0.16)'}
              strokeWidth={isDragging ? '1.5' : '1'}
            />
            <circle
              cx={arcCenter.x}
              cy={arcCenter.y}
              r={labelRadius - 30}
              fill="none"
              stroke="rgba(237, 232, 223, 0.08)"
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
                  onSelectMonth(item.monthKey, { velocity: 0.35 });
                }}
                aria-pressed={item.monthKey === selectedMonth}
                aria-label={`Show ${item.meta.full}`}
                initial={false}
                animate={{
                  left: item.x,
                  top: item.y,
                  x: '-50%',
                  y: '-50%',
                  scale: isFocal ? 1.06 : 0.9,
                  opacity: fadeOpacity,
                }}
                transition={
                  isDragging
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 360, damping: 28 }
                }
                style={{
                  pointerEvents: item.visible ? 'auto' : 'none',
                  borderColor: isFocal ? accent : 'rgba(237, 232, 223, 0.15)',
                  backgroundColor: isFocal ? accent : '#111420',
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
        </div>
      </aside>

      {/* Tablet & Mobile (< 1101px): Matte Semicircular Rotary Wheel (No Glass/Glow/Divider) */}
      <div
        aria-label="Rotary month wheel"
        className={
          embedded
            ? 'min-[1024px]:hidden w-full bg-transparent overflow-hidden pt-2'
            : 'min-[1101px]:hidden w-full bg-transparent overflow-hidden pt-2'
        }
      >
        <div className="w-full flex justify-center overflow-hidden">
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
              stepMonth(delta > 0 ? 1 : -1, true);
            }}
            title="Drag along the curved dial or tap a month"
            className={`relative w-[380px] h-[168px] shrink-0 select-none touch-none ${isMobileDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
          >
            {/* Top label & active month readout */}
            <div className="absolute inset-x-0 top-1.5 z-20 flex items-center justify-center gap-2 pointer-events-none">
              <span className="text-[9px] uppercase tracking-[0.22em] text-[#8E92A4] font-semibold">
                Dial Month
              </span>
              <span
                className="text-[9px] uppercase tracking-[0.14em] font-semibold"
                style={{ color: accent }}
              >
                {mobilePreviewMeta.full}
              </span>
            </div>

            {/* Matte Semicircular SVG Rim fading smoothly into background */}
            <svg
              viewBox="0 0 380 168"
              className="w-full h-full overflow-visible pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="mobileWheelRimFade" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop
                    offset="0%"
                    stopColor={isMobileDragging ? accent : '#EDE8DF'}
                    stopOpacity={isMobileDragging ? 0.55 : 0.22}
                  />
                  <stop
                    offset="70%"
                    stopColor={isMobileDragging ? accent : '#EDE8DF'}
                    stopOpacity={isMobileDragging ? 0.25 : 0.1}
                  />
                  <stop offset="100%" stopColor="#EDE8DF" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="mobileWheelInnerFade" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#EDE8DF" stopOpacity="0.11" />
                  <stop offset="100%" stopColor="#EDE8DF" stopOpacity="0" />
                </linearGradient>
              </defs>

              <circle
                cx={mobileArcCenter.x}
                cy={mobileArcCenter.y}
                r={mobileRimRadius}
                fill="none"
                stroke="url(#mobileWheelRimFade)"
                strokeWidth={isMobileDragging ? '1.5' : '1'}
              />
              <circle
                cx={mobileArcCenter.x}
                cy={mobileArcCenter.y}
                r={mobileLabelRadius - 36}
                fill="none"
                stroke="url(#mobileWheelInnerFade)"
                strokeDasharray="2 4"
                strokeWidth="1"
              />

              {/* Rotating Dial Ticks */}
              {mobileTickAngles.map((deg, idx) => {
                const rad = (deg * Math.PI) / 180;
                const r1 = mobileRimRadius - 7;
                const r2 = mobileRimRadius - 2;
                const distFactor = clamp(1 - Math.abs(deg - mobileFocalAngleDeg) / 62, 0.12, 1);
                return (
                  <line
                    key={idx}
                    x1={mobileArcCenter.x + r1 * Math.cos(rad)}
                    y1={mobileArcCenter.y + r1 * Math.sin(rad)}
                    x2={mobileArcCenter.x + r2 * Math.cos(rad)}
                    y2={mobileArcCenter.y + r2 * Math.sin(rad)}
                    stroke={`rgba(237, 232, 223, ${(0.28 * distFactor).toFixed(2)})`}
                    strokeWidth="1"
                  />
                );
              })}

              {/* Top-center crisp focal pointer needle */}
              <polygon
                points={`${mobileArcCenter.x - 4.5},28 ${mobileArcCenter.x + 4.5},28 ${mobileArcCenter.x},36`}
                fill={accent}
              />
            </svg>

            {/* Month Pills centered along the curved top arc */}
            {mobileArcItems.map((item) => {
              if (!item.visible && item.distFromFocal > 74) return null;
              const isFocal = item.monthKey === mobilePreviewMonth;
              const proximityOpacity = item.visible
                ? clamp(1 - (item.distFromFocal / 64) * 0.62, 0.35, 1)
                : 0;
              const scale = isFocal ? 1.04 : item.visible ? 0.88 : 0.72;

              return (
                <motion.button
                  key={item.monthKey}
                  type="button"
                  onClick={() => {
                    if (suppressClickRef.current) return;
                    if (item.monthKey !== selectedMonth) {
                      triggerHaptic(16);
                      onSelectMonth(item.monthKey, { velocity: 0.35 });
                    }
                  }}
                  aria-pressed={item.monthKey === selectedMonth}
                  aria-label={`Show ${item.meta.full}`}
                  tabIndex={item.visible ? 0 : -1}
                  initial={false}
                  animate={{
                    left: item.x,
                    top: item.y,
                    x: '-50%',
                    y: '-50%',
                    opacity: proximityOpacity,
                    scale,
                  }}
                  transition={
                    isMobileDragging
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 360, damping: 28 }
                  }
                  style={{
                    pointerEvents: item.visible ? 'auto' : 'none',
                    borderColor: isFocal ? accent : 'rgba(237, 232, 223, 0.15)',
                    backgroundColor: isFocal ? accent : '#111420',
                    color: isFocal ? focalInk : '#EDE8DF',
                  }}
                  className="absolute min-h-[30px] px-2.5 rounded-full border font-mono-num text-[10.5px] font-semibold tracking-wider flex items-center gap-1 cursor-pointer whitespace-nowrap"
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
          </div>
        </div>
      </div>
    </>
  );
}
