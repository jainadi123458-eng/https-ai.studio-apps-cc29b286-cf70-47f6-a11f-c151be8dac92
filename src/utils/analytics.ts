import type {
  CategoryRate,
  DriverKey,
  EmployeeRecord,
  ExitReasonItem,
  FilterState,
  HighPerformerStats,
  KpiMetrics,
  MonthlyExitPoint,
} from '../types';

export const SMALL_SAMPLE_THRESHOLD = 10;

export function formatPct(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || Number.isNaN(value) || !Number.isFinite(value)) {
    return '—';
  }
  return `${value.toFixed(decimals)}%`;
}

export function formatNum(value: number | null | undefined, decimals = 0): string {
  if (value === null || value === undefined || Number.isNaN(value) || !Number.isFinite(value)) {
    return '—';
  }
  return value.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatDeltaPP(selectionVal: number, companyVal: number): string {
  const diff = selectionVal - companyVal;
  if (Math.abs(diff) < 0.05) return 'On par with company';
  const sign = diff > 0 ? '+' : '';
  return `${sign}${diff.toFixed(1)} pp vs company`;
}

export function applyFilters(records: EmployeeRecord[], filters: FilterState): EmployeeRecord[] {
  return records.filter((r) => {
    if (filters.department !== 'All' && r.Department !== filters.department) return false;
    if (filters.jobLevel !== 'All' && r.Job_Level !== filters.jobLevel) return false;
    if (filters.location !== 'All' && r.Location !== filters.location) return false;
    if (filters.workMode !== 'All' && r.Work_Mode !== filters.workMode) return false;
    if (filters.overtime !== 'All' && r.Overtime !== filters.overtime) return false;
    return true;
  });
}

export function getActiveFilterLabels(filters: FilterState): string[] {
  const labels: string[] = [];
  if (filters.department !== 'All') labels.push(`Department: ${filters.department}`);
  if (filters.jobLevel !== 'All') labels.push(`Job Level: ${filters.jobLevel}`);
  if (filters.location !== 'All') labels.push(`Location: ${filters.location}`);
  if (filters.workMode !== 'All') labels.push(`Work Mode: ${filters.workMode}`);
  if (filters.overtime !== 'All') labels.push(`Overtime: ${filters.overtime}`);
  return labels;
}

export function getUniqueSorted(records: EmployeeRecord[], field: keyof EmployeeRecord): string[] {
  const set = new Set<string>();
  for (const r of records) {
    const val = String(r[field] ?? '').trim();
    if (val) set.add(val);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

const JOB_LEVEL_ORDER = ['Entry / Associate', 'Mid-Level', 'Senior', 'Manager', 'Director'];

export function sortJobLevels(levels: string[]): string[] {
  return [...levels].sort((a, b) => {
    const ia = JOB_LEVEL_ORDER.indexOf(a);
    const ib = JOB_LEVEL_ORDER.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });
}

export function computeKpis(records: EmployeeRecord[]): KpiMetrics {
  const headcount = records.length;
  const leavers = records.filter((r) => r.Attrition === 'Yes');
  const exits = leavers.length;
  const attritionRate = headcount > 0 ? (exits / headcount) * 100 : 0;

  const voluntaryExits = leavers.filter((r) => r.Exit_Type === 'Voluntary').length;
  const involuntaryExits = leavers.filter((r) => r.Exit_Type === 'Involuntary').length;
  const voluntaryShare = exits > 0 ? (voluntaryExits / exits) * 100 : 0;

  const validTenures = leavers
    .map((r) => r.Tenure_Years)
    .filter((t) => typeof t === 'number' && !Number.isNaN(t) && t >= 0);
  const avgTenureLeavers =
    validTenures.length > 0
      ? validTenures.reduce((sum, t) => sum + t, 0) / validTenures.length
      : null;

  const highPerformers = records.filter(
    (r) => typeof r.Performance_Rating === 'number' && r.Performance_Rating >= 4
  );
  const highPerformerLeavers = highPerformers.filter((r) => r.Attrition === 'Yes');
  const highPerformerTotal = highPerformers.length;
  const highPerformerExits = highPerformerLeavers.length;
  const highPerformerAttritionRate =
    highPerformerTotal > 0 ? (highPerformerExits / highPerformerTotal) * 100 : 0;
  const highPerformerVoluntaryExits = highPerformerLeavers.filter(
    (r) => r.Exit_Type === 'Voluntary'
  ).length;

  return {
    headcount,
    exits,
    attritionRate,
    voluntaryExits,
    involuntaryExits,
    voluntaryShare,
    avgTenureLeavers,
    highPerformerTotal,
    highPerformerExits,
    highPerformerAttritionRate,
    highPerformerVoluntaryExits,
  };
}

export function computeCategoryRates(
  records: EmployeeRecord[],
  field: 'Department' | 'Job_Level' | 'Location' | 'Work_Mode' | 'Overtime',
  options?: { sortBy?: 'rateDesc' | 'customOrder'; customOrder?: string[] }
): CategoryRate[] {
  const map = new Map<string, { headcount: number; exits: number; voluntaryExits: number }>();

  for (const r of records) {
    const key = String(r[field] ?? '').trim() || 'Unspecified';
    const entry = map.get(key) ?? { headcount: 0, exits: 0, voluntaryExits: 0 };
    entry.headcount += 1;
    if (r.Attrition === 'Yes') {
      entry.exits += 1;
      if (r.Exit_Type === 'Voluntary') entry.voluntaryExits += 1;
    }
    map.set(key, entry);
  }

  const rows: CategoryRate[] = Array.from(map.entries()).map(([label, stats]) => ({
    label,
    headcount: stats.headcount,
    exits: stats.exits,
    attritionRate: stats.headcount > 0 ? (stats.exits / stats.headcount) * 100 : 0,
    voluntaryExits: stats.voluntaryExits,
  }));

  if (options?.sortBy === 'customOrder' && options.customOrder) {
    const order = options.customOrder;
    rows.sort((a, b) => {
      const ia = order.indexOf(a.label);
      const ib = order.indexOf(b.label);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return b.attritionRate - a.attritionRate;
    });
  } else {
    rows.sort((a, b) => b.attritionRate - a.attritionRate || b.exits - a.exits);
  }

  return rows;
}

export function computeExitReasons(records: EmployeeRecord[]): {
  reasons: ExitReasonItem[];
  voluntaryCount: number;
  involuntaryCount: number;
  totalExits: number;
} {
  const leavers = records.filter((r) => r.Attrition === 'Yes');
  const totalExits = leavers.length;
  let voluntaryCount = 0;
  let involuntaryCount = 0;

  const map = new Map<string, { count: number; voluntaryCount: number; involuntaryCount: number }>();

  for (const r of leavers) {
    const isVol = r.Exit_Type === 'Voluntary';
    const isInvol = r.Exit_Type === 'Involuntary';
    if (isVol) voluntaryCount += 1;
    if (isInvol) involuntaryCount += 1;

    const reason = (r.Exit_Reason || '').trim() || 'Unspecified';
    const entry = map.get(reason) ?? { count: 0, voluntaryCount: 0, involuntaryCount: 0 };
    entry.count += 1;
    if (isVol) entry.voluntaryCount += 1;
    if (isInvol) entry.involuntaryCount += 1;
    map.set(reason, entry);
  }

  const reasons: ExitReasonItem[] = Array.from(map.entries())
    .map(([reason, stats]) => ({
      reason,
      count: stats.count,
      share: totalExits > 0 ? (stats.count / totalExits) * 100 : 0,
      voluntaryCount: stats.voluntaryCount,
      involuntaryCount: stats.involuntaryCount,
    }))
    .sort((a, b) => b.count - a.count);

  return { reasons, voluntaryCount, involuntaryCount, totalExits };
}

const DEFAULT_FY_MONTHS: readonly { key: string; label: string }[] = [
  { key: '2025-04', label: 'Apr 25' },
  { key: '2025-05', label: 'May 25' },
  { key: '2025-06', label: 'Jun 25' },
  { key: '2025-07', label: 'Jul 25' },
  { key: '2025-08', label: 'Aug 25' },
  { key: '2025-09', label: 'Sep 25' },
  { key: '2025-10', label: 'Oct 25' },
  { key: '2025-11', label: 'Nov 25' },
  { key: '2025-12', label: 'Dec 25' },
  { key: '2026-01', label: 'Jan 26' },
  { key: '2026-02', label: 'Feb 26' },
  { key: '2026-03', label: 'Mar 26' },
];

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function extractMonthKey(dateStr: string): string | null {
  const trimmed = (dateStr || '').trim();
  if (!trimmed) return null;
  const isoMatch = /^(\d{4})[-/](\d{1,2})(?:[-/]\d{1,2})?/.exec(trimmed);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}`;
  }
  // Support DD-MM-YYYY or DD/MM/YYYY formats common in HR CSV exports
  const dmyMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    const year = dmyMatch[3];
    const month = second <= 12 ? second : first <= 12 ? first : 0;
    if (month >= 1 && month <= 12) {
      return `${year}-${String(month).padStart(2, '0')}`;
    }
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }
  return null;
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  const mIdx = Number(m) - 1;
  if (mIdx >= 0 && mIdx < 12) {
    return `${MONTH_SHORT[mIdx]} ${y.slice(2)}`;
  }
  return monthKey;
}

export function computeMonthlyExits(records: EmployeeRecord[]): MonthlyExitPoint[] {
  const leavers = records.filter((r) => r.Attrition === 'Yes');
  const counts = new Map<string, { exits: number; voluntary: number; involuntary: number }>();

  let hasOutsideDefaultFy = false;
  const defaultKeys = new Set(DEFAULT_FY_MONTHS.map((m) => m.key));

  for (const r of leavers) {
    const mk = extractMonthKey(r.Exit_Date);
    if (!mk) continue;
    if (!defaultKeys.has(mk)) hasOutsideDefaultFy = true;
    const entry = counts.get(mk) ?? { exits: 0, voluntary: 0, involuntary: 0 };
    entry.exits += 1;
    if (r.Exit_Type === 'Voluntary') entry.voluntary += 1;
    else if (r.Exit_Type === 'Involuntary') entry.involuntary += 1;
    counts.set(mk, entry);
  }

  if (!hasOutsideDefaultFy) {
    return DEFAULT_FY_MONTHS.map(({ key, label }) => {
      const stats = counts.get(key) ?? { exits: 0, voluntary: 0, involuntary: 0 };
      return {
        monthKey: key,
        label,
        exits: stats.exits,
        voluntary: stats.voluntary,
        involuntary: stats.involuntary,
      };
    });
  }

  const allKeys = Array.from(counts.keys()).sort();
  return allKeys.map((key) => {
    const stats = counts.get(key) ?? { exits: 0, voluntary: 0, involuntary: 0 };
    return {
      monthKey: key,
      label: formatMonthLabel(key),
      exits: stats.exits,
      voluntary: stats.voluntary,
      involuntary: stats.involuntary,
    };
  });
}

export interface OvertimeComparisonRow {
  label: string;
  selectionRate: number;
  selectionHeadcount: number;
  selectionExits: number;
  companyRate: number;
}

export function computeOvertimeComparison(
  filtered: EmployeeRecord[],
  company: EmployeeRecord[]
): OvertimeComparisonRow[] {
  const selRates = computeCategoryRates(filtered, 'Overtime', {
    sortBy: 'customOrder',
    customOrder: ['Yes', 'No'],
  });
  const compRates = computeCategoryRates(company, 'Overtime', {
    sortBy: 'customOrder',
    customOrder: ['Yes', 'No'],
  });

  const selMap = new Map(selRates.map((r) => [r.label, r]));
  const compMap = new Map(compRates.map((r) => [r.label, r]));

  return (['Yes', 'No'] as const).map((status) => {
    const s = selMap.get(status);
    const c = compMap.get(status);
    return {
      label: status === 'Yes' ? 'Overtime: Yes' : 'Overtime: No',
      selectionRate: s ? s.attritionRate : 0,
      selectionHeadcount: s ? s.headcount : 0,
      selectionExits: s ? s.exits : 0,
      companyRate: c ? c.attritionRate : 0,
    };
  });
}

export interface DriverOption {
  key: DriverKey;
  label: string;
  shortLabel: string;
}

export const DRIVER_OPTIONS: readonly DriverOption[] = [
  { key: 'Job_Satisfaction', label: 'Job Satisfaction (1–5)', shortLabel: 'Job Satisfaction' },
  { key: 'Manager_Rating', label: 'Manager Rating (1–5)', shortLabel: 'Manager Rating' },
  { key: 'Work_Life_Balance', label: 'Work-Life Balance (1–5)', shortLabel: 'Work-Life Balance' },
  { key: 'Tenure_Band', label: 'Tenure Bands (<1, 1–3, 3–5, 5+ yrs)', shortLabel: 'Tenure Bands' },
  { key: 'Pay_Quartile', label: 'Annual Pay Quartiles (CTC)', shortLabel: 'Pay Quartiles' },
  {
    key: 'Promotion_Gap',
    label: 'Years Since Promotion (0–1, 1–2, 2–3, 3+)',
    shortLabel: 'Promotion Gap',
  },
];

function computeQuantiles(values: number[]): [number, number, number] {
  if (values.length === 0) return [0, 0, 0];
  const sorted = [...values].sort((a, b) => a - b);
  const at = (p: number) => {
    const idx = (sorted.length - 1) * p;
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    if (lo === hi) return sorted[lo];
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
  };
  return [at(0.25), at(0.5), at(0.75)];
}

export function computeDriverRates(records: EmployeeRecord[], driver: DriverKey): CategoryRate[] {
  const buckets = new Map<string, { headcount: number; exits: number; voluntaryExits: number }>();

  let orderedKeys: string[] = [];

  if (driver === 'Job_Satisfaction' || driver === 'Manager_Rating' || driver === 'Work_Life_Balance') {
    orderedKeys = ['1 (Low)', '2', '3', '4', '5 (High)'];
    for (const k of orderedKeys) buckets.set(k, { headcount: 0, exits: 0, voluntaryExits: 0 });

    for (const r of records) {
      const val = r[driver];
      if (typeof val !== 'number' || Number.isNaN(val)) continue;
      const rounded = Math.max(1, Math.min(5, Math.round(val)));
      const key = rounded === 1 ? '1 (Low)' : rounded === 5 ? '5 (High)' : String(rounded);
      const entry = buckets.get(key)!;
      entry.headcount += 1;
      if (r.Attrition === 'Yes') {
        entry.exits += 1;
        if (r.Exit_Type === 'Voluntary') entry.voluntaryExits += 1;
      }
    }
  } else if (driver === 'Tenure_Band') {
    orderedKeys = ['<1 yr', '1–3 yrs', '3–5 yrs', '5+ yrs'];
    for (const k of orderedKeys) buckets.set(k, { headcount: 0, exits: 0, voluntaryExits: 0 });

    for (const r of records) {
      const t = r.Tenure_Years;
      if (typeof t !== 'number' || Number.isNaN(t)) continue;
      const key = t < 1 ? '<1 yr' : t < 3 ? '1–3 yrs' : t < 5 ? '3–5 yrs' : '5+ yrs';
      const entry = buckets.get(key)!;
      entry.headcount += 1;
      if (r.Attrition === 'Yes') {
        entry.exits += 1;
        if (r.Exit_Type === 'Voluntary') entry.voluntaryExits += 1;
      }
    }
  } else if (driver === 'Promotion_Gap') {
    orderedKeys = ['0–1 yr', '1–2 yrs', '2–3 yrs', '3+ yrs'];
    for (const k of orderedKeys) buckets.set(k, { headcount: 0, exits: 0, voluntaryExits: 0 });

    for (const r of records) {
      const p = r.Years_Since_Promotion;
      if (typeof p !== 'number' || Number.isNaN(p)) continue;
      const key = p < 1 ? '0–1 yr' : p < 2 ? '1–2 yrs' : p < 3 ? '2–3 yrs' : '3+ yrs';
      const entry = buckets.get(key)!;
      entry.headcount += 1;
      if (r.Attrition === 'Yes') {
        entry.exits += 1;
        if (r.Exit_Type === 'Voluntary') entry.voluntaryExits += 1;
      }
    }
  } else if (driver === 'Pay_Quartile') {
    const validCtc = records
      .map((r) => r.Annual_CTC_Lakh)
      .filter((v) => typeof v === 'number' && !Number.isNaN(v));
    const [q1, q2, q3] = computeQuantiles(validCtc);

    orderedKeys = [
      `Q1 (≤₹${q1.toFixed(1)}L)`,
      `Q2 (₹${q1.toFixed(1)}–${q2.toFixed(1)}L)`,
      `Q3 (₹${q2.toFixed(1)}–${q3.toFixed(1)}L)`,
      `Q4 (>₹${q3.toFixed(1)}L)`,
    ];
    for (const k of orderedKeys) buckets.set(k, { headcount: 0, exits: 0, voluntaryExits: 0 });

    for (const r of records) {
      const c = r.Annual_CTC_Lakh;
      if (typeof c !== 'number' || Number.isNaN(c)) continue;
      const key =
        c <= q1
          ? orderedKeys[0]
          : c <= q2
            ? orderedKeys[1]
            : c <= q3
              ? orderedKeys[2]
              : orderedKeys[3];
      const entry = buckets.get(key)!;
      entry.headcount += 1;
      if (r.Attrition === 'Yes') {
        entry.exits += 1;
        if (r.Exit_Type === 'Voluntary') entry.voluntaryExits += 1;
      }
    }
  }

  return orderedKeys.map((label) => {
    const stats = buckets.get(label) ?? { headcount: 0, exits: 0, voluntaryExits: 0 };
    return {
      label,
      headcount: stats.headcount,
      exits: stats.exits,
      attritionRate: stats.headcount > 0 ? (stats.exits / stats.headcount) * 100 : 0,
      voluntaryExits: stats.voluntaryExits,
    };
  });
}

export function computeHighPerformerStats(records: EmployeeRecord[]): HighPerformerStats {
  const highPerformers = records.filter(
    (r) => typeof r.Performance_Rating === 'number' && r.Performance_Rating >= 4
  );
  const leavers = highPerformers.filter((r) => r.Attrition === 'Yes');
  const totalHighPerformers = highPerformers.length;
  const exits = leavers.length;
  const attritionRate = totalHighPerformers > 0 ? (exits / totalHighPerformers) * 100 : 0;
  const voluntaryExits = leavers.filter((r) => r.Exit_Type === 'Voluntary').length;
  const voluntaryShare = exits > 0 ? (voluntaryExits / exits) * 100 : 0;

  const reasonCounts = new Map<string, number>();
  for (const r of leavers) {
    const reason = (r.Exit_Reason || '').trim() || 'Unspecified';
    reasonCounts.set(reason, (reasonCounts.get(reason) ?? 0) + 1);
  }

  const topReasons = Array.from(reasonCounts.entries())
    .map(([reason, count]) => ({
      reason,
      count,
      share: exits > 0 ? (count / exits) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    totalHighPerformers,
    exits,
    attritionRate,
    voluntaryExits,
    voluntaryShare,
    topReasons,
  };
}

export function logSelfCheck(records: EmployeeRecord[]): void {
  const kpis = computeKpis(records);
  const deptRates = computeCategoryRates(records, 'Department');
  const otRates = computeCategoryRates(records, 'Overtime', {
    sortBy: 'customOrder',
    customOrder: ['Yes', 'No'],
  });
  const otYes = otRates.find((r) => r.label === 'Yes');
  const otNo = otRates.find((r) => r.label === 'No');

  const deptSummary = deptRates
    .map((d) => `${d.label} ${d.attritionRate.toFixed(1)}%`)
    .join(', ');

  console.info(
    `[AttritionLens Self-Check] Headcount: ${kpis.headcount} | Exits: ${kpis.exits} | Attrition: ${kpis.attritionRate.toFixed(1)}% | Voluntary exits: ${kpis.voluntaryExits} (${kpis.voluntaryShare.toFixed(1)}%)`
  );
  console.info(`[AttritionLens Self-Check] Department rates: ${deptSummary}`);
  console.info(
    `[AttritionLens Self-Check] Overtime: Yes ${otYes ? otYes.attritionRate.toFixed(1) : '0.0'}% vs No ${otNo ? otNo.attritionRate.toFixed(1) : '0.0'}%`
  );
}
