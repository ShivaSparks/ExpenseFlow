import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import type { AppTheme, BudgetStatus } from '../../types/domain';

interface MonthWheelProps {
  months: string[]; // chronological YYYY-MM list (e.g. 2025-01 .. 2027-12)
  monthsWithData: Set<string>;
  selectedMonth: string;
  onSelectMonth: (monthKey: string) => void;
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

  // Rotary dial geometry anchored top-left under TopBar
  const arcCenter = { x: -14, y: -10 };
  const labelRadius = 118;
  const rimRadius = 158;
  const focalAngleDeg = 46;
  const stepAngleDeg = 27;

  const dialRef = useRef<HTMLDivElement>(null);
  const mobilePillRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  // Pointer drag state for desktop rotary dial
  const [isDragging, setIsDragging] = useState(false);
  const [dragDeltaDeg, setDragDeltaDeg] = useState(0);
  const dragMetaRef = useRef<{
    active: boolean;
    pointerId: number;
    startAngle: number;
    lastAngle: number;
    accumulatedDeg: number;
    movedPx: number;
    startX: number;
    startY: number;
  }>({
    active: false,
    pointerId: -1,
    startAngle: 0,
    lastAngle: 0,
    accumulatedDeg: 0,
    movedPx: 0,
    startX: 0,
    startY: 0,
  });
  const suppressClickRef = useRef(false);

  // Keep mobile active month centered smoothly
  useEffect(() => {
    const el = mobilePillRefs.current.get(selectedMonth);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [selectedMonth]);

  const stepMonth = (delta: number) => {
    const nextIdx = clamp(selectedIndex + delta, 0, months.length - 1);
    if (months[nextIdx] && months[nextIdx] !== selectedMonth) {
      onSelectMonth(months[nextIdx]);
    }
  };

  // Continuous virtual index while dragging
  const minDelta = -selectedIndex * stepAngleDeg;
  const maxDelta = (months.length - 1 - selectedIndex) * stepAngleDeg;
  const clampedDragDelta = clamp(dragDeltaDeg, minDelta - 10, maxDelta + 10);
  const virtualIndex = selectedIndex + clampedDragDelta / stepAngleDeg;
  const previewIndex = clamp(Math.round(virtualIndex), 0, months.length - 1);
  const previewMonth = months[previewIndex] ?? selectedMonth;

  const getPointerAngleDeg = (clientX: number, clientY: number): number => {
    const rect = dialRef.current?.getBoundingClientRect();
    if (!rect) return focalAngleDeg;
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    return (Math.atan2(localY - arcCenter.y, localX - arcCenter.x) * 180) / Math.PI;
  };

  const handleDialPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-dial-stepper="true"]')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const angle = getPointerAngleDeg(e.clientX, e.clientY);
    dragMetaRef.current = {
      active: true,
      pointerId: e.pointerId,
      startAngle: angle,
      lastAngle: angle,
      accumulatedDeg: 0,
      movedPx: 0,
      startX: e.clientX,
      startY: e.clientY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    setDragDeltaDeg(0);
  };

  const handleDialPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const meta = dragMetaRef.current;
    if (!meta.active || meta.pointerId !== e.pointerId) return;

    const dist = Math.hypot(e.clientX - meta.startX, e.clientY - meta.startY);
    meta.movedPx = Math.max(meta.movedPx, dist);

    const angle = getPointerAngleDeg(e.clientX, e.clientY);
    let step = angle - meta.lastAngle;
    if (step > 180) step -= 360;
    if (step < -180) step += 360;
    meta.lastAngle = angle;
    meta.accumulatedDeg += step;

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
      const targetIdx = clamp(
        Math.round(selectedIndex + clamp(meta.accumulatedDeg, minDelta, maxDelta) / stepAngleDeg),
        0,
        months.length - 1
      );
      const targetMonth = months[targetIdx];
      if (targetMonth && targetMonth !== selectedMonth) {
        onSelectMonth(targetMonth);
      }
    }

    setIsDragging(false);
    setDragDeltaDeg(0);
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

  // Continuous rotating outer dial ticks
  const dialTickAngles = useMemo(() => {
    const ticks: number[] = [];
    const phase = ((clampedDragDelta % 9) + 9) % 9;
    for (let deg = 6 + phase; deg <= 86; deg += 9) {
      ticks.push(deg);
    }
    return ticks;
  }, [clampedDragDelta]);

  const previewMeta = formatShortMonth(previewMonth);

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
            ? 'hidden min-[900px]:block absolute left-0 top-0 z-30 w-[196px] h-[196px] select-none'
            : 'hidden min-[1101px]:block fixed left-0 top-[72px] z-30 w-[196px] h-[196px] select-none'
        }
      >
        <div
          ref={dialRef}
          onPointerDown={handleDialPointerDown}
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

          {/* Corner Dial Readout & Step Buttons */}
          <div className="absolute left-3 top-2.5 flex flex-col gap-1">
            <span className="text-[10px] font-mono-num uppercase tracking-[0.12em] text-[#8E92A4]">
              {isDragging ? `${previewMeta.short} '${previewMeta.year}` : 'Dial Month'}
            </span>
            <div className="flex items-center gap-1" data-dial-stepper="true">
              <button
                type="button"
                onClick={() => stepMonth(-1)}
                disabled={selectedIndex <= 0}
                aria-label="Previous month"
                className="w-7 h-7 rounded-full bg-[#181825] border border-[#EDE8DF]/14 flex items-center justify-center text-[#EDE8DF] hover:border-[var(--accent-border)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => stepMonth(1)}
                disabled={selectedIndex >= months.length - 1}
                aria-label="Next month"
                className="w-7 h-7 rounded-full bg-[#181825] border border-[#EDE8DF]/14 flex items-center justify-center text-[#EDE8DF] hover:border-[var(--accent-border)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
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
        </div>
      </aside>

      {/* Tablet & Mobile (< 1101px): Scrollable Month Strip */}
      <div
        className={
          embedded
            ? 'min-[900px]:hidden w-full border-b border-[#EDE8DF]/8 bg-[#0B0B10]/85 backdrop-blur-lg'
            : 'min-[1101px]:hidden w-full border-b border-[#EDE8DF]/8 bg-[#0B0B10]/85 backdrop-blur-lg'
        }
      >
        <div className="max-w-[1340px] mx-auto px-4 min-[700px]:px-6 py-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => stepMonth(-1)}
            disabled={selectedIndex <= 0}
            aria-label="Previous month"
            className="min-w-[38px] min-h-[38px] rounded-full bg-[#14141F] border border-[#EDE8DF]/10 flex items-center justify-center text-[#EDE8DF] disabled:opacity-30 cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 flex-1">
            {months.map((mk) => {
              const active = mk === selectedMonth;
              const meta = formatShortMonth(mk);
              const hasData = monthsWithData.has(mk);
              return (
                <button
                  key={mk}
                  ref={(el) => {
                    if (el) mobilePillRefs.current.set(mk, el);
                    else mobilePillRefs.current.delete(mk);
                  }}
                  type="button"
                  onClick={() => onSelectMonth(mk)}
                  aria-pressed={active}
                  className={`relative min-h-[36px] px-3 rounded-full font-mono-num text-xs font-semibold tracking-wider transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    active ? '' : 'text-[#8E92A4] hover:text-[#EDE8DF]'
                  }`}
                  style={active ? { color: focalInk } : undefined}
                >
                  {active && (
                    <motion.span
                      layoutId={embedded ? 'preview-mobile-month-wheel-pill' : 'mobile-month-wheel-pill'}
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      className="absolute inset-0 -z-10 rounded-full"
                      style={{
                        backgroundColor: accent,
                        boxShadow: `0 0 20px ${accent}44`,
                      }}
                    />
                  )}
                  {hasData && !active && (
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: accent }}
                    />
                  )}
                  <span>
                    {meta.short} &apos;{meta.year}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => stepMonth(1)}
            disabled={selectedIndex >= months.length - 1}
            aria-label="Next month"
            className="min-w-[38px] min-h-[38px] rounded-full bg-[#14141F] border border-[#EDE8DF]/10 flex items-center justify-center text-[#EDE8DF] disabled:opacity-30 cursor-pointer shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );
}
