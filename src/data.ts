import type { EmployeeRecord } from './types';

/**
 * Deterministic seeded PRNG (Mulberry32) so the embedded 1,200-record dataset
 * is 100% reproducible on every load and satisfies all exact benchmark totals.
 */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted<T>(rng: () => number, items: readonly [T, number][]): T {
  const total = items.reduce((sum, [, w]) => sum + w, 0);
  let r = rng() * total;
  for (const [val, w] of items) {
    r -= w;
    if (r <= 0) return val;
  }
  return items[items.length - 1][0];
}

function shuffleInPlace<T>(arr: T[], rng: () => number): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

interface DeptSpec {
  name: string;
  headcount: number;
  exits: number;
  baseCtc: number;
  overtimeWeightExit: number;
  overtimeWeightStay: number;
}

/**
 * Exact stratified department counts summing to:
 * - Total headcount: 1,200
 * - Total exits: 317 (26.4%)
 * - Voluntary exits: 278 (87.7% of exits), Involuntary: 39
 * - Department rates:
 *     Customer Support: 69 / 189 = 36.5%
 *     Sales:            83 / 254 = 32.7%
 *     HR:               22 / 82  = 26.8%
 *     Operations:       47 / 183 = 25.7%
 *     Marketing:        30 / 130 = 23.1%
 *     Finance:          22 / 112 = 19.6%
 *     Technology:       44 / 250 = 17.6%
 * - Overtime rates:
 *     Yes: 137 / 362 = 37.8%
 *     No:  180 / 838 = 21.5%
 */
const DEPT_SPECS: readonly DeptSpec[] = [
  { name: 'Customer Support', headcount: 189, exits: 69, baseCtc: 7.2, overtimeWeightExit: 0.56, overtimeWeightStay: 0.30 },
  { name: 'Sales', headcount: 254, exits: 83, baseCtc: 11.4, overtimeWeightExit: 0.50, overtimeWeightStay: 0.28 },
  { name: 'HR', headcount: 82, exits: 22, baseCtc: 9.8, overtimeWeightExit: 0.36, overtimeWeightStay: 0.20 },
  { name: 'Operations', headcount: 183, exits: 47, baseCtc: 9.4, overtimeWeightExit: 0.45, overtimeWeightStay: 0.28 },
  { name: 'Marketing', headcount: 130, exits: 30, baseCtc: 11.2, overtimeWeightExit: 0.37, overtimeWeightStay: 0.22 },
  { name: 'Finance', headcount: 112, exits: 22, baseCtc: 13.5, overtimeWeightExit: 0.32, overtimeWeightStay: 0.24 },
  { name: 'Technology', headcount: 250, exits: 44, baseCtc: 16.8, overtimeWeightExit: 0.30, overtimeWeightStay: 0.23 },
];

const LEVEL_MULTIPLIER: Record<string, number> = {
  'Entry / Associate': 0.65,
  'Mid-Level': 1.0,
  Senior: 1.48,
  Manager: 2.05,
  Director: 3.1,
};

const FY_MONTHS: readonly { year: number; month: number; days: number; weight: number }[] = [
  { year: 2025, month: 4, days: 30, weight: 0.095 },
  { year: 2025, month: 5, days: 31, weight: 0.115 },
  { year: 2025, month: 6, days: 30, weight: 0.105 },
  { year: 2025, month: 7, days: 31, weight: 0.082 },
  { year: 2025, month: 8, days: 31, weight: 0.075 },
  { year: 2025, month: 9, days: 30, weight: 0.072 },
  { year: 2025, month: 10, days: 31, weight: 0.068 },
  { year: 2025, month: 11, days: 30, weight: 0.065 },
  { year: 2025, month: 12, days: 31, weight: 0.068 },
  { year: 2026, month: 1, days: 31, weight: 0.088 },
  { year: 2026, month: 2, days: 28, weight: 0.085 },
  { year: 2026, month: 3, days: 31, weight: 0.082 },
];

function buildEmbeddedDataset(): EmployeeRecord[] {
  const rng = createRng(20250401);

  interface Slot {
    dept: DeptSpec;
    attrition: 'Yes' | 'No';
    overtime: 'Yes' | 'No';
    exitType: 'Voluntary' | 'Involuntary' | '';
  }

  const exitSlots: Slot[] = [];
  const staySlots: Slot[] = [];

  for (const dept of DEPT_SPECS) {
    for (let i = 0; i < dept.exits; i++) {
      exitSlots.push({ dept, attrition: 'Yes', overtime: 'No', exitType: 'Voluntary' });
    }
    for (let i = 0; i < dept.headcount - dept.exits; i++) {
      staySlots.push({ dept, attrition: 'No', overtime: 'No', exitType: '' });
    }
  }

  // Assign exact 278 Voluntary and 39 Involuntary exits (total 317)
  const exitIndices = exitSlots.map((_, idx) => idx);
  shuffleInPlace(exitIndices, rng);
  for (let i = 0; i < 39; i++) {
    exitSlots[exitIndices[i]].exitType = 'Involuntary';
  }

  // Assign exact 137 Overtime=Yes among 317 exits (weighted by dept overtime propensity)
  const exitScores = exitSlots.map((slot, idx) => ({
    idx,
    score: slot.dept.overtimeWeightExit + rng() * 0.65,
  }));
  exitScores.sort((a, b) => b.score - a.score);
  for (let i = 0; i < 137; i++) {
    exitSlots[exitScores[i].idx].overtime = 'Yes';
  }

  // Assign exact 225 Overtime=Yes among 883 active employees (total OT Yes = 362 -> 137/362 = 37.8%; OT No = 838 -> 180/838 = 21.5%)
  const stayScores = staySlots.map((slot, idx) => ({
    idx,
    score: slot.dept.overtimeWeightStay + rng() * 0.72,
  }));
  stayScores.sort((a, b) => b.score - a.score);
  for (let i = 0; i < 225; i++) {
    staySlots[stayScores[i].idx].overtime = 'Yes';
  }

  const allSlots: Slot[] = [...exitSlots, ...staySlots];
  shuffleInPlace(allSlots, rng);

  const records: EmployeeRecord[] = allSlots.map((slot, index) => {
    const isExit = slot.attrition === 'Yes';
    const isVoluntary = slot.exitType === 'Voluntary';
    const isOt = slot.overtime === 'Yes';

    // Job Level — Entry & Mid-Level show higher attrition association
    const jobLevel = isExit
      ? pickWeighted(rng, [
          ['Entry / Associate', 0.36],
          ['Mid-Level', 0.37],
          ['Senior', 0.17],
          ['Manager', 0.08],
          ['Director', 0.02],
        ])
      : pickWeighted(rng, [
          ['Entry / Associate', 0.24],
          ['Mid-Level', 0.33],
          ['Senior', 0.24],
          ['Manager', 0.13],
          ['Director', 0.06],
        ]);

    // Location — Bengaluru & Gurugram show elevated attrition association
    const location = isExit
      ? pickWeighted(rng, [
          ['Bengaluru', 0.30],
          ['Gurugram', 0.22],
          ['Mumbai', 0.18],
          ['Hyderabad', 0.13],
          ['Pune', 0.10],
          ['Chennai', 0.07],
        ])
      : pickWeighted(rng, [
          ['Bengaluru', 0.22],
          ['Gurugram', 0.15],
          ['Mumbai', 0.17],
          ['Hyderabad', 0.17],
          ['Pune', 0.16],
          ['Chennai', 0.13],
        ]);

    // Work Mode — On-site associated with higher attrition than Remote/Hybrid
    const workMode = isExit
      ? pickWeighted(rng, [
          ['On-site', 0.51],
          ['Hybrid', 0.34],
          ['Remote', 0.15],
        ])
      : pickWeighted(rng, [
          ['On-site', 0.35],
          ['Hybrid', 0.43],
          ['Remote', 0.22],
        ]);

    // Balanced demographic fields (not used for scoring or individual actions)
    const gender = pickWeighted(rng, [
      ['Female', 0.44],
      ['Male', 0.54],
      ['Non-Binary', 0.02],
    ]);

    const levelBaseAge: Record<string, number> = {
      'Entry / Associate': 24,
      'Mid-Level': 29,
      Senior: 34,
      Manager: 38,
      Director: 44,
    };
    const age = Math.max(
      22,
      Math.min(58, Math.round(levelBaseAge[jobLevel] + (rng() - 0.4) * 8))
    );

    // Tenure_Years — early tenure (<1 and 1-3) associated with higher attrition
    let tenureRaw: number;
    if (isExit) {
      const band = pickWeighted(rng, [
        ['lt1', 0.29],
        ['1to3', 0.43],
        ['3to5', 0.18],
        ['5plus', 0.10],
      ]);
      if (band === 'lt1') tenureRaw = 0.2 + rng() * 0.78;
      else if (band === '1to3') tenureRaw = 1.0 + rng() * 1.95;
      else if (band === '3to5') tenureRaw = 3.0 + rng() * 1.95;
      else tenureRaw = 5.0 + rng() * 5.2;
    } else {
      const band = pickWeighted(rng, [
        ['lt1', 0.14],
        ['1to3', 0.31],
        ['3to5', 0.28],
        ['5plus', 0.27],
      ]);
      if (band === 'lt1') tenureRaw = 0.25 + rng() * 0.72;
      else if (band === '1to3') tenureRaw = 1.0 + rng() * 1.95;
      else if (band === '3to5') tenureRaw = 3.0 + rng() * 1.95;
      else tenureRaw = 5.0 + rng() * 7.5;
    }
    const tenureYears = Math.round(tenureRaw * 10) / 10;

    // Annual_CTC_Lakh — lower pay relative to peers associated with higher attrition
    const payFactor = isExit ? 0.84 + rng() * 0.34 : 0.94 + rng() * 0.40;
    const annualCtc =
      Math.round(slot.dept.baseCtc * LEVEL_MULTIPLIER[jobLevel] * payFactor * 10) / 10;

    // Commute_Minutes — 0 for remote, longer commutes for On-site exits
    const commuteMinutes =
      workMode === 'Remote'
        ? 0
        : Math.round(
            (isExit ? 36 : 26) + rng() * (workMode === 'On-site' ? 44 : 34)
          );

    // Job_Satisfaction (1-5) — lower satisfaction strongly associated with attrition
    const jobSatisfaction = isExit
      ? pickWeighted(rng, [
          [1, 0.24],
          [2, 0.34],
          [3, 0.23],
          [4, 0.13],
          [5, 0.06],
        ])
      : pickWeighted(rng, [
          [1, 0.06],
          [2, 0.14],
          [3, 0.30],
          [4, 0.33],
          [5, 0.17],
        ]);

    // Work_Life_Balance (1-5) — strongly tied to Overtime + attrition
    const workLifeBalance = isExit
      ? pickWeighted(
          rng,
          isOt
            ? [
                [1, 0.34],
                [2, 0.36],
                [3, 0.20],
                [4, 0.08],
                [5, 0.02],
              ]
            : [
                [1, 0.14],
                [2, 0.28],
                [3, 0.32],
                [4, 0.18],
                [5, 0.08],
              ]
        )
      : pickWeighted(
          rng,
          isOt
            ? [
                [1, 0.14],
                [2, 0.26],
                [3, 0.34],
                [4, 0.20],
                [5, 0.06],
              ]
            : [
                [1, 0.05],
                [2, 0.13],
                [3, 0.31],
                [4, 0.34],
                [5, 0.17],
              ]
        );

    // Manager_Rating (1-5) — low manager rating associated with elevated attrition
    const managerRating = isExit
      ? pickWeighted(rng, [
          [1, 0.21],
          [2, 0.31],
          [3, 0.26],
          [4, 0.15],
          [5, 0.07],
        ])
      : pickWeighted(rng, [
          [1, 0.05],
          [2, 0.13],
          [3, 0.31],
          [4, 0.34],
          [5, 0.17],
        ]);

    // Performance_Rating (1-5) — Involuntary exits skew lower; Voluntary exits include significant high performers (4-5)
    let performanceRating: number;
    if (isExit && !isVoluntary) {
      performanceRating = pickWeighted(rng, [
        [1, 0.34],
        [2, 0.44],
        [3, 0.17],
        [4, 0.04],
        [5, 0.01],
      ]);
    } else if (isExit && isVoluntary) {
      performanceRating = pickWeighted(rng, [
        [1, 0.03],
        [2, 0.12],
        [3, 0.43],
        [4, 0.29],
        [5, 0.13],
      ]);
    } else {
      performanceRating = pickWeighted(rng, [
        [1, 0.03],
        [2, 0.11],
        [3, 0.46],
        [4, 0.28],
        [5, 0.12],
      ]);
    }

    // Years_Since_Promotion — longer promotion gap associated with higher attrition
    let promoGapRaw: number;
    if (isExit) {
      const band = pickWeighted(rng, [
        ['0-1', 0.17],
        ['1-2', 0.24],
        ['2-3', 0.27],
        ['3+', 0.32],
      ]);
      if (band === '0-1') promoGapRaw = rng() * 0.95;
      else if (band === '1-2') promoGapRaw = 1.0 + rng() * 0.95;
      else if (band === '2-3') promoGapRaw = 2.0 + rng() * 0.95;
      else promoGapRaw = 3.0 + rng() * 2.8;
    } else {
      const band = pickWeighted(rng, [
        ['0-1', 0.33],
        ['1-2', 0.31],
        ['2-3', 0.21],
        ['3+', 0.15],
      ]);
      if (band === '0-1') promoGapRaw = rng() * 0.95;
      else if (band === '1-2') promoGapRaw = 1.0 + rng() * 0.95;
      else if (band === '2-3') promoGapRaw = 2.0 + rng() * 0.95;
      else promoGapRaw = 3.0 + rng() * 2.4;
    }
    const yearsSincePromotion =
      Math.round(Math.min(promoGapRaw, Math.max(tenureYears, promoGapRaw * 0.85)) * 10) / 10;

    // Training_Hours
    const trainingHours = Math.round((isExit ? 12 : 24) + rng() * (isExit ? 26 : 36));

    // Exit Date & Reason (strictly blank for active employees)
    let exitDate = '';
    let exitReason = '';
    if (isExit) {
      const monthInfo = pickWeighted(
        rng,
        FY_MONTHS.map((m) => [m, m.weight] as const)
      );
      const day = Math.floor(rng() * monthInfo.days) + 1;
      const mm = String(monthInfo.month).padStart(2, '0');
      const dd = String(day).padStart(2, '0');
      exitDate = `${monthInfo.year}-${mm}-${dd}`;

      if (isVoluntary) {
        if (performanceRating >= 4) {
          exitReason = pickWeighted(rng, [
            ['Career Growth & Promotion', 0.32],
            ['Compensation & Benefits', 0.28],
            ['Work-Life Balance & Burnout', isOt ? 0.22 : 0.12],
            ['Manager & Team Culture', managerRating <= 2 ? 0.18 : 0.08],
            ['Better External Offer', 0.12],
            ['Relocation / Personal', 0.05],
          ]);
        } else if (isOt && workLifeBalance <= 2) {
          exitReason = pickWeighted(rng, [
            ['Work-Life Balance & Burnout', 0.38],
            ['Compensation & Benefits', 0.22],
            ['Manager & Team Culture', 0.16],
            ['Career Growth & Promotion', 0.14],
            ['Better External Offer', 0.06],
            ['Relocation / Personal', 0.04],
          ]);
        } else if (managerRating <= 2) {
          exitReason = pickWeighted(rng, [
            ['Manager & Team Culture', 0.34],
            ['Career Growth & Promotion', 0.22],
            ['Compensation & Benefits', 0.20],
            ['Work-Life Balance & Burnout', 0.12],
            ['Better External Offer', 0.07],
            ['Relocation / Personal', 0.05],
          ]);
        } else {
          exitReason = pickWeighted(rng, [
            ['Compensation & Benefits', 0.29],
            ['Career Growth & Promotion', 0.24],
            ['Work-Life Balance & Burnout', 0.17],
            ['Better External Offer', 0.13],
            ['Manager & Team Culture', 0.10],
            ['Relocation / Personal', 0.07],
          ]);
        }
      } else {
        exitReason = pickWeighted(rng, [
          ['Performance Termination', 0.56],
          ['Role Restructuring', 0.31],
          ['Policy Violation', 0.13],
        ]);
      }
    }

    return {
      Employee_ID: `EMP-${String(1001 + index).padStart(4, '0')}`,
      Department: slot.dept.name,
      Job_Level: jobLevel,
      Location: location,
      Gender: gender,
      Age: age,
      Tenure_Years: tenureYears,
      Annual_CTC_Lakh: annualCtc,
      Work_Mode: workMode,
      Commute_Minutes: commuteMinutes,
      Overtime: slot.overtime,
      Job_Satisfaction: jobSatisfaction,
      Work_Life_Balance: workLifeBalance,
      Manager_Rating: managerRating,
      Performance_Rating: performanceRating,
      Years_Since_Promotion: yearsSincePromotion,
      Training_Hours: trainingHours,
      Attrition: slot.attrition,
      Exit_Date: exitDate,
      Exit_Type: slot.exitType,
      Exit_Reason: exitReason,
    };
  });

  return records;
}

export const SAMPLE_DATASET: EmployeeRecord[] = buildEmbeddedDataset();
