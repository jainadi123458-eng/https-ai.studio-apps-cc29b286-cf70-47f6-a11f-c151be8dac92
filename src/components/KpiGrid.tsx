import type { KpiMetrics } from '../types';
import { formatDeltaPP, formatNum, formatPct } from '../utils/analytics';

interface KpiGridProps {
  kpis: KpiMetrics;
  companyKpis: KpiMetrics;
  isFiltered: boolean;
}

interface KpiCardSpec {
  label: string;
  value: string;
  companyBenchmark: string;
  deltaNote: string;
  isAttritionAccent: boolean;
  elevatedRisk?: boolean;
}

export function KpiGrid({ kpis, companyKpis, isFiltered }: KpiGridProps) {
  const headcountShare =
    companyKpis.headcount > 0 ? (kpis.headcount / companyKpis.headcount) * 100 : 0;
  const exitShare = companyKpis.exits > 0 ? (kpis.exits / companyKpis.exits) * 100 : 0;

  const tenureDelta =
    kpis.avgTenureLeavers !== null && companyKpis.avgTenureLeavers !== null
      ? kpis.avgTenureLeavers - companyKpis.avgTenureLeavers
      : null;

  const cards: KpiCardSpec[] = [
    {
      label: 'Headcount',
      value: formatNum(kpis.headcount),
      companyBenchmark: `Company: ${formatNum(companyKpis.headcount)}`,
      deltaNote: isFiltered ? `${formatPct(headcountShare)} of total workforce` : 'Full workforce view',
      isAttritionAccent: false,
    },
    {
      label: 'Total Exits',
      value: formatNum(kpis.exits),
      companyBenchmark: `Company: ${formatNum(companyKpis.exits)}`,
      deltaNote: isFiltered
        ? `${formatPct(exitShare)} of company exits`
        : `${formatNum(kpis.voluntaryExits)} voluntary · ${formatNum(kpis.involuntaryExits)} involuntary`,
      isAttritionAccent: true,
    },
    {
      label: 'Attrition Rate',
      value: kpis.headcount > 0 ? formatPct(kpis.attritionRate) : '—',
      companyBenchmark: `Company: ${formatPct(companyKpis.attritionRate)}`,
      deltaNote:
        kpis.headcount > 0
          ? isFiltered
            ? formatDeltaPP(kpis.attritionRate, companyKpis.attritionRate)
            : 'Baseline FY 2025–26 rate'
          : 'No records selected',
      isAttritionAccent: true,
      elevatedRisk: isFiltered && kpis.headcount > 0 && kpis.attritionRate > companyKpis.attritionRate + 0.5,
    },
    {
      label: 'Voluntary Share of Exits',
      value: kpis.exits > 0 ? formatPct(kpis.voluntaryShare) : '—',
      companyBenchmark: `Company: ${formatPct(companyKpis.voluntaryShare)}`,
      deltaNote:
        kpis.exits > 0
          ? isFiltered
            ? formatDeltaPP(kpis.voluntaryShare, companyKpis.voluntaryShare)
            : `${formatNum(kpis.voluntaryExits)} of ${formatNum(kpis.exits)} exits`
          : 'No exits in selection',
      isAttritionAccent: false,
    },
    {
      label: 'Avg. Tenure of Leavers',
      value: kpis.avgTenureLeavers !== null ? `${kpis.avgTenureLeavers.toFixed(1)} yrs` : '—',
      companyBenchmark:
        companyKpis.avgTenureLeavers !== null
          ? `Company: ${companyKpis.avgTenureLeavers.toFixed(1)} yrs`
          : 'Company: —',
      deltaNote:
        tenureDelta !== null
          ? isFiltered
            ? Math.abs(tenureDelta) < 0.05
              ? 'On par with company'
              : `${tenureDelta > 0 ? '+' : ''}${tenureDelta.toFixed(1)} yrs vs company`
            : 'Across all departed employees'
          : 'No exits in selection',
      isAttritionAccent: false,
    },
    {
      label: 'High Performers Left (4–5)',
      value: formatNum(kpis.highPerformerExits),
      companyBenchmark: `Company: ${formatNum(companyKpis.highPerformerExits)} (${formatPct(companyKpis.highPerformerAttritionRate)})`,
      deltaNote:
        kpis.highPerformerTotal > 0
          ? `${formatPct(kpis.highPerformerAttritionRate)} of ${formatNum(kpis.highPerformerTotal)} strong performers`
          : 'No 4–5 rated employees in view',
      isAttritionAccent: true,
      elevatedRisk:
        isFiltered &&
        kpis.highPerformerTotal > 0 &&
        kpis.highPerformerAttritionRate > companyKpis.highPerformerAttritionRate + 0.5,
    },
  ];

  return (
    <section id="kpis" aria-labelledby="kpis-heading" className="scroll-mt-24">
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 mb-4">
        <h2 id="kpis-heading" className="text-lg font-bold text-[#0F172A] tracking-tight">
          Key Attrition Indicators
        </h2>
        <p className="text-xs text-[#64748B]">
          Each metric compared against the company-wide baseline
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((card) => (
          <article
            key={card.label}
            className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-5 flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-medium text-[#475569]">{card.label}</h3>
              {card.elevatedRisk && (
                <span className="text-xs font-semibold text-[#B93815] whitespace-nowrap">
                  Above baseline
                </span>
              )}
            </div>

            <div className="mt-3">
              <div
                className={`font-mono tabular-nums text-3xl font-semibold tracking-tight ${
                  card.isAttritionAccent ? 'text-[#B93815]' : 'text-[#0F172A]'
                }`}
              >
                {card.value}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
              <span className="text-[#475569] font-medium tabular-nums">
                {card.deltaNote}
              </span>
              <span className="text-[#64748B] tabular-nums">{card.companyBenchmark}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
