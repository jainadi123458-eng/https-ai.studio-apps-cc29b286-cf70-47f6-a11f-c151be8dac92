import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './config';
import { OperationType, handleFirestoreError } from './errors';
import type { FilterState } from '../types';

/**
 * Volumetric limits synchronized verbatim with firebase-blueprint.json & firestore.rules.
 */
export const BLUEPRINT_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  idMaxLength: 128,
  savedView: {
    nameMax: 100,
    notesMax: 500,
    datasetNameMax: 120,
    departmentMax: 60,
    jobLevelMax: 60,
    locationMax: 60,
    workModeMax: 40,
    headlineMax: 400,
  },
  actionItem: {
    titleMax: 140,
    ownerRoleMax: 100,
    timelineMax: 60,
    successMetricMax: 240,
    scopeLabelMax: 140,
  },
} as const;

export type ActionStatus = 'planned' | 'in_progress' | 'completed';

export interface SavedViewDoc {
  id: string;
  ownerId: string;
  name: string;
  notes: string;
  datasetName: string;
  department: string;
  jobLevel: string;
  location: string;
  workMode: string;
  overtime: 'All' | 'Yes' | 'No';
  headcount: number;
  exits: number;
  attritionRate: number;
  voluntaryShare: number;
  headline: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ActionItemDoc {
  id: string;
  ownerId: string;
  title: string;
  ownerRole: string;
  timeline: string;
  successMetric: string;
  scopeLabel: string;
  status: ActionStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

function clampString(val: string, max: number, fallback = 'Unspecified'): string {
  const trimmed = (val || '').trim();
  if (!trimmed) return fallback.slice(0, max);
  return trimmed.slice(0, max);
}

function clampOptionalString(val: string, max: number): string {
  return (val || '').trim().slice(0, max);
}

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val * 10) / 10));
}

function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const raw = `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
  return raw.slice(0, BLUEPRINT_LIMITS.idMaxLength);
}

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  return Date.now();
}

export function subscribeSavedViews(
  uid: string,
  onData: (views: SavedViewDoc[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'savedViews';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(25));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: SavedViewDoc[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          name: String(data.name ?? ''),
          notes: String(data.notes ?? ''),
          datasetName: String(data.datasetName ?? ''),
          department: String(data.department ?? 'All'),
          jobLevel: String(data.jobLevel ?? 'All'),
          location: String(data.location ?? 'All'),
          workMode: String(data.workMode ?? 'All'),
          overtime:
            data.overtime === 'Yes' || data.overtime === 'No' ? data.overtime : 'All',
          headcount: Number(data.headcount ?? 0),
          exits: Number(data.exits ?? 0),
          attritionRate: Number(data.attritionRate ?? 0),
          voluntaryShare: Number(data.voluntaryShare ?? 0),
          headline: String(data.headline ?? ''),
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export interface CreateSavedViewInput {
  name: string;
  notes: string;
  datasetName: string;
  filters: FilterState;
  headcount: number;
  exits: number;
  attritionRate: number;
  voluntaryShare: number;
  headline: string;
}

export async function createSavedView(uid: string, input: CreateSavedViewInput): Promise<string> {
  const id = generateSafeId('view');
  const path = `savedViews/${id}`;
  const safeHeadcount = Math.max(0, Math.min(1000000, Math.round(input.headcount)));
  const safeExits = Math.max(0, Math.min(safeHeadcount, Math.round(input.exits)));
  const safeOvertime: 'All' | 'Yes' | 'No' =
    input.filters.overtime === 'Yes' || input.filters.overtime === 'No'
      ? input.filters.overtime
      : 'All';

  const payload = {
    ownerId: uid,
    name: clampString(input.name, BLUEPRINT_LIMITS.savedView.nameMax, 'Saved HR View'),
    notes: clampOptionalString(input.notes, BLUEPRINT_LIMITS.savedView.notesMax),
    datasetName: clampString(
      input.datasetName,
      BLUEPRINT_LIMITS.savedView.datasetNameMax,
      'HR_Attrition_Dataset.csv'
    ),
    department: clampString(input.filters.department, BLUEPRINT_LIMITS.savedView.departmentMax, 'All'),
    jobLevel: clampString(input.filters.jobLevel, BLUEPRINT_LIMITS.savedView.jobLevelMax, 'All'),
    location: clampString(input.filters.location, BLUEPRINT_LIMITS.savedView.locationMax, 'All'),
    workMode: clampString(input.filters.workMode, BLUEPRINT_LIMITS.savedView.workModeMax, 'All'),
    overtime: safeOvertime,
    headcount: safeHeadcount,
    exits: safeExits,
    attritionRate: clampNumber(input.attritionRate, 0, 100),
    voluntaryShare: clampNumber(input.voluntaryShare, 0, 100),
    headline: clampString(
      input.headline,
      BLUEPRINT_LIMITS.savedView.headlineMax,
      'Workforce attrition snapshot'
    ),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'savedViews', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSavedViewNotes(
  viewId: string,
  name: string,
  notes: string
): Promise<void> {
  const path = `savedViews/${viewId}`;
  try {
    await updateDoc(doc(db, 'savedViews', viewId), {
      name: clampString(name, BLUEPRINT_LIMITS.savedView.nameMax, 'Saved HR View'),
      notes: clampOptionalString(notes, BLUEPRINT_LIMITS.savedView.notesMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSavedView(viewId: string): Promise<void> {
  const path = `savedViews/${viewId}`;
  try {
    await deleteDoc(doc(db, 'savedViews', viewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeActionItems(
  uid: string,
  onData: (items: ActionItemDoc[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'actionItems';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(25));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ActionItemDoc[] = snapshot.docs.map((d) => {
        const data = d.data();
        const status: ActionStatus =
          data.status === 'in_progress' || data.status === 'completed'
            ? data.status
            : 'planned';
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          title: String(data.title ?? ''),
          ownerRole: String(data.ownerRole ?? ''),
          timeline: String(data.timeline ?? ''),
          successMetric: String(data.successMetric ?? ''),
          scopeLabel: String(data.scopeLabel ?? ''),
          status,
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export interface CreateActionItemInput {
  title: string;
  ownerRole: string;
  timeline: string;
  successMetric: string;
  scopeLabel: string;
}

export async function createActionItem(
  uid: string,
  input: CreateActionItemInput
): Promise<string> {
  const id = generateSafeId('act');
  const path = `actionItems/${id}`;
  const payload = {
    ownerId: uid,
    title: clampString(input.title, BLUEPRINT_LIMITS.actionItem.titleMax, 'Retention initiative'),
    ownerRole: clampString(input.ownerRole, BLUEPRINT_LIMITS.actionItem.ownerRoleMax, 'HR Leadership'),
    timeline: clampString(input.timeline, BLUEPRINT_LIMITS.actionItem.timelineMax, 'Next 60 days'),
    successMetric: clampString(
      input.successMetric,
      BLUEPRINT_LIMITS.actionItem.successMetricMax,
      'Track monthly attrition trend'
    ),
    scopeLabel: clampString(
      input.scopeLabel,
      BLUEPRINT_LIMITS.actionItem.scopeLabelMax,
      'Company-wide workforce'
    ),
    status: 'planned' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'actionItems', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateActionItemStatus(
  itemId: string,
  status: ActionStatus
): Promise<void> {
  const path = `actionItems/${itemId}`;
  try {
    await updateDoc(doc(db, 'actionItems', itemId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteActionItem(itemId: string): Promise<void> {
  const path = `actionItems/${itemId}`;
  try {
    await deleteDoc(doc(db, 'actionItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
