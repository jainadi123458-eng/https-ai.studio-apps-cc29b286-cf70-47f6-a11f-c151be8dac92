import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CategoryRate, DriverKey, EmployeeRecord, KpiMetrics } from '../types';
import {
  DRIVER_OPTIONS,
  SMALL_SAMPLE_THRESHOLD,
  computeCategoryRates,
  computeDriverRates,
  computeExitReasons,
  computeHighPerformerStats,
  computeMonthlyExits,
  computeOvertimeComparison,
  formatNum,
  formatPct,
  sortJobLevels,
} from '../utils/analytics';

interface ChartsSectionProps {
  filtered: EmployeeRecord[];
  company: EmployeeRecord[];
  kpis: KpiMetrics;
  companyKpis: KpiMetrics;
  chartsRef: React.RefObject<HTMLDivElement | null>;
}

const ACCENT_BLUE = '#1D4ED8';
const ATTRITION_WARM = '#C84B31';
const ATTRITION_WARM_DEEP = '#9A3412';
const ATTRITION_WARM_SOFT = '#EA7352';
const NEUTRAL_SLATE = '#94A3B8';

const DONUT_COLORS = [
  '#C84B31',
  '#E07A5F',
  '#1D4ED8',
  '#4F7CAC',
  '#64748B',
  '#94A3B8',
  '#CBD5E1',
];

function SmallSampleNotice({ count }: { count: number }) {
  return (
    <div className="h-[260px] flex flex-col items-center justify-center text-center px-6 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg">
      <p className="text-sm font-semibold text-[#0F172A]">Sample too small to read</p>
      <p className="text-xs text-[#64748B] mt-1 max-w-xs">
        Only {formatNum(count)} employee{count === 1 ? '' : 's'} in the current selection. At least{' '}
        {SMALL_SAMPLE_THRESHOLD} employees are needed to show reliable rates.
      </p>
    </div>
  );
}

interface ChartCardProps {
  title: string;
  takeaway: string;
  children: React.ReactNode;
  headerRight?: React.ReactNode;
}

function ChartCard({ title, takeaway, children, headerRight }: ChartCardProps) {
  return (
    <article
      data-pdf-chart="true"
      className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-4">
        <div className="min-w-0">
          <h3 className="text-xs font-semibold text-[#64748B] tracking-wide">{title}</h3>
          <p className="text-sm sm:text-[15px] font-semibold text-[#0F172A] mt-0.5 leading-snug">
            {takeaway}
          </p>
        </div>
        {headerRight && <div className="shrink-0">{headerRight}</div>}
      </div>
      <div>{children}</div>
    </article>
  );
}

interface RateTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: CategoryRate; value?: number }>;
  label?: string;
}

function RateTooltip({ active, payload }: RateTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;
  return (
    <div className="bg-[#FFFFFF] border border-[#CBD5E1] rounded-lg px-3 py-2 shadow-md text-xs text-[#0F172A]">
      <div className="font-semibold mb-1">{row.label}</div>
      <div className="font-mono tabular-nums text-[#B93815] font-semibold">
        Attrition: {formatPct(row.attritionRate)}
      </div>
      <div className="text-[#475569] tabular-nums mt-0.5">
        {formatNum(row.exits)} exits / {formatNum(row.headcount)} employees
      </div>
    </div>
  );
}

export function ChartsSection({
  filtered,
  company,
  kpis,
  companyKpis,
  chartsRef,
}: ChartsSectionProps) {
  const [selectedDriver, setSelectedDriver] = useState<DriverKey>('Job_Satisfaction');

  const isSmallSample = filtered.length < SMALL_SAMPLE_THRESHOLD;

  const deptRates = useMemo(() => computeCategoryRates(filtered, 'Department'), [filtered]);

  const levelRates = useMemo(() => {
    const levels = Array.from(new Set(filtered.map((r) => r.Job_Level)));
    return computeCategoryRates(filtered, 'Job_Level', {
      sortBy: 'customOrder',
      customOrder: sortJobLevels(levels),
    });
  }, [filtered]);

  const locRates = useMemo(() => computeCategoryRates(filtered, 'Location'), [filtered]);

  const exitReasonData = useMemo(() => computeExitReasons(filtered), [filtered]);

  const overtimeComparison = useMemo(
    () => computeOvertimeComparison(filtered, company),
    [filtered, company]
  );

  const monthlyExits = useMemo(() => computeMonthlyExits(filtered), [filtered]);

  const driverRates = useMemo(
    () => computeDriverRates(filtered, selectedDriver),
    [filtered, selectedDriver]
  );

  const hpStats = useMemo(() => computeHighPerformerStats(filtered), [filtered]);

  // Dynamic one-line takeaway titles computed strictly from data
  const deptTakeaway = useMemo(() => {
    if (isSmallSample) return 'Sample too small to read department rates';
    const top = deptRates[0];
    const bottom = deptRates[deptRates.length - 1];
    if (!top) return 'No department records available';
    if (deptRates.length === 1) {
      return `${top.label} records ${formatPct(top.attritionRate)} attrition (${formatNum(top.exits)} of ${formatNum(top.headcount)})`;
    }
    return `${top.label} leads at ${formatPct(top.attritionRate)}, ${(top.attritionRate - bottom.attritionRate).toFixed(1)} pp above ${bottom.label} (${formatPct(bottom.attritionRate)})`;
  }, [deptRates, isSmallSample]);

  const levelTakeaway = useMemo(() => {
    if (isSmallSample) return 'Sample too small to read job level rates';
    const sorted = [...levelRates].sort((a, b) => b.attritionRate - a.attritionRate);
    const top = sorted[0];
    const bottom = sorted[sorted.length - 1];
    if (!top) return 'No job level records available';
    if (sorted.length === 1) {
      return `${top.label} shows ${formatPct(top.attritionRate)} attrition (${formatNum(top.exits)} exits)`;
    }
    return `${top.label} has the highest attrition at ${formatPct(top.attritionRate)} vs. ${formatPct(bottom.attritionRate)} for ${bottom.label}`;
  }, [levelRates, isSmallSample]);

  const locTakeaway = useMemo(() => {
    if (isSmallSample) return 'Sample too small to read location rates';
    const top = locRates[0];
    const bottom = locRates[locRates.length - 1];
    if (!top) return 'No location records available';
    if (locRates.length === 1) {
      return `${top.label} records ${formatPct(top.attritionRate)} attrition (${formatNum(top.exits)} of ${formatNum(top.headcount)})`;
    }
    return `${top.label} is highest at ${formatPct(top.attritionRate)}, compared with ${formatPct(bottom.attritionRate)} in ${bottom.label}`;
  }, [locRates, isSmallSample]);

  const reasonTakeaway = useMemo(() => {
    if (isSmallSample) return 'Sample too small to read exit reasons';
    const top = exitReasonData.reasons[0];
    if (!top || exitReasonData.totalExits === 0) return 'No exits recorded in the current selection';
    const volShare = (exitReasonData.voluntaryCount / exitReasonData.totalExits) * 100;
    return `${top.reason} is the top exit reason (${formatPct(top.share)}), with ${formatPct(volShare)} of exits voluntary`;
  }, [exitReasonData, isSmallSample]);

  const overtimeTakeaway = useMemo(() => {
    if (isSmallSample) return 'Sample too small to compare overtime groups';
    const yes = overtimeComparison[0];
    const no = overtimeComparison[1];
    if (yes.selectionHeadcount === 0) {
      return `No overtime employees in view; non-overtime attrition is ${formatPct(no.selectionRate)}`;
    }
    if (no.selectionHeadcount === 0) {
      return `Overtime employees show ${formatPct(yes.selectionRate)} attrition (company overtime avg: ${formatPct(yes.companyRate)})`;
    }
    const diff = yes.selectionRate - no.selectionRate;
    return `Overtime is associated with ${formatPct(yes.selectionRate)} attrition vs. ${formatPct(no.selectionRate)} without (${diff >= 0 ? '+' : ''}${diff.toFixed(1)} pp)`;
  }, [overtimeComparison, isSmallSample]);

  const monthlyTakeaway = useMemo(() => {
    if (isSmallSample) return 'Sample too small to read monthly exit trends';
    const peak = [...monthlyExits].sort((a, b) => b.exits - a.exits)[0];
    if (!peak || peak.exits === 0) return 'No monthly exits recorded in the current selection';
    const avgPerMonth = kpis.exits / Math.max(1, monthlyExits.length);
    return `Exits peaked in ${peak.label} with ${formatNum(peak.exits)} departures (avg ${avgPerMonth.toFixed(1)}/month)`;
  }, [monthlyExits, kpis.exits, isSmallSample]);

  const driverTakeaway = useMemo(() => {
    if (isSmallSample) return 'Sample too small to read driver associations';
    const populated = driverRates.filter((d) => d.headcount > 0);
    if (populated.length === 0) return 'No valid records for this driver';
    const highest = [...populated].sort((a, b) => b.attritionRate - a.attritionRate)[0];
    const lowest = [...populated].sort((a, b) => a.attritionRate - b.attritionRate)[0];
    const driverLabel =
      DRIVER_OPTIONS.find((d) => d.key === selectedDriver)?.shortLabel ?? 'Selected driver';
    return `${driverLabel}: ${highest.label} is associated with ${formatPct(highest.attritionRate)} attrition vs. ${formatPct(lowest.attritionRate)} for ${lowest.label}`;
  }, [driverRates, selectedDriver, isSmallSample]);

  const hpTakeaway = useMemo(() => {
    if (isSmallSample) return 'Sample too small to read high-performer departures';
    if (hpStats.totalHighPerformers === 0) return 'No rating 4–5 employees in the current selection';
    if (hpStats.exits === 0) {
      return `Zero departures among ${formatNum(hpStats.totalHighPerformers)} strong performers (ratings 4–5)`;
    }
    const topR = hpStats.topReasons[0];
    return `${formatNum(hpStats.exits)} strong performers left (${formatPct(hpStats.attritionRate)})${topR ? `, led by ${topR.reason}` : ''}`;
  }, [hpStats, isSmallSample]);

  const volSharePct =
    exitReasonData.totalExits > 0
      ? (exitReasonData.voluntaryCount / exitReasonData.totalExits) * 100
      : 0;
  const involSharePct =
    exitReasonData.totalExits > 0
      ? (exitReasonData.involuntaryCount / exitReasonData.totalExits) * 100
      : 0;

  return (
    <section id="charts" aria-labelledby="charts-heading" className="scroll-mt-24">
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 mb-4">
        <h2 id="charts-heading" className="text-lg font-bold text-[#0F172A] tracking-tight">
          Attrition Patterns &amp; Drivers
        </h2>
        <p className="text-xs text-[#64748B]">
          Warm coral highlights attrition rates · Dashed line marks company-wide {formatPct(companyKpis.attritionRate)} benchmark
        </p>
      </div>

      <div ref={chartsRef} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Attrition Rate by Department (sorted high to low) */}
        <ChartCard title="Department Attrition" takeaway={deptTakeaway}>
          {isSmallSample ? (
            <SmallSampleNotice count={filtered.length} />
          ) : (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={deptRates}
                  layout="vertical"
                  margin={{ top: 6, right: 24, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[0, (dataMax: number) => Math.max(40, Math.ceil((dataMax + 5) / 10) * 10)]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={122}
                    tick={{ fill: '#334155', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<RateTooltip />} cursor={{ fill: '#F8FAFC' }} />
                  <ReferenceLine
                    x={companyKpis.attritionRate}
                    stroke={ACCENT_BLUE}
                    strokeDasharray="4 4"
                    strokeWidth={1.5}
                  />
                  <Bar dataKey="attritionRate" radius={[0, 4, 4, 0]} maxBarSize={24}>
                    {deptRates.map((entry) => (
                      <Cell
                        key={entry.label}
                        fill={
                          entry.attritionRate > companyKpis.attritionRate
                            ? ATTRITION_WARM
                            : ATTRITION_WARM_SOFT
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        {/* 2. Attrition Rate by Job Level */}
        <ChartCard title="Job Level Attrition" takeaway={levelTakeaway}>
          {isSmallSample ? (
            <SmallSampleNotice count={filtered.length} />
          ) : (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={levelRates}
                  margin={{ top: 12, right: 16, left: 8, bottom: 16 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#334155', fontSize: 11 }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                    interval={0}
                    angle={-10}
                    textAnchor="end"
                    height={42}
                  />
                  <YAxis
                    domain={[0, (dataMax: number) => Math.max(40, Math.ceil((dataMax + 5) / 10) * 10)]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={42}
                  />
                  <Tooltip content={<RateTooltip />} cursor={{ fill: '#F8FAFC' }} />
                  <ReferenceLine
                    y={companyKpis.attritionRate}
                    stroke={ACCENT_BLUE}
                    strokeDasharray="4 4"
                    strokeWidth={1.5}
                  />
                  <Bar dataKey="attritionRate" radius={[4, 4, 0, 0]} maxBarSize={44}>
                    {levelRates.map((entry) => (
                      <Cell
                        key={entry.label}
                        fill={
                          entry.attritionRate > companyKpis.attritionRate
                            ? ATTRITION_WARM
                            : ATTRITION_WARM_SOFT
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        {/* 3. Attrition Rate by Location */}
        <ChartCard title="Location Attrition" takeaway={locTakeaway}>
          {isSmallSample ? (
            <SmallSampleNotice count={filtered.length} />
          ) : (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={locRates}
                  layout="vertical"
                  margin={{ top: 6, right: 24, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[0, (dataMax: number) => Math.max(40, Math.ceil((dataMax + 5) / 10) * 10)]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={96}
                    tick={{ fill: '#334155', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<RateTooltip />} cursor={{ fill: '#F8FAFC' }} />
                  <ReferenceLine
                    x={companyKpis.attritionRate}
                    stroke={ACCENT_BLUE}
                    strokeDasharray="4 4"
                    strokeWidth={1.5}
                  />
                  <Bar dataKey="attritionRate" radius={[0, 4, 4, 0]} maxBarSize={24}>
                    {locRates.map((entry) => (
                      <Cell
                        key={entry.label}
                        fill={
                          entry.attritionRate > companyKpis.attritionRate
                            ? ATTRITION_WARM
                            : ATTRITION_WARM_SOFT
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        {/* 4. Donut: Exit Reasons + Voluntary vs Involuntary split */}
        <ChartCard title="Exit Reasons &amp; Voluntary Split" takeaway={reasonTakeaway}>
          {isSmallSample ? (
            <SmallSampleNotice count={filtered.length} />
          ) : exitReasonData.totalExits === 0 ? (
            <div className="h-[270px] flex items-center justify-center text-sm text-[#64748B] bg-[#F8FAFC] rounded-lg border border-[#E2E8F0]">
              No exits recorded in the current selection.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {/* Voluntary vs Involuntary split bar */}
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3.5 py-2.5">
                <div className="flex items-center justify-between text-xs mb-1.5 tabular-nums">
                  <span className="font-semibold text-[#B93815]">
                    Voluntary: {formatNum(exitReasonData.voluntaryCount)} ({formatPct(volSharePct)})
                  </span>
                  <span className="font-medium text-[#475569]">
                    Involuntary: {formatNum(exitReasonData.involuntaryCount)} (
                    {formatPct(involSharePct)})
                  </span>
                </div>
                <div className="w-full h-2.5 bg-[#E2E8F0] rounded-full overflow-hidden flex">
                  <div
                    style={{ width: `${volSharePct}%` }}
                    className="h-full bg-[#C84B31]"
                    aria-label={`Voluntary exits ${formatPct(volSharePct)}`}
                  />
                  <div
                    style={{ width: `${involSharePct}%` }}
                    className="h-full bg-[#64748B]"
                    aria-label={`Involuntary exits ${formatPct(involSharePct)}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div className="h-[200px] w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <PieChart>
                      <Pie
                        data={exitReasonData.reasons}
                        dataKey="count"
                        nameKey="reason"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={2}
                      >
                        {exitReasonData.reasons.map((entry, idx) => (
                          <Cell
                            key={entry.reason}
                            fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: unknown, name: unknown) => [
                          `${formatNum(Number(value))} exits`,
                          String(name),
                        ]}
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          borderColor: '#CBD5E1',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <ul className="space-y-1.5 text-xs">
                  {exitReasonData.reasons.map((item, idx) => (
                    <li
                      key={item.reason}
                      className="flex items-center justify-between gap-2 text-[#334155]"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.reason}</span>
                      </span>
                      <span className="font-mono tabular-nums text-[#0F172A] font-medium shrink-0">
                        {formatPct(item.share)} ({item.count})
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </ChartCard>

        {/* 5. Grouped Bar: Attrition Rate With vs Without Overtime */}
        <ChartCard title="Overtime Association" takeaway={overtimeTakeaway}>
          {isSmallSample ? (
            <SmallSampleNotice count={filtered.length} />
          ) : (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={overtimeComparison}
                  margin={{ top: 12, right: 16, left: 0, bottom: 8 }}
                  barGap={8}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#334155', fontSize: 12 }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, (dataMax: number) => Math.max(45, Math.ceil((dataMax + 6) / 10) * 10)]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={42}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      `${Number(value).toFixed(1)}%`,
                      String(name),
                    ]}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#CBD5E1',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
                  <Bar
                    dataKey="selectionRate"
                    name="Current Selection"
                    fill={ATTRITION_WARM}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={44}
                  />
                  <Bar
                    dataKey="companyRate"
                    name="Company Benchmark"
                    fill={NEUTRAL_SLATE}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        {/* 6. Line Chart: Monthly Exits (Apr 2025 – Mar 2026) */}
        <ChartCard title="Monthly Exit Trend (Apr 2025 – Mar 2026)" takeaway={monthlyTakeaway}>
          {isSmallSample ? (
            <SmallSampleNotice count={filtered.length} />
          ) : (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart
                  data={monthlyExits}
                  margin={{ top: 12, right: 16, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#334155', fontSize: 11 }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#CBD5E1',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
                  <Line
                    type="monotone"
                    dataKey="exits"
                    name="Total Exits"
                    stroke={ATTRITION_WARM}
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: ATTRITION_WARM, strokeWidth: 0 }}
                    activeDot={{ r: 5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="voluntary"
                    name="Voluntary Exits"
                    stroke={ACCENT_BLUE}
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={{ r: 3, fill: ACCENT_BLUE, strokeWidth: 0 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        {/* 7. Interactive Drivers Bar Chart with Dropdown */}
        <ChartCard
          title="Attrition Drivers Explorer"
          takeaway={driverTakeaway}
          headerRight={
            <div className="w-full sm:w-auto">
              <label htmlFor="driver-select" className="sr-only">
                Select attrition driver
              </label>
              <select
                id="driver-select"
                value={selectedDriver}
                onChange={(e) => setSelectedDriver(e.target.value as DriverKey)}
                className="w-full sm:w-[225px] min-h-[44px] px-3 py-2 text-xs font-medium text-[#0F172A] bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#DBEAFE] cursor-pointer"
              >
                {DRIVER_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          }
        >
          {isSmallSample ? (
            <SmallSampleNotice count={filtered.length} />
          ) : (
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={driverRates}
                  margin={{ top: 12, right: 16, left: 0, bottom: 12 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#334155', fontSize: 11 }}
                    tickFormatter={(val: string) =>
                      selectedDriver === 'Pay_Quartile' ? val.split(' ')[0] : val
                    }
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                    interval={0}
                  />
                  <YAxis
                    domain={[0, (dataMax: number) => Math.max(45, Math.ceil((dataMax + 6) / 10) * 10)]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={42}
                  />
                  <Tooltip content={<RateTooltip />} cursor={{ fill: '#F8FAFC' }} />
                  <ReferenceLine
                    y={companyKpis.attritionRate}
                    stroke={ACCENT_BLUE}
                    strokeDasharray="4 4"
                    strokeWidth={1.5}
                  />
                  <Bar dataKey="attritionRate" radius={[4, 4, 0, 0]} maxBarSize={46}>
                    {driverRates.map((entry) => (
                      <Cell
                        key={entry.label}
                        fill={
                          entry.attritionRate > companyKpis.attritionRate + 5
                            ? ATTRITION_WARM_DEEP
                            : entry.attritionRate > companyKpis.attritionRate
                              ? ATTRITION_WARM
                              : ATTRITION_WARM_SOFT
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        {/* 8. High Performers Panel (Performance Rating 4–5) */}
        <ChartCard title="High Performers (Rating 4–5)" takeaway={hpTakeaway}>
          {isSmallSample ? (
            <SmallSampleNotice count={filtered.length} />
          ) : (
            <div className="flex flex-col justify-between min-h-[270px] gap-4">
              {/* Summary Strip */}
              <div className="grid grid-cols-3 gap-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3.5">
                <div>
                  <div className="text-xs text-[#64748B]">Left (4–5 Rated)</div>
                  <div className="font-mono tabular-nums text-2xl font-semibold text-[#B93815] mt-0.5">
                    {formatNum(hpStats.exits)}
                  </div>
                  <div className="text-[11px] text-[#64748B] tabular-nums">
                    of {formatNum(hpStats.totalHighPerformers)} total
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#64748B]">HP Attrition Rate</div>
                  <div className="font-mono tabular-nums text-2xl font-semibold text-[#0F172A] mt-0.5">
                    {formatPct(hpStats.attritionRate)}
                  </div>
                  <div className="text-[11px] text-[#64748B] tabular-nums">
                    vs {formatPct(kpis.attritionRate)} selection
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#64748B]">Voluntary Share</div>
                  <div className="font-mono tabular-nums text-2xl font-semibold text-[#1D4ED8] mt-0.5">
                    {hpStats.exits > 0 ? formatPct(hpStats.voluntaryShare) : '—'}
                  </div>
                  <div className="text-[11px] text-[#64748B] tabular-nums">
                    {formatNum(hpStats.voluntaryExits)} voluntary
                  </div>
                </div>
              </div>

              {/* Top Exit Reasons for High Performers */}
              <div className="flex-1 flex flex-col justify-center">
                <div className="text-xs font-semibold text-[#475569] mb-2.5">
                  Top exit reasons among departing high performers
                </div>
                {hpStats.topReasons.length === 0 ? (
                  <p className="text-sm text-[#64748B]">
                    No high-performer departures in this selection.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {hpStats.topReasons.slice(0, 5).map((item) => (
                      <li key={item.reason}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-medium text-[#0F172A]">{item.reason}</span>
                          <span className="font-mono tabular-nums text-[#475569]">
                            {formatNum(item.count)} ({formatPct(item.share)})
                          </span>
                        </div>
                        <div className="w-full h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#C84B31] rounded-full"
                            style={{ width: `${Math.max(4, item.share)}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </ChartCard>
      </div>
    </section>
  );
}
