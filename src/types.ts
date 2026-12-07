export interface EmployeeRecord {
  Employee_ID: string;
  Department: string;
  Job_Level: string;
  Location: string;
  Gender: string;
  Age: number;
  Tenure_Years: number;
  Annual_CTC_Lakh: number;
  Work_Mode: string;
  Commute_Minutes: number;
  Overtime: 'Yes' | 'No';
  Job_Satisfaction: number;
  Work_Life_Balance: number;
  Manager_Rating: number;
  Performance_Rating: number;
  Years_Since_Promotion: number;
  Training_Hours: number;
  Attrition: 'Yes' | 'No';
  Exit_Date: string;
  Exit_Type: 'Voluntary' | 'Involuntary' | '';
  Exit_Reason: string;
}

export const REQUIRED_COLUMNS: readonly (keyof EmployeeRecord)[] = [
  'Employee_ID',
  'Department',
  'Job_Level',
  'Location',
  'Gender',
  'Age',
  'Tenure_Years',
  'Annual_CTC_Lakh',
  'Work_Mode',
  'Commute_Minutes',
  'Overtime',
  'Job_Satisfaction',
  'Work_Life_Balance',
  'Manager_Rating',
  'Performance_Rating',
  'Years_Since_Promotion',
  'Training_Hours',
  'Attrition',
  'Exit_Date',
  'Exit_Type',
  'Exit_Reason',
] as const;

export interface FilterState {
  department: string;
  jobLevel: string;
  location: string;
  workMode: string;
  overtime: string;
}

export const DEFAULT_FILTERS: FilterState = {
  department: 'All',
  jobLevel: 'All',
  location: 'All',
  workMode: 'All',
  overtime: 'All',
};

export interface KpiMetrics {
  headcount: number;
  exits: number;
  attritionRate: number;
  voluntaryExits: number;
  involuntaryExits: number;
  voluntaryShare: number;
  avgTenureLeavers: number | null;
  highPerformerTotal: number;
  highPerformerExits: number;
  highPerformerAttritionRate: number;
  highPerformerVoluntaryExits: number;
}

export interface CategoryRate {
  label: string;
  headcount: number;
  exits: number;
  attritionRate: number;
  voluntaryExits: number;
}

export interface ExitReasonItem {
  reason: string;
  count: number;
  share: number;
  voluntaryCount: number;
  involuntaryCount: number;
}

export interface MonthlyExitPoint {
  monthKey: string;
  label: string;
  exits: number;
  voluntary: number;
  involuntary: number;
}

export type DriverKey =
  | 'Job_Satisfaction'
  | 'Manager_Rating'
  | 'Work_Life_Balance'
  | 'Tenure_Band'
  | 'Pay_Quartile'
  | 'Promotion_Gap';

export interface HighPerformerStats {
  totalHighPerformers: number;
  exits: number;
  attritionRate: number;
  voluntaryExits: number;
  voluntaryShare: number;
  topReasons: { reason: string; count: number; share: number }[];
}

export interface RecommendedAction {
  priority: number;
  title: string;
  rationale: string;
  owner: string;
  timeline: string;
  successMetric: string;
}

export interface MonthlyKpiTarget {
  name: string;
  target: string;
  cadence: string;
}

export interface StoryData {
  headline: string;
  context: string;
  insights: string[];
  actions: RecommendedAction[];
  monthlyKpis: MonthlyKpiTarget[];
  sampleTooSmall: boolean;
}

export interface BusinessQuestionItem {
  id: string;
  number: string;
  question: string;
  summary: string;
  details: string[];
}
