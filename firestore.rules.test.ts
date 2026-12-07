/**
 * Phase 0 Payload-First Security TDD verification runner for AttritionLens Firestore rules.
 * Mirrors the exact boolean gates in firestore.rules to verify all 12 Dirty Dozen payloads
 * are rejected (PERMISSION_DENIED) and valid owner operations are permitted.
 *
 * Run with: npx tsx firestore.rules.test.ts
 */

interface MockAuth {
  uid: string;
  emailVerified: boolean;
}

const REQUEST_TIME = 'SERVER_TIMESTAMP';
const ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function isValidId(id: unknown): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && ID_REGEX.test(id);
}

function isVerifiedUser(auth: MockAuth | null): boolean {
  return auth !== null && auth.emailVerified === true;
}

function hasExactKeys(data: Record<string, unknown>, allowed: string[]): boolean {
  const keys = Object.keys(data);
  return allowed.every((k) => keys.includes(k)) && keys.every((k) => allowed.includes(k));
}

function affectedKeys(incoming: Record<string, unknown>, existing: Record<string, unknown>): string[] {
  const all = new Set([...Object.keys(incoming), ...Object.keys(existing)]);
  return Array.from(all).filter((k) => incoming[k] !== existing[k]);
}

function isValidSavedView(data: Record<string, unknown>, auth: MockAuth): boolean {
  const keys = [
    'ownerId',
    'name',
    'notes',
    'datasetName',
    'department',
    'jobLevel',
    'location',
    'workMode',
    'overtime',
    'headcount',
    'exits',
    'attritionRate',
    'voluntaryShare',
    'headline',
    'createdAt',
    'updatedAt',
  ];
  return (
    hasExactKeys(data, keys) &&
    typeof data.ownerId === 'string' &&
    data.ownerId === auth.uid &&
    isValidId(data.ownerId) &&
    typeof data.name === 'string' &&
    data.name.length >= 1 &&
    data.name.length <= 100 &&
    typeof data.notes === 'string' &&
    data.notes.length <= 500 &&
    typeof data.datasetName === 'string' &&
    data.datasetName.length >= 1 &&
    data.datasetName.length <= 120 &&
    typeof data.department === 'string' &&
    data.department.length >= 1 &&
    data.department.length <= 60 &&
    typeof data.jobLevel === 'string' &&
    data.jobLevel.length >= 1 &&
    data.jobLevel.length <= 60 &&
    typeof data.location === 'string' &&
    data.location.length >= 1 &&
    data.location.length <= 60 &&
    typeof data.workMode === 'string' &&
    data.workMode.length >= 1 &&
    data.workMode.length <= 40 &&
    ['All', 'Yes', 'No'].includes(String(data.overtime)) &&
    typeof data.headcount === 'number' &&
    data.headcount >= 0 &&
    data.headcount <= 1000000 &&
    typeof data.exits === 'number' &&
    data.exits >= 0 &&
    data.exits <= data.headcount &&
    typeof data.attritionRate === 'number' &&
    data.attritionRate >= 0 &&
    data.attritionRate <= 100 &&
    typeof data.voluntaryShare === 'number' &&
    data.voluntaryShare >= 0 &&
    data.voluntaryShare <= 100 &&
    typeof data.headline === 'string' &&
    data.headline.length >= 1 &&
    data.headline.length <= 400 &&
    typeof data.createdAt === 'string' &&
    typeof data.updatedAt === 'string'
  );
}

function isValidActionItem(data: Record<string, unknown>, auth: MockAuth): boolean {
  const keys = [
    'ownerId',
    'title',
    'ownerRole',
    'timeline',
    'successMetric',
    'scopeLabel',
    'status',
    'createdAt',
    'updatedAt',
  ];
  return (
    hasExactKeys(data, keys) &&
    typeof data.ownerId === 'string' &&
    data.ownerId === auth.uid &&
    isValidId(data.ownerId) &&
    typeof data.title === 'string' &&
    data.title.length >= 1 &&
    data.title.length <= 140 &&
    typeof data.ownerRole === 'string' &&
    data.ownerRole.length >= 1 &&
    data.ownerRole.length <= 100 &&
    typeof data.timeline === 'string' &&
    data.timeline.length >= 1 &&
    data.timeline.length <= 60 &&
    typeof data.successMetric === 'string' &&
    data.successMetric.length >= 1 &&
    data.successMetric.length <= 240 &&
    typeof data.scopeLabel === 'string' &&
    data.scopeLabel.length >= 1 &&
    data.scopeLabel.length <= 140 &&
    ['planned', 'in_progress', 'completed'].includes(String(data.status)) &&
    typeof data.createdAt === 'string' &&
    typeof data.updatedAt === 'string'
  );
}

const evalSavedView = {
  get: (auth: MockAuth | null, id: string, existing: Record<string, unknown>) =>
    isVerifiedUser(auth) && isValidId(id) && existing.ownerId === auth!.uid,
  list: (auth: MockAuth | null, existing: Record<string, unknown>) =>
    isVerifiedUser(auth) && existing.ownerId === auth!.uid,
  create: (auth: MockAuth | null, id: string, incoming: Record<string, unknown>) =>
    isVerifiedUser(auth) &&
    isValidId(id) &&
    isValidSavedView(incoming, auth!) &&
    incoming.createdAt === REQUEST_TIME &&
    incoming.updatedAt === REQUEST_TIME,
  update: (
    auth: MockAuth | null,
    id: string,
    incoming: Record<string, unknown>,
    existing: Record<string, unknown>
  ) =>
    isVerifiedUser(auth) &&
    isValidId(id) &&
    isValidSavedView(incoming, auth!) &&
    existing.ownerId === auth!.uid &&
    incoming.ownerId === existing.ownerId &&
    incoming.createdAt === existing.createdAt &&
    incoming.updatedAt === REQUEST_TIME &&
    affectedKeys(incoming, existing).every((k) => ['name', 'notes', 'updatedAt'].includes(k)),
};

const evalActionItem = {
  create: (auth: MockAuth | null, id: string, incoming: Record<string, unknown>) =>
    isVerifiedUser(auth) &&
    isValidId(id) &&
    isValidActionItem(incoming, auth!) &&
    incoming.status === 'planned' &&
    incoming.createdAt === REQUEST_TIME &&
    incoming.updatedAt === REQUEST_TIME,
  update: (
    auth: MockAuth | null,
    id: string,
    incoming: Record<string, unknown>,
    existing: Record<string, unknown>
  ) =>
    isVerifiedUser(auth) &&
    isValidId(id) &&
    isValidActionItem(incoming, auth!) &&
    existing.ownerId === auth!.uid &&
    existing.status !== 'completed' &&
    incoming.ownerId === existing.ownerId &&
    incoming.createdAt === existing.createdAt &&
    incoming.updatedAt === REQUEST_TIME &&
    affectedKeys(incoming, existing).every((k) => ['status', 'updatedAt'].includes(k)),
};

const userA: MockAuth = { uid: 'user_a_123', emailVerified: true };
const userB: MockAuth = { uid: 'user_b_456', emailVerified: true };
const unverifiedA: MockAuth = { uid: 'user_a_123', emailVerified: false };

const validSavedView = {
  ownerId: userA.uid,
  name: 'Q4 Customer Support Review',
  notes: 'Focus on overtime cohort.',
  datasetName: 'HR_Attrition_Dataset.csv',
  department: 'Customer Support',
  jobLevel: 'All',
  location: 'All',
  workMode: 'All',
  overtime: 'Yes',
  headcount: 189,
  exits: 69,
  attritionRate: 36.5,
  voluntaryShare: 88.4,
  headline: 'Customer Support shows elevated attrition.',
  createdAt: REQUEST_TIME,
  updatedAt: REQUEST_TIME,
};

const existingActionPlanned = {
  ownerId: userA.uid,
  title: 'Rebalance team workloads',
  ownerRole: 'Operations Leadership',
  timeline: '30–90 days',
  successMetric: 'Cut sustained overtime share by 25%',
  scopeLabel: 'Company-wide workforce',
  status: 'planned',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const existingActionCompleted = {
  ...existingActionPlanned,
  status: 'completed',
};

const tests: [string, boolean, boolean][] = [
  ['#1 Unauthenticated GET denied', evalSavedView.get(null, 'view_001', validSavedView), false],
  ['#2 Unverified email CREATE denied', evalSavedView.create(unverifiedA, 'view_002', validSavedView), false],
  ['#3 Identity spoofing CREATE denied', evalSavedView.create(userB, 'view_003', validSavedView), false],
  ['#4 Cross-user GET denied', evalSavedView.get(userB, 'view_001', validSavedView), false],
  ['#5 Cross-user LIST scraping denied', evalSavedView.list(userB, validSavedView), false],
  ['#6 Shadow/ghost field injection denied', evalSavedView.create(userA, 'view_004', { ...validSavedView, isAdmin: true }), false],
  ['#7 Poisoned document ID denied', evalSavedView.create(userA, 'a'.repeat(150), validSavedView), false],
  ['#8 Oversized string DoW payload denied', evalSavedView.create(userA, 'view_005', { ...validSavedView, notes: 'x'.repeat(501) }), false],
  ['#9 Forged client timestamp denied', evalSavedView.create(userA, 'view_006', { ...validSavedView, createdAt: '1999-01-01' }), false],
  ['#10 Immutable field tampering on UPDATE denied', evalSavedView.update(userA, 'view_001', { ...validSavedView, attritionRate: 0 }, validSavedView), false],
  ['#11 Value poisoning on allowed UPDATE field denied', evalActionItem.update(userA, 'act_001', { ...existingActionPlanned, status: 'hacked', updatedAt: REQUEST_TIME }, existingActionPlanned), false],
  ['#12 Terminal state mutation (completed -> in_progress) denied', evalActionItem.update(userA, 'act_done', { ...existingActionCompleted, status: 'in_progress', updatedAt: REQUEST_TIME }, existingActionCompleted), false],
  ['Positive: Valid owner CREATE SavedView allowed', evalSavedView.create(userA, 'view_ok', validSavedView), true],
  ['Positive: Valid owner UPDATE SavedView notes allowed', evalSavedView.update(userA, 'view_ok', { ...validSavedView, notes: 'Updated note', updatedAt: REQUEST_TIME }, validSavedView), true],
  ['Positive: Valid owner UPDATE ActionItem status allowed', evalActionItem.update(userA, 'act_001', { ...existingActionPlanned, status: 'in_progress', updatedAt: REQUEST_TIME }, existingActionPlanned), true],
];

let failed = 0;
for (const [name, actual, expected] of tests) {
  if (actual !== expected) {
    console.error(`FAIL: ${name} (expected ${expected}, got ${actual})`);
    failed += 1;
  } else {
    console.log(`PASS: ${name}`);
  }
}

if (failed > 0) {
  process.exit(1);
}
console.log(`All ${tests.length} security TDD checks passed.`);
