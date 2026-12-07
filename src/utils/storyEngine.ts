import type {
  BusinessQuestionItem,
  CategoryRate,
  EmployeeRecord,
  FilterState,
  MonthlyKpiTarget,
  RecommendedAction,
  StoryData,
} from '../types';
import {
  SMALL_SAMPLE_THRESHOLD,
  computeCategoryRates,
  computeDriverRates,
  computeExitReasons,
  computeHighPerformerStats,
  computeKpis,
  formatNum,
  formatPct,
  getActiveFilterLabels,
  sortJobLevels,
} from './analytics';

interface DriverPattern {
  key: 'hotspot' | 'overtime' | 'satisfaction' | 'manager' | 'pay' | 'tenure' | 'promotion' | 'highPerf';
  magnitude: number;
  text: string;
  action: Omit<RecommendedAction, 'priority'>;
}

function getRate(rows: CategoryRate[], matcher: (r: CategoryRate) => boolean): CategoryRate | undefined {
  return rows.find(matcher);
}

function combinedRate(rows: CategoryRate[]): { headcount: number; exits: number; rate: number } {
  const headcount = rows.reduce((s, r) => s + r.headcount, 0);
  const exits = rows.reduce((s, r) => s + r.exits, 0);
  return {
    headcount,
    exits,
    rate: headcount > 0 ? (exits / headcount) * 100 : 0,
  };
}

export function buildStoryAndQuestions(
  filtered: EmployeeRecord[],
  company: EmployeeRecord[],
  filters: FilterState
): { story: StoryData; questions: BusinessQuestionItem[] } {
  const kpis = computeKpis(filtered);
  const compKpis = computeKpis(company);
  const activeFilterLabels = getActiveFilterLabels(filters);
  const isFiltered = activeFilterLabels.length > 0;
  const scopeLabel = isFiltered ? `Selected group (${activeFilterLabels.join(' · ')})` : 'Company-wide workforce';

  const deptRates = computeCategoryRates(filtered, 'Department');
  const levelRates = computeCategoryRates(filtered, 'Job_Level', {
    sortBy: 'customOrder',
    customOrder: sortJobLevels(Array.from(new Set(filtered.map((r) => r.Job_Level)))),
  });
  const levelByRate = [...levelRates].sort((a, b) => b.attritionRate - a.attritionRate);
  const locRates = computeCategoryRates(filtered, 'Location');
  const otRates = computeCategoryRates(filtered, 'Overtime', {
    sortBy: 'customOrder',
    customOrder: ['Yes', 'No'],
  });
  const satRates = computeDriverRates(filtered, 'Job_Satisfaction');
  const mgrRates = computeDriverRates(filtered, 'Manager_Rating');
  const wlbRates = computeDriverRates(filtered, 'Work_Life_Balance');
  const tenureRates = computeDriverRates(filtered, 'Tenure_Band');
  const payRates = computeDriverRates(filtered, 'Pay_Quartile');
  const promoRates = computeDriverRates(filtered, 'Promotion_Gap');
  const exitReasons = computeExitReasons(filtered);
  const hpStats = computeHighPerformerStats(filtered);

  const sampleTooSmall = kpis.headcount < SMALL_SAMPLE_THRESHOLD;

  // Handle empty or tiny selection gracefully
  if (sampleTooSmall) {
    const emptyHeadline =
      kpis.headcount === 0
        ? 'No employee records match the current filter combination.'
        : `Sample too small to read (${kpis.headcount} employees in the current selection; at least ${SMALL_SAMPLE_THRESHOLD} are required for reliable pattern interpretation).`;

    const contextText =
      kpis.headcount === 0
        ? `Clear one or more active filters to return to the ${formatNum(compKpis.headcount)}-employee dataset, where company-wide attrition stands at ${formatPct(compKpis.attritionRate)} (${formatNum(compKpis.exits)} exits, ${formatPct(compKpis.voluntaryShare)} voluntary).`
        : `The current selection contains ${formatNum(kpis.headcount)} employees and ${formatNum(kpis.exits)} exits, compared with ${formatNum(compKpis.headcount)} employees and ${formatPct(compKpis.attritionRate)} attrition company-wide. Broaden your filters to inspect reliable patterns.`;

    const fallbackActions: RecommendedAction[] = [
      {
        priority: 1,
        title: 'Broaden selection before setting policy',
        rationale: 'Small cohorts under 10 employees can swing sharply from one or two exits and should not drive systemic policy changes.',
        owner: 'People Analytics Lead',
        timeline: 'Immediate',
        successMetric: 'Review at department or location tier (≥ 30 employees)',
      },
      {
        priority: 2,
        title: 'Hold team-level listening sessions',
        rationale: 'Where numbers are too small for aggregate charts, anonymized team listening sessions provide context without singling out any individual.',
        owner: 'HR Business Partner',
        timeline: 'Next 30 days',
        successMetric: '100% completion of structured team feedback summary',
      },
      {
        priority: 3,
        title: 'Benchmark against parent department trend',
        rationale: 'Compare local trends against the full-company baseline before committing budget or headcount changes.',
        owner: 'HR Head & Function Lead',
        timeline: 'Monthly business review',
        successMetric: 'Quarterly retention review aligned with company targets',
      },
    ];

    const fallbackKpis: MonthlyKpiTarget[] = [
      { name: 'Monthly Voluntary Attrition Rate', target: `Move below ${formatPct(Math.max(10, compKpis.attritionRate - 4))}`, cadence: 'Monthly' },
      { name: 'High-Performer Retention Rate (Ratings 4–5)', target: 'Maintain ≥ 88.0% annualized', cadence: 'Monthly' },
      { name: 'Overtime Workload Incidence', target: 'Reduce sustained overtime share by 20%', cadence: 'Monthly' },
    ];

    const smallQuestions: BusinessQuestionItem[] = [
      {
        id: 'q1',
        number: 'Q1',
        question: 'What is our overall attrition rate and voluntary share?',
        summary: `Sample too small to read (${kpis.headcount} employees). Company-wide attrition is ${formatPct(compKpis.attritionRate)} with ${formatPct(compKpis.voluntaryShare)} voluntary exits.`,
        details: [contextText],
      },
      {
        id: 'q2',
        number: 'Q2',
        question: 'Which departments, job levels, and locations have the highest attrition?',
        summary: 'Sample too small to read reliably under current filters.',
        details: ['Clear one or more filters so at least 10 employees are included before ranking departments, levels, or locations.'],
      },
      {
        id: 'q3',
        number: 'Q3',
        question: 'How do overtime, satisfaction, manager rating, pay, tenure, and promotion gap relate to attrition?',
        summary: 'Driver comparisons are paused when fewer than 10 employees are selected.',
        details: ['Small subgroup percentages are noisy and should not be interpreted as organizational patterns.'],
      },
      {
        id: 'q4',
        number: 'Q4',
        question: 'Are strong performers (rating 4–5) leaving, and why?',
        summary: `${kpis.highPerformerExits} high-performer exit${kpis.highPerformerExits === 1 ? '' : 's'} in this small selection.`,
        details: ['Expand the filter scope to view statistically meaningful high-performer exit reason patterns.'],
      },
      {
        id: 'q5',
        number: 'Q5',
        question: 'What are the top three recommended actions and how is success measured?',
        summary: 'Broaden filters to ≥ 10 employees to generate driver-specific retention priorities.',
        details: fallbackActions.map((a) => `${a.priority}. ${a.title} (${a.owner}, ${a.timeline}) — ${a.successMetric}.`),
      },
    ];

    return {
      story: {
        headline: emptyHeadline,
        context: contextText,
        insights: [
          'Sample too small to read: fewer than 10 employees match the active filters.',
          'Clear one or more filters to evaluate statistically meaningful associations across departments, overtime, satisfaction, manager ratings, pay, tenure, and promotion gaps.',
          'Remember: aggregate workforce patterns inform team-level improvements and are never used for decisions about any individual.',
        ],
        actions: fallbackActions,
        monthlyKpis: fallbackKpis,
        sampleTooSmall: true,
      },
      questions: smallQuestions,
    };
  }

  // Reliable sample (>= 10 employees)
  const topDept = deptRates[0];
  const lowestDept = deptRates[deptRates.length - 1];
  const topLevel = levelByRate[0];
  const topLoc = locRates[0];
  const topReason = exitReasons.reasons[0];
  const secondReason = exitReasons.reasons[1];

  const diffVsCompany = kpis.attritionRate - compKpis.attritionRate;
  const volDiffVsCompany = kpis.voluntaryShare - compKpis.voluntaryShare;

  // 1. Headline Finding (exactly one clear sentence)
  let headline: string;
  if (kpis.exits === 0) {
    headline = `${scopeLabel} recorded zero exits across ${formatNum(kpis.headcount)} employees (0.0% attrition vs. ${formatPct(compKpis.attritionRate)} company-wide).`;
  } else if (!isFiltered && topDept) {
    headline = `Overall attrition stands at ${formatPct(kpis.attritionRate)} (${formatNum(kpis.exits)} exits out of ${formatNum(kpis.headcount)}), with ${formatPct(kpis.voluntaryShare)} voluntary departures and the highest rates concentrated in ${topDept.label} (${formatPct(topDept.attritionRate)}).`;
  } else {
    const comparisonPhrase =
      Math.abs(diffVsCompany) < 0.3
        ? `in line with the ${formatPct(compKpis.attritionRate)} company-wide benchmark`
        : diffVsCompany > 0
          ? `${diffVsCompany.toFixed(1)} percentage points above the ${formatPct(compKpis.attritionRate)} company-wide benchmark`
          : `${Math.abs(diffVsCompany).toFixed(1)} percentage points below the ${formatPct(compKpis.attritionRate)} company-wide benchmark`;
    headline = `${scopeLabel} shows an attrition rate of ${formatPct(kpis.attritionRate)} (${formatNum(kpis.exits)} of ${formatNum(kpis.headcount)} employees), ${comparisonPhrase}, with ${formatPct(kpis.voluntaryShare)} of exits voluntary.`;
  }

  // 2. Context
  const tenureClause =
    kpis.avgTenureLeavers !== null
      ? ` Leavers average ${kpis.avgTenureLeavers.toFixed(1)} years of tenure${compKpis.avgTenureLeavers !== null ? ` (company-wide: ${compKpis.avgTenureLeavers.toFixed(1)} years)` : ''}.`
      : '';

  const voluntaryClause =
    kpis.exits > 0
      ? `Voluntary departures represent ${formatPct(kpis.voluntaryShare)} of exits (${formatNum(kpis.voluntaryExits)} voluntary, ${formatNum(kpis.involuntaryExits)} involuntary), compared with ${formatPct(compKpis.voluntaryShare)} company-wide.`
      : `No departures were recorded in this group, compared with ${formatNum(compKpis.exits)} exits (${formatPct(compKpis.voluntaryShare)} voluntary) company-wide.`;

  const context = isFiltered
    ? `This view covers ${formatNum(kpis.headcount)} employees (${formatPct((kpis.headcount / Math.max(1, compKpis.headcount)) * 100)} of the ${formatNum(compKpis.headcount)}-person company) and records ${formatNum(kpis.exits)} exits (${formatPct(kpis.attritionRate)} vs. ${formatPct(compKpis.attritionRate)} company-wide). ${voluntaryClause}${tenureClause}`
    : `Across all ${formatNum(kpis.headcount)} employees in the dataset (Apr 2025 – Mar 2026), ${formatNum(kpis.exits)} left the organization—an attrition rate of ${formatPct(kpis.attritionRate)}. ${voluntaryClause}${tenureClause}`;

  // 3. Evaluate all driver patterns to rank the Top 3 Insights and tailor Top 3 Actions
  const patterns: DriverPattern[] = [];

  // Pattern A: Department / Level / Location hotspot (only when exits > 0)
  if (kpis.exits > 0) {
    const hotspotParts: string[] = [];
    let hotspotSpread = 0;
    if (deptRates.length > 1 && topDept && lowestDept && topDept.headcount >= 5 && topDept.exits > 0) {
      hotspotParts.push(`${topDept.label} (${formatPct(topDept.attritionRate)}, ${topDept.exits}/${topDept.headcount})`);
      hotspotSpread = Math.max(hotspotSpread, topDept.attritionRate - lowestDept.attritionRate);
    }
    if (levelByRate.length > 1 && topLevel && topLevel.headcount >= 5 && topLevel.exits > 0) {
      hotspotParts.push(`${topLevel.label} roles (${formatPct(topLevel.attritionRate)})`);
      hotspotSpread = Math.max(
        hotspotSpread,
        topLevel.attritionRate - levelByRate[levelByRate.length - 1].attritionRate
      );
    }
    if (locRates.length > 1 && topLoc && topLoc.headcount >= 5 && topLoc.exits > 0) {
      hotspotParts.push(`${topLoc.label} (${formatPct(topLoc.attritionRate)})`);
      hotspotSpread = Math.max(hotspotSpread, topLoc.attritionRate - locRates[locRates.length - 1].attritionRate);
    }
    if (hotspotParts.length > 0) {
      const focusName = deptRates.length > 1 && topDept ? topDept.label : topLevel?.label ?? topLoc?.label ?? 'priority teams';
      patterns.push({
        key: 'hotspot',
        magnitude: hotspotSpread * 0.95,
        text: `Organizational concentration: elevated attrition is most strongly associated with ${hotspotParts.join(', ')}.`,
        action: {
          title: `Run focused retention sprints in ${focusName}`,
          rationale: `Concentrating HRBP and leadership effort where exit rates peak addresses the largest share of avoidable turnover.`,
          owner: `HRBP & ${focusName} Leadership`,
          timeline: 'Next 60 days',
          successMetric: `Reduce ${focusName} attrition rate by 4–5 percentage points over 2 quarters`,
        },
      });
    }
  }

  // Pattern B: Overtime
  const otYes = getRate(otRates, (r) => r.label === 'Yes');
  const otNo = getRate(otRates, (r) => r.label === 'No');
  if (otYes && otNo && otYes.headcount >= 5 && otNo.headcount >= 5) {
    const otGap = otYes.attritionRate - otNo.attritionRate;
    if (otGap > 2) {
      patterns.push({
        key: 'overtime',
        magnitude: otGap * 1.15,
        text: `Workload and overtime: working overtime is associated with a ${formatPct(otYes.attritionRate)} attrition rate versus ${formatPct(otNo.attritionRate)} without overtime (+${otGap.toFixed(1)} pp gap across ${formatNum(otYes.headcount)} overtime employees).`,
        action: {
          title: 'Rebalance team workloads and cap chronic overtime',
          rationale: `Overtime is associated with a +${otGap.toFixed(1)} pp higher exit rate; smoothing shift capacity and peak staffing protects team sustainability.`,
          owner: 'Operations & Functional Heads + Workforce Planning',
          timeline: '30–90 days',
          successMetric: 'Cut sustained overtime headcount share by ≥ 25% and narrow overtime attrition gap by 5 pp',
        },
      });
    }
  }

  // Pattern C: Job Satisfaction (1–2 vs 4–5)
  const lowSat = combinedRate(satRates.filter((r) => r.label.startsWith('1') || r.label === '2'));
  const highSat = combinedRate(satRates.filter((r) => r.label === '4' || r.label.startsWith('5')));
  if (lowSat.headcount >= 5 && highSat.headcount >= 5) {
    const satGap = lowSat.rate - highSat.rate;
    if (satGap > 3) {
      patterns.push({
        key: 'satisfaction',
        magnitude: satGap * 1.05,
        text: `Job satisfaction: lower satisfaction ratings (1–2) are associated with ${formatPct(lowSat.rate)} attrition compared with ${formatPct(highSat.rate)} among highly satisfied employees (4–5).`,
        action: {
          title: 'Launch team-level pulse action plans and role-clarity reviews',
          rationale: `Closing day-to-day friction points surfaced in anonymized team engagement surveys addresses the ${satGap.toFixed(1)} pp satisfaction-linked attrition gap.`,
          owner: 'Employee Experience Lead & Department Heads',
          timeline: '60 days (quarterly pulse cadence)',
          successMetric: 'Lift % of teams scoring 4–5 on Job Satisfaction by +10 percentage points',
        },
      });
    }
  }

  // Pattern D: Manager Rating (1–2 vs 4–5)
  const lowMgr = combinedRate(mgrRates.filter((r) => r.label.startsWith('1') || r.label === '2'));
  const highMgr = combinedRate(mgrRates.filter((r) => r.label === '4' || r.label.startsWith('5')));
  if (lowMgr.headcount >= 5 && highMgr.headcount >= 5) {
    const mgrGap = lowMgr.rate - highMgr.rate;
    if (mgrGap > 3) {
      patterns.push({
        key: 'manager',
        magnitude: mgrGap * 1.0,
        text: `People management: lower manager effectiveness ratings (1–2) are associated with ${formatPct(lowMgr.rate)} attrition versus ${formatPct(highMgr.rate)} in teams rated 4–5.`,
        action: {
          title: 'Deploy structured manager enablement and coaching cohorts',
          rationale: `Equipping frontline managers with 1:1 coaching, feedback, and workload-planning tools addresses team-level retention gaps without penalizing individuals.`,
          owner: 'Learning & Development + HR Business Partners',
          timeline: 'Quarter 1–2 (90-day cohort rollout)',
          successMetric: 'Increase upward manager feedback scores ≥ 4.0 across 80% of participating teams',
        },
      });
    }
  }

  // Pattern E: Pay Quartile (Q1 vs Q4)
  const q1Pay = payRates[0];
  const q4Pay = payRates[payRates.length - 1];
  if (q1Pay && q4Pay && q1Pay.headcount >= 5 && q4Pay.headcount >= 5) {
    const payGap = q1Pay.attritionRate - q4Pay.attritionRate;
    if (payGap > 3) {
      patterns.push({
        key: 'pay',
        magnitude: payGap * 0.9,
        text: `Compensation positioning: employees in the lowest pay quartile (${q1Pay.label}) show ${formatPct(q1Pay.attritionRate)} attrition compared with ${formatPct(q4Pay.attritionRate)} in the top quartile (${q4Pay.label}), associated with market competitiveness pressure.`,
        action: {
          title: 'Conduct pay-band market benchmarking for high-turnover roles',
          rationale: `Reviewing entry and mid-level compensation bands against market medians addresses exit pressure in lower pay quartiles.`,
          owner: 'Total Rewards Lead & Finance Partner',
          timeline: 'Next compensation cycle (60–90 days)',
          successMetric: 'Bring critical high-attrition roles within ≥ 95% of market median compa-ratio',
        },
      });
    }
  }

  // Pattern F: Early Tenure (<1 and 1–3 yrs vs 5+ yrs)
  const earlyTenure = combinedRate(tenureRates.filter((r) => r.label === '<1 yr' || r.label === '1–3 yrs'));
  const longTenure = combinedRate(tenureRates.filter((r) => r.label === '5+ yrs'));
  if (earlyTenure.headcount >= 5 && longTenure.headcount >= 5) {
    const tenureGap = earlyTenure.rate - longTenure.rate;
    if (tenureGap > 3) {
      patterns.push({
        key: 'tenure',
        magnitude: tenureGap * 0.88,
        text: `Early-tenure vulnerability: employees with under 3 years of tenure experience ${formatPct(earlyTenure.rate)} attrition versus ${formatPct(longTenure.rate)} for 5+ year veterans, associated with onboarding and early career-path friction.`,
        action: {
          title: 'Strengthen 30-60-90 onboarding and 12-month career check-ins',
          rationale: `Structured onboarding milestones and buddy programs improve early role alignment for employees in their first 1–3 years.`,
          owner: 'Talent Onboarding & HRBP Team',
          timeline: '45–90 days',
          successMetric: 'Reduce first-year and 1–3 year cohort attrition by 4 percentage points',
        },
      });
    }
  }

  // Pattern G: Promotion Gap (3+ yrs vs 0–1 yr)
  const longPromo = getRate(promoRates, (r) => r.label === '3+ yrs');
  const recentPromo = getRate(promoRates, (r) => r.label === '0–1 yr');
  if (longPromo && recentPromo && longPromo.headcount >= 5 && recentPromo.headcount >= 5) {
    const promoGap = longPromo.attritionRate - recentPromo.attritionRate;
    if (promoGap > 3) {
      patterns.push({
        key: 'promotion',
        magnitude: promoGap * 0.92,
        text: `Career progression gap: going 3+ years without a promotion is associated with ${formatPct(longPromo.attritionRate)} attrition compared with ${formatPct(recentPromo.attritionRate)} for employees promoted within the past year.`,
        action: {
          title: 'Publish transparent career ladders and internal mobility pathways',
          rationale: `Clarifying promotion criteria, lateral project rotations, and skill-based progression directly addresses stagnation in 2–3+ year cohorts.`,
          owner: 'Talent Management & Department Leaders',
          timeline: '60–120 days',
          successMetric: 'Fill ≥ 30% of mid/senior openings via internal mobility and cut 3+ yr gap exits by 20%',
        },
      });
    }
  }

  // Pattern H: High Performers
  if (hpStats.totalHighPerformers >= 5 && hpStats.exits > 0) {
    const topHpReason = hpStats.topReasons[0];
    patterns.push({
      key: 'highPerf',
      magnitude: hpStats.attritionRate * 0.85,
      text: `Regrettable talent loss: ${formatNum(hpStats.exits)} high performers (ratings 4–5) exited (${formatPct(hpStats.attritionRate)} of high performers, ${formatPct(hpStats.voluntaryShare)} voluntary)${topHpReason ? `, most frequently associated with ${topHpReason.reason} (${formatPct(topHpReason.share)} of high-performer exits)` : ''}.`,
      action: {
        title: 'Establish proactive career-growth reviews and retention frameworks for high-impact roles',
        rationale: `Protecting strong performers requires transparent advancement tracks and competitive reward bands tied to top exit reasons${topHpReason ? ` (${topHpReason.reason})` : ''}.`,
        owner: 'Chief People Officer & Business Unit Heads',
        timeline: 'Next 60 days',
        successMetric: `Reduce high-performer (4–5) attrition below ${formatPct(Math.max(10, hpStats.attritionRate - 5))}`,
      },
    });
  }

  patterns.sort((a, b) => b.magnitude - a.magnitude);

  const selectedPatterns = patterns.slice(0, 3);

  // Ensure we always have 3 unique, data-grounded insights
  const insights: string[] = selectedPatterns.map((p) => p.text);
  const fallbackPool: string[] = [];

  if (topReason && kpis.exits > 0) {
    fallbackPool.push(
      `Primary stated exit factor: ${topReason.reason} accounts for ${formatPct(topReason.share)} of exits (${formatNum(topReason.count)} employees) in the current selection.`
    );
  }
  if (hpStats.totalHighPerformers > 0 && !selectedPatterns.some((p) => p.key === 'highPerf')) {
    fallbackPool.push(
      `High-performer retention: ${formatNum(hpStats.exits)} of ${formatNum(hpStats.totalHighPerformers)} strong performers (ratings 4–5) departed (${formatPct(hpStats.attritionRate)}).`
    );
  }
  if (kpis.exits > 0) {
    fallbackPool.push(
      `Voluntary departure mix: ${formatPct(kpis.voluntaryShare)} of exits are voluntary (${formatNum(kpis.voluntaryExits)} of ${formatNum(kpis.exits)}), highlighting the value of proactive team-level retention initiatives.`
    );
  } else {
    fallbackPool.push(
      `Strong current retention: all ${formatNum(kpis.headcount)} employees in this selection remained active during the observed period (0.0% attrition vs. ${formatPct(compKpis.attritionRate)} company-wide).`
    );
    fallbackPool.push(
      `Benchmarking opportunity: practices in this retained group (workload balance, manager support, and career progression) can be reviewed as internal benchmarks for higher-attrition cohorts.`
    );
  }
  fallbackPool.push(
    `Interpretation guard: these patterns reflect cohort-level statistical associations and should guide team-wide improvements rather than individual decisions.`
  );

  for (const candidate of fallbackPool) {
    if (insights.length >= 3) break;
    if (!insights.includes(candidate)) {
      insights.push(candidate);
    }
  }

  const actions: RecommendedAction[] = selectedPatterns.map((p, idx) => ({
    priority: idx + 1,
    ...p.action,
  }));

  const defaultSupplementalActions: Omit<RecommendedAction, 'priority'>[] = [
    {
      title: 'Institutionalize structured exit and stay-interview themes',
      rationale: 'Aggregating quarterly stay-interview feedback at the team level surfaces emerging retention risks early.',
      owner: 'HR Business Partners',
      timeline: 'Next 45 days',
      successMetric: 'Quarterly theme readout delivered to every function head',
    },
    {
      title: 'Review compensation and career-growth alignment annually',
      rationale: 'Benchmarking pay bands and promotion velocity keeps high-demand skills aligned with market expectations.',
      owner: 'Total Rewards & Talent Management',
      timeline: 'Next 90 days',
      successMetric: 'Reduce compensation & growth exit reason share by 15%',
    },
    {
      title: 'Expand manager capability workshops on workload and feedback',
      rationale: 'Consistent people-management practices strengthen team engagement across departments and work modes.',
      owner: 'Learning & Development',
      timeline: '60–120 days',
      successMetric: '≥ 85% manager participation and improved team pulse scores',
    },
  ];

  let supIdx = 0;
  while (actions.length < 3 && supIdx < defaultSupplementalActions.length) {
    actions.push({
      priority: actions.length + 1,
      ...defaultSupplementalActions[supIdx],
    });
    supIdx += 1;
  }

  // Monthly KPIs to track progress
  const targetRate = Math.max(8, kpis.attritionRate - 4);
  const monthlyKpis: MonthlyKpiTarget[] = [
    {
      name: 'Rolling 12-Month Voluntary Attrition Rate',
      target:
        kpis.exits > 0
          ? `Reduce from ${formatPct((kpis.voluntaryExits / Math.max(1, kpis.headcount)) * 100)} toward ${formatPct(Math.max(8, (kpis.voluntaryExits / Math.max(1, kpis.headcount)) * 100 - 4))} within 2 quarters`
          : `Maintain voluntary attrition below ${formatPct(Math.max(8, compKpis.attritionRate - 6))} across upcoming quarters`,
      cadence: 'Tracked monthly by department & level',
    },
    {
      name: 'High-Performer (Rating 4–5) Retention Rate',
      target: `Lift from ${formatPct(100 - hpStats.attritionRate)} to ≥ ${formatPct(Math.min(95, 100 - hpStats.attritionRate + 5))}`,
      cadence: 'Tracked monthly by HRBP & Business Heads',
    },
    {
      name:
        otYes && otNo && otYes.attritionRate - otNo.attritionRate > 5
          ? 'Overtime Incidence & Team Pulse Satisfaction (4–5 Share)'
          : 'Quarterly Team Engagement & Promotion Velocity',
      target:
        otYes && otNo && otYes.attritionRate - otNo.attritionRate > 5
          ? `Lower overtime share below ${formatPct(Math.max(15, (otYes.headcount / Math.max(1, kpis.headcount)) * 100 - 8))} and cut overall attrition toward ${formatPct(targetRate)}`
          : `Improve 4–5 satisfaction share by +8 pp and sustain overall attrition below ${formatPct(targetRate)}`,
      cadence: 'Tracked monthly via HRIS & pulse survey',
    },
  ];

  // Build 5 Business Questions dynamically following active filters
  const top3Depts = deptRates
    .slice(0, 3)
    .map((d) => `${d.label} (${formatPct(d.attritionRate)}, ${d.exits}/${d.headcount})`)
    .join('; ');
  const top2Levels = levelByRate
    .slice(0, 2)
    .map((l) => `${l.label} (${formatPct(l.attritionRate)}, ${l.exits}/${l.headcount})`)
    .join('; ');
  const top2Locs = locRates
    .slice(0, 2)
    .map((l) => `${l.label} (${formatPct(l.attritionRate)}, ${l.exits}/${l.headcount})`)
    .join('; ');

  const lowWlb = combinedRate(wlbRates.filter((r) => r.label.startsWith('1') || r.label === '2'));
  const highWlb = combinedRate(wlbRates.filter((r) => r.label === '4' || r.label.startsWith('5')));

  const q3Details: string[] = [];
  if (otYes && otNo && otYes.headcount > 0 && otNo.headcount > 0) {
    q3Details.push(
      `Overtime: employees working overtime show ${formatPct(otYes.attritionRate)} attrition (${otYes.exits}/${otYes.headcount}) vs. ${formatPct(otNo.attritionRate)} without overtime (${otNo.exits}/${otNo.headcount}) — a ${otYes.attritionRate - otNo.attritionRate >= 0 ? '+' : ''}${(otYes.attritionRate - otNo.attritionRate).toFixed(1)} pp association.`
    );
  }
  if (lowSat.headcount > 0 && highSat.headcount > 0) {
    q3Details.push(
      `Job Satisfaction: ratings 1–2 are associated with ${formatPct(lowSat.rate)} attrition vs. ${formatPct(highSat.rate)} for ratings 4–5.`
    );
  }
  if (lowMgr.headcount > 0 && highMgr.headcount > 0) {
    q3Details.push(
      `Manager Rating: ratings 1–2 are associated with ${formatPct(lowMgr.rate)} attrition vs. ${formatPct(highMgr.rate)} for ratings 4–5.`
    );
  }
  if (lowWlb.headcount > 0 && highWlb.headcount > 0) {
    q3Details.push(
      `Work-Life Balance: ratings 1–2 are associated with ${formatPct(lowWlb.rate)} attrition vs. ${formatPct(highWlb.rate)} for ratings 4–5.`
    );
  }
  if (q1Pay && q4Pay && q1Pay.headcount > 0 && q4Pay.headcount > 0) {
    q3Details.push(
      `Pay Quartiles: lowest quartile ${q1Pay.label} has ${formatPct(q1Pay.attritionRate)} attrition vs. ${formatPct(q4Pay.attritionRate)} in the top quartile ${q4Pay.label}.`
    );
  }
  if (earlyTenure.headcount > 0 && longTenure.headcount > 0) {
    q3Details.push(
      `Tenure: employees under 3 years show ${formatPct(earlyTenure.rate)} attrition vs. ${formatPct(longTenure.rate)} for those with 5+ years.`
    );
  }
  if (longPromo && recentPromo && longPromo.headcount > 0 && recentPromo.headcount > 0) {
    q3Details.push(
      `Promotion Gap: 3+ years since promotion is associated with ${formatPct(longPromo.attritionRate)} attrition vs. ${formatPct(recentPromo.attritionRate)} for 0–1 year.`
    );
  }

  const hpReasonList = hpStats.topReasons
    .slice(0, 3)
    .map((r) => `${r.reason} (${r.count} exits, ${formatPct(r.share)})`)
    .join('; ');

  const involShare = kpis.exits > 0 ? (kpis.involuntaryExits / kpis.exits) * 100 : 0;

  const questions: BusinessQuestionItem[] = [
    {
      id: 'q1',
      number: 'Q1',
      question: 'What is our overall attrition rate and voluntary share of exits?',
      summary:
        kpis.exits > 0
          ? `${formatPct(kpis.attritionRate)} attrition (${formatNum(kpis.exits)} exits from ${formatNum(kpis.headcount)} employees), with ${formatPct(kpis.voluntaryShare)} voluntary.`
          : `0.0% attrition (0 exits from ${formatNum(kpis.headcount)} employees) in the current selection.`,
      details: [
        `In ${scopeLabel.toLowerCase()}, ${formatNum(kpis.exits)} out of ${formatNum(kpis.headcount)} employees departed, resulting in a ${formatPct(kpis.attritionRate)} attrition rate${isFiltered ? ` (${diffVsCompany >= 0 ? '+' : ''}${diffVsCompany.toFixed(1)} pp vs. the ${formatPct(compKpis.attritionRate)} company-wide rate)` : ''}.`,
        kpis.exits > 0
          ? `Voluntary exits account for ${formatNum(kpis.voluntaryExits)} departures (${formatPct(kpis.voluntaryShare)} of exits${isFiltered ? `, ${volDiffVsCompany >= 0 ? '+' : ''}${volDiffVsCompany.toFixed(1)} pp vs. company-wide ${formatPct(compKpis.voluntaryShare)}` : ''}), while involuntary exits account for ${formatNum(kpis.involuntaryExits)} (${formatPct(involShare)}).`
          : `There are 0 voluntary and 0 involuntary exits in this selection (company-wide voluntary share is ${formatPct(compKpis.voluntaryShare)}).`,
        topReason
          ? `The leading stated exit reasons are ${topReason.reason} (${formatPct(topReason.share)})${secondReason ? ` and ${secondReason.reason} (${formatPct(secondReason.share)})` : ''}.`
          : 'No exit reasons recorded in this selection.',
      ],
    },
    {
      id: 'q2',
      number: 'Q2',
      question: 'Which departments, job levels, and locations have the highest attrition?',
      summary: `${topDept ? `${topDept.label} (${formatPct(topDept.attritionRate)})` : 'N/A'} leads departments; ${topLevel ? `${topLevel.label} (${formatPct(topLevel.attritionRate)})` : 'N/A'} leads job levels; ${topLoc ? `${topLoc.label} (${formatPct(topLoc.attritionRate)})` : 'N/A'} leads locations.`,
      details: [
        `Highest-attrition departments: ${top3Depts || 'Single department selected'}.`,
        `Highest-attrition job levels: ${top2Levels || 'Single job level selected'}.`,
        `Highest-attrition locations: ${top2Locs || 'Single location selected'}.`,
      ],
    },
    {
      id: 'q3',
      number: 'Q3',
      question: 'How do overtime, satisfaction, manager rating, pay, tenure, and promotion gap relate to attrition?',
      summary:
        selectedPatterns[0]
          ? selectedPatterns[0].text
          : 'Review the association breakdown below across all six workplace drivers.',
      details:
        q3Details.length > 0
          ? [
              ...q3Details,
              'Note: these figures represent statistical associations in synthetic data and do not prove causation.',
            ]
          : ['Not enough subgroup variation under the current filters to compare drivers.'],
    },
    {
      id: 'q4',
      number: 'Q4',
      question: 'Are strong performers (rating 4–5) leaving, and why?',
      summary:
        hpStats.exits > 0
          ? `${formatNum(hpStats.exits)} of ${formatNum(hpStats.totalHighPerformers)} high performers left (${formatPct(hpStats.attritionRate)} rate, ${formatPct(hpStats.voluntaryShare)} voluntary).`
          : `0 of ${formatNum(hpStats.totalHighPerformers)} high performers (rating 4–5) left in this selection.`,
      details: [
        `Among ${formatNum(hpStats.totalHighPerformers)} employees rated 4 or 5 on performance, ${formatNum(hpStats.exits)} exited—an attrition rate of ${formatPct(hpStats.attritionRate)} compared with ${formatPct(kpis.attritionRate)} for the overall selection.`,
        hpStats.exits > 0
          ? `${formatNum(hpStats.voluntaryExits)} of those ${formatNum(hpStats.exits)} high-performer departures were voluntary (${formatPct(hpStats.voluntaryShare)}), representing high-impact regrettable turnover.`
          : 'No regrettable high-performer departures occurred in this cohort.',
        hpReasonList
          ? `Top exit reasons among departing high performers: ${hpReasonList}.`
          : 'No high-performer exits recorded in the current selection.',
      ],
    },
    {
      id: 'q5',
      number: 'Q5',
      question: 'What are the top three recommended actions and how is success measured?',
      summary: actions.map((a) => `${a.priority}. ${a.title}`).join(' · '),
      details: [
        ...actions.map(
          (a) =>
            `Priority ${a.priority} — ${a.title} (Owner: ${a.owner} | Timeline: ${a.timeline}): ${a.rationale} Success metric: ${a.successMetric}.`
        ),
        `Monthly tracking KPIs: ${monthlyKpis.map((k) => `${k.name} (${k.target})`).join('; ')}.`,
      ],
    },
  ];

  return {
    story: {
      headline,
      context,
      insights,
      actions,
      monthlyKpis,
      sampleTooSmall: false,
    },
    questions,
  };
}
