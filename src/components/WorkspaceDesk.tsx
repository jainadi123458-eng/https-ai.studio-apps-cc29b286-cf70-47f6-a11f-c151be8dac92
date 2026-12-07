import { useState } from 'react';
import { BookmarkPlus, Check, LogIn, Pencil, Play, Trash2 } from 'lucide-react';
import type { FilterState, KpiMetrics, StoryData } from '../types';
import {
  BLUEPRINT_LIMITS,
  type ActionItemDoc,
  type ActionStatus,
  type SavedViewDoc,
} from '../firebase/persistence';
import { formatNum, formatPct, getActiveFilterLabels } from '../utils/analytics';

interface WorkspaceDeskProps {
  isSignedIn: boolean;
  isSigningIn: boolean;
  authReady: boolean;
  userDisplayName: string | null;
  savedViews: SavedViewDoc[];
  actionItems: ActionItemDoc[];
  currentFilters: FilterState;
  currentKpis: KpiMetrics;
  currentStory: StoryData;
  isSavingView: boolean;
  onSignIn: () => void;
  onSaveView: (name: string, notes: string) => Promise<void>;
  onApplySavedView: (view: SavedViewDoc) => void;
  onUpdateSavedView: (viewId: string, name: string, notes: string) => Promise<void>;
  onDeleteSavedView: (viewId: string) => Promise<void>;
  onUpdateActionStatus: (itemId: string, status: ActionStatus) => Promise<void>;
  onDeleteActionItem: (itemId: string) => Promise<void>;
}

const STATUS_LABELS: Record<ActionStatus, string> = {
  planned: 'Planned',
  in_progress: 'In progress',
  completed: 'Completed (locked)',
};

export function WorkspaceDesk({
  isSignedIn,
  isSigningIn,
  authReady,
  userDisplayName,
  savedViews,
  actionItems,
  currentFilters,
  currentKpis,
  isSavingView,
  onSignIn,
  onSaveView,
  onApplySavedView,
  onUpdateSavedView,
  onDeleteSavedView,
  onUpdateActionStatus,
  onDeleteActionItem,
}: WorkspaceDeskProps) {
  const [viewName, setViewName] = useState('');
  const [viewNotes, setViewNotes] = useState('');
  const [editingViewId, setEditingViewId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const activeLabels = getActiveFilterLabels(currentFilters);
  const suggestedName =
    activeLabels.length > 0
      ? activeLabels.map((l) => l.split(': ')[1] ?? l).join(' · ')
      : 'Company-Wide Baseline';

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = (viewName.trim() || suggestedName).slice(0, BLUEPRINT_LIMITS.savedView.nameMax);
    await onSaveView(finalName, viewNotes.trim().slice(0, BLUEPRINT_LIMITS.savedView.notesMax));
    setViewName('');
    setViewNotes('');
  };

  const startEdit = (view: SavedViewDoc) => {
    setEditingViewId(view.id);
    setEditName(view.name);
    setEditNotes(view.notes);
  };

  const commitEdit = async (viewId: string) => {
    setBusyId(viewId);
    try {
      await onUpdateSavedView(viewId, editName, editNotes);
      setEditingViewId(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section id="workspace" aria-labelledby="workspace-heading" className="scroll-mt-24">
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 mb-4">
        <h2 id="workspace-heading" className="text-lg font-bold text-[#0F172A] tracking-tight">
          Saved Views &amp; Action Tracker
        </h2>
        <p className="text-xs text-[#64748B]">
          {isSignedIn
            ? `Synced to your personal Firebase workspace${userDisplayName ? ` · ${userDisplayName}` : ''}`
            : 'Sign in with Google to save filtered snapshots and track Story Desk actions across sessions'}
        </p>
      </div>

      {!authReady ? (
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-6 text-sm text-[#64748B]">
          Checking sign-in session…
        </div>
      ) : !isSignedIn ? (
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <h3 className="text-sm font-bold text-[#0F172A]">
              Keep your executive briefings and retention actions across sessions
            </h3>
            <p className="text-sm text-[#475569] mt-1 leading-relaxed">
              Sign in with Google to bookmark active filter combinations with executive notes and
              track team-level actions from the Story Desk in Firestore. Only aggregate KPIs and
              action plans are stored—never individual employee rows.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-70"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>{isSigningIn ? 'Signing in…' : 'Sign in with Google'}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Column 1: Saved Analysis Views */}
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-5 flex flex-col gap-5">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">Saved Analysis Views</h3>
              <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                Current selection: {formatNum(currentKpis.headcount)} employees ·{' '}
                {formatPct(currentKpis.attritionRate)} attrition
              </p>
            </div>

            <form onSubmit={handleSaveSubmit} className="space-y-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-4">
              <div>
                <label htmlFor="save-view-name" className="block text-xs font-medium text-[#475569] mb-1">
                  Snapshot name
                </label>
                <input
                  id="save-view-name"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.savedView.nameMax}
                  value={viewName}
                  onChange={(e) => setViewName(e.target.value)}
                  placeholder={suggestedName}
                  className="w-full min-h-[44px] px-3 py-2 text-sm text-[#0F172A] bg-[#FFFFFF] border border-[#CBD5E1] rounded-lg placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#DBEAFE]"
                />
              </div>

              <div>
                <label htmlFor="save-view-notes" className="block text-xs font-medium text-[#475569] mb-1">
                  Executive notes (optional)
                </label>
                <textarea
                  id="save-view-notes"
                  rows={2}
                  maxLength={BLUEPRINT_LIMITS.savedView.notesMax}
                  value={viewNotes}
                  onChange={(e) => setViewNotes(e.target.value)}
                  placeholder="Context for monthly leadership review…"
                  className="w-full px-3 py-2 text-sm text-[#0F172A] bg-[#FFFFFF] border border-[#CBD5E1] rounded-lg placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#DBEAFE]"
                />
              </div>

              <button
                type="submit"
                disabled={isSavingView}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 text-sm font-semibold text-[#FFFFFF] bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors cursor-pointer disabled:opacity-70"
              >
                <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                <span>{isSavingView ? 'Saving snapshot…' : 'Save current view'}</span>
              </button>
            </form>

            {savedViews.length === 0 ? (
              <p className="text-sm text-[#64748B]">
                No saved views yet. Save the current filter slice above to recall it anytime.
              </p>
            ) : (
              <ul className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0]">
                {savedViews.map((view) => {
                  const isEditing = editingViewId === view.id;
                  const isBusy = busyId === view.id;
                  const filterSummary = [
                    view.department !== 'All' ? view.department : null,
                    view.jobLevel !== 'All' ? view.jobLevel : null,
                    view.location !== 'All' ? view.location : null,
                    view.workMode !== 'All' ? view.workMode : null,
                    view.overtime !== 'All' ? `Overtime: ${view.overtime}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <li key={view.id} className="py-3.5 first:pt-3.5">
                      {isEditing ? (
                        <div className="space-y-2.5">
                          <input
                            type="text"
                            maxLength={BLUEPRINT_LIMITS.savedView.nameMax}
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            aria-label="Edit snapshot name"
                            className="w-full min-h-[44px] px-3 py-2 text-sm text-[#0F172A] bg-[#FFFFFF] border border-[#CBD5E1] rounded-lg"
                          />
                          <textarea
                            rows={2}
                            maxLength={BLUEPRINT_LIMITS.savedView.notesMax}
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            aria-label="Edit executive notes"
                            className="w-full px-3 py-2 text-sm text-[#0F172A] bg-[#FFFFFF] border border-[#CBD5E1] rounded-lg"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void commitEdit(view.id)}
                              className="min-h-[44px] px-4 py-2 text-xs font-semibold text-[#FFFFFF] bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] cursor-pointer"
                            >
                              Save changes
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingViewId(null)}
                              className="min-h-[44px] px-4 py-2 text-xs font-medium text-[#475569] bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-[#0F172A] truncate">
                                {view.name}
                              </div>
                              <div className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                                <span>{filterSummary || 'All employees'}</span>
                                <span aria-hidden="true"> · </span>
                                <span className="font-mono text-[#B93815] font-semibold">
                                  {formatPct(view.attritionRate)}
                                </span>
                                <span aria-hidden="true"> · </span>
                                <span>
                                  {formatNum(view.exits)}/{formatNum(view.headcount)} exits
                                </span>
                              </div>
                            </div>
                          </div>

                          {view.notes && (
                            <p className="text-xs text-[#475569] leading-relaxed">{view.notes}</p>
                          )}

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => onApplySavedView(view)}
                              className="min-h-[44px] px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg hover:bg-[#DBEAFE] cursor-pointer"
                            >
                              Apply filters
                            </button>
                            <button
                              type="button"
                              onClick={() => startEdit(view)}
                              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-medium text-[#475569] bg-[#FFFFFF] border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyId(view.id);
                                try {
                                  await onDeleteSavedView(view.id);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-medium text-[#B93815] bg-[#FFFFFF] border border-[#E2E8F0] rounded-lg hover:bg-[#FFF5F2] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Column 2: Tracked Retention Actions */}
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-5 flex flex-col gap-4">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">Tracked Retention Actions</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Pin any recommended action from the Story Desk above to monitor execution status
              </p>
            </div>

            {actionItems.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg">
                <p className="text-sm font-medium text-[#0F172A]">No actions tracked yet</p>
                <p className="text-xs text-[#64748B] mt-1 max-w-xs">
                  Use the &ldquo;Track action&rdquo; button on any Recommended Action in the Executive
                  Story Desk to add it here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#E2E8F0]">
                {actionItems.map((item) => {
                  const isBusy = busyId === item.id;
                  const isCompleted = item.status === 'completed';

                  return (
                    <li key={item.id} className="py-3.5 first:pt-0">
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-semibold text-[#0F172A] leading-snug">
                            {item.title}
                          </h4>
                          <span
                            className={`text-xs font-semibold shrink-0 whitespace-nowrap ${
                              isCompleted
                                ? 'text-[#15803D]'
                                : item.status === 'in_progress'
                                  ? 'text-[#1D4ED8]'
                                  : 'text-[#64748B]'
                            }`}
                          >
                            {STATUS_LABELS[item.status]}
                          </span>
                        </div>

                        <div className="text-xs text-[#475569]">
                          <span>{item.ownerRole}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{item.timeline}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="text-[#64748B]">{item.scopeLabel}</span>
                        </div>

                        <p className="text-xs text-[#1D4ED8] font-medium">{item.successMetric}</p>

                        <div className="flex flex-wrap items-center gap-2 pt-1.5">
                          {item.status === 'planned' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyId(item.id);
                                try {
                                  await onUpdateActionStatus(item.id, 'in_progress');
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg hover:bg-[#DBEAFE] cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Start</span>
                            </button>
                          )}
                          {!isCompleted && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyId(item.id);
                                try {
                                  await onUpdateActionStatus(item.id, 'completed');
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 text-xs font-semibold text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg hover:bg-[#DCFCE7] cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Mark completed</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyId(item.id);
                              try {
                                await onDeleteActionItem(item.id);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-medium text-[#B93815] bg-[#FFFFFF] border border-[#E2E8F0] rounded-lg hover:bg-[#FFF5F2] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
