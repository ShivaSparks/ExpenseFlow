import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppTheme, WeekdayAveragePoint } from '../../types/domain';
import { formatINR } from '../../lib/format';
import { GlassCard } from '../ui/GlassCard';

interface WeekdayAvgChartProps {
  data: WeekdayAveragePoint[];
  theme?: AppTheme;
}

interface WeekdayChartDatum extends WeekdayAveragePoint {
  avgRupees: number;
}

function CustomWeekdayTooltip({
  active,
  payload,
  accentColor,
}: {
  active?: boolean;
  payload?: { payload: WeekdayChartDatum }[];
  accentColor: string;
}) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-2xl bg-[#12121A]/95 border border-[#EDE8DF]/15 px-3.5 py-2.5 shadow-[0_18px_40px_rgba(0,0,0,0.85)] backdrop-blur-xl">
      <p className="text-[11px] font-medium text-[#8E92A4]">{item.label} Average</p>
      <p className="font-mono-num text-base font-semibold mt-0.5" style={{ color: accentColor }}>
        {formatINR(item.avgPaise)}
      </p>
      <p className="font-mono-num text-[10px] text-[#8E92A4] mt-0.5">
        {formatINR(item.totalPaise)} ÷ {item.occurrences}{' '}
        {item.occurrences === 1 ? 'day' : 'days'}
      </p>
    </div>
  );
}

export function WeekdayAvgChart({ data, theme = 'default' }: WeekdayAvgChartProps) {
  const isSpidey = theme === 'spiderman';
  const accent = isSpidey ? '#E11D48' : '#C6FF3D';
  const activeFill = isSpidey ? '#FB7185' : '#E2FF70';
  const activeStroke = isSpidey ? '#FDA4AF' : '#F5FFCC';
  const chartData: WeekdayChartDatum[] = useMemo(
    () =>
      data.map((d) => ({
        ...d,
        avgRupees: Math.round(d.avgPaise / 100),
      })),
    [data]
  );

  const maxAvg = Math.max(0, ...chartData.map((d) => d.avgPaise));
  const peakDay = chartData.find((d) => d.avgPaise === maxAvg && maxAvg > 0);

  return (
    <GlassCard className="p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif-display text-2xl sm:text-3xl text-[#EDE8DF]">
          Weekday Average
        </h2>
        {peakDay && (
          <span
            className="rounded-full border px-3 py-1 font-mono-num text-[11px]"
            style={{
              backgroundColor: isSpidey ? 'rgba(239,68,68,0.14)' : 'rgba(198,255,61,0.12)',
              borderColor: isSpidey ? 'rgba(239,68,68,0.38)' : 'rgba(198,255,61,0.30)',
              color: accent,
            }}
          >
            Heaviest: {peakDay.label} ({formatINR(peakDay.avgPaise)})
          </span>
        )}
      </div>

      <div className="h-[240px] w-full [&_.recharts-wrapper]:outline-none [&_svg]:outline-none">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 22, right: 6, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id="weekdayPeakGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accent} stopOpacity={1} />
                <stop offset="100%" stopColor={accent} stopOpacity={0.28} />
              </linearGradient>
              <linearGradient id="weekdayBaseGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#EDE8DF" stopOpacity={0.42} />
                <stop offset="100%" stopColor="#EDE8DF" stopOpacity={0.1} />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke="rgba(237, 232, 223, 0.06)"
              strokeDasharray="3 4"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#8E92A4', fontSize: 12, fontFamily: 'Manrope' }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => (v === 0 ? '₹0' : `₹${v}`)}
              tick={{ fill: '#8E92A4', fontSize: 11, fontFamily: 'JetBrains Mono' }}
            />
            <Tooltip
              cursor={false}
              content={<CustomWeekdayTooltip accentColor={accent} />}
            />
            <Bar
              dataKey="avgRupees"
              activeBar={{ fill: activeFill, stroke: activeStroke, strokeWidth: 1.5 }}
              radius={[10, 10, 0, 0]}
              maxBarSize={42}
              animationDuration={550}
            >
              <LabelList
                dataKey="avgRupees"
                position="top"
                formatter={(val: unknown) => {
                  const num = Number(val);
                  return num > 0 ? `₹${num}` : '';
                }}
                style={{
                  fill: '#8E92A4',
                  fontSize: 10,
                  fontFamily: 'JetBrains Mono',
                }}
              />
              {chartData.map((item) => (
                <Cell
                  key={item.label}
                  fill={
                    item.avgPaise > 0 && item.avgPaise === maxAvg
                      ? 'url(#weekdayPeakGrad)'
                      : 'url(#weekdayBaseGrad)'
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </GlassCard>
  );
}
