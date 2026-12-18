import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TrendBucketPoint, TrendGranularity } from '../../lib/calculations';
import { formatINR } from '../../lib/format';
import type { AppTheme } from '../../types/domain';
import { GlassCard } from '../ui/GlassCard';
import { SegmentedControl } from '../ui/SegmentedControl';

interface TrendsChartProps {
  data: TrendBucketPoint[];
  granularity: TrendGranularity;
  onChangeGranularity: (g: TrendGranularity) => void;
  theme?: AppTheme;
}

interface ChartDatum extends TrendBucketPoint {
  rupees: number;
}

function formatAxisRupees(val: number): string {
  if (val === 0) return '₹0';
  if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
  if (val >= 1000) return `₹${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k`;
  return `₹${val}`;
}

function CustomTrendTooltip({
  active,
  payload,
  accentColor,
}: {
  active?: boolean;
  payload?: { payload: ChartDatum }[];
  accentColor: string;
}) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-2xl bg-[#12121A]/95 border border-[#EDE8DF]/15 px-3.5 py-2.5 shadow-[0_18px_40px_rgba(0,0,0,0.85)] backdrop-blur-xl">
      <p className="text-[11px] font-medium text-[#8E92A4]">{item.sublabel || item.label}</p>
      <p className="font-mono-num text-base font-semibold mt-0.5" style={{ color: accentColor }}>
        {formatINR(item.amountPaise)}
      </p>
      <p className="font-mono-num text-[10px] text-[#8E92A4] mt-0.5">
        {item.count} {item.count === 1 ? 'entry' : 'entries'}
      </p>
    </div>
  );
}

export function TrendsChart({
  data,
  granularity,
  onChangeGranularity,
  theme = 'default',
}: TrendsChartProps) {
  const isSpidey = theme === 'spiderman';
  const accent = isSpidey ? '#E11D48' : '#C6FF3D';
  const activeFill = isSpidey ? '#FB7185' : '#E2FF70';
  const activeStroke = isSpidey ? '#FDA4AF' : '#F5FFCC';
  const chartData: ChartDatum[] = useMemo(
    () =>
      data.map((d) => ({
        ...d,
        rupees: Math.round(d.amountPaise / 100),
      })),
    [data]
  );

  const peakPoint = useMemo(() => {
    if (chartData.length === 0) return null;
    return chartData.reduce((best, cur) => (cur.amountPaise > best.amountPaise ? cur : best));
  }, [chartData]);

  const useArea = granularity === 'day' && chartData.length > 7;

  return (
    <GlassCard className="p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h2 className="font-serif-display text-2xl sm:text-3xl text-[#EDE8DF]">Trends</h2>
          {peakPoint && peakPoint.amountPaise > 0 && (
            <span className="font-mono-num text-xs text-[#8E92A4]">
              Peak: <span className="text-[#EDE8DF]">{peakPoint.label}</span> (
              <span style={{ color: accent }}>{formatINR(peakPoint.amountPaise)}</span>)
            </span>
          )}
        </div>

        <SegmentedControl
          layoutId="analytics-trend-granularity"
          size="sm"
          value={granularity}
          onChange={onChangeGranularity}
          options={[
            { value: 'day', label: 'Day' },
            { value: 'week', label: 'Week' },
            { value: 'month', label: 'Month' },
          ]}
        />
      </div>

      <div className="h-[260px] sm:h-[290px] w-full [&_.recharts-wrapper]:outline-none [&_svg]:outline-none">
        {chartData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-[#8E92A4]">
            No data in the selected date range.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {useArea ? (
              <AreaChart data={chartData} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="trendAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={accent} stopOpacity={0.34} />
                    <stop offset="95%" stopColor={accent} stopOpacity={0.0} />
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
                  minTickGap={24}
                  tick={{ fill: '#8E92A4', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={formatAxisRupees}
                  tick={{ fill: '#8E92A4', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                />
                <Tooltip
                  cursor={{ stroke: isSpidey ? 'rgba(239,68,68,0.4)' : 'rgba(198,255,61,0.35)', strokeWidth: 1, strokeDasharray: '3 3' }}
                  content={<CustomTrendTooltip accentColor={accent} />}
                />
                <Area
                  type="monotone"
                  dataKey="rupees"
                  stroke={accent}
                  strokeWidth={2.25}
                  fill="url(#trendAreaGrad)"
                  activeDot={{ r: 5, fill: accent, stroke: '#0B0B10', strokeWidth: 2 }}
                  animationDuration={550}
                />
              </AreaChart>
            ) : (
              <BarChart data={chartData} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="trendBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={accent} stopOpacity={0.95} />
                    <stop offset="100%" stopColor={accent} stopOpacity={0.22} />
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
                  minTickGap={18}
                  tick={{ fill: '#8E92A4', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={formatAxisRupees}
                  tick={{ fill: '#8E92A4', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                />
                <Tooltip
                  cursor={false}
                  content={<CustomTrendTooltip accentColor={accent} />}
                />
                <Bar
                  dataKey="rupees"
                  fill="url(#trendBarGrad)"
                  activeBar={{ fill: activeFill, stroke: activeStroke, strokeWidth: 1.5 }}
                  radius={[10, 10, 0, 0]}
                  maxBarSize={48}
                  animationDuration={550}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        )}
      </div>
    </GlassCard>
  );
}
