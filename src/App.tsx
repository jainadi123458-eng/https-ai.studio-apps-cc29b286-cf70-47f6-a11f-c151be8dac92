import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileSpreadsheet, FileText, X } from 'lucide-react';
import { SAMPLE_DATASET } from './data';
import {
  DEFAULT_FILTERS,
  type EmployeeRecord,
  type FilterState,
  type RecommendedAction,
} from './types';
import {
  applyFilters,
  computeKpis,
  getActiveFilterLabels,
  getUniqueSorted,
  logSelfCheck,
  sortJobLevels,
} from './utils/analytics';
import { buildStoryAndQuestions } from './utils/storyEngine';
import {
  downloadFilteredCsv,
  downloadFilteredExcel,
  downloadStoryPdf,
  parseUploadedDataset,
} from './utils/fileIO';
import { useFirebaseAuth } from './firebase/FirebaseProvider';
import {
  createActionItem,
  createSavedView,
  deleteActionItem,
  deleteSavedView,
  subscribeActionItems,
  subscribeSavedViews,
  updateActionItemStatus,
  updateSavedViewNotes,
  type ActionItemDoc,
  type ActionStatus,
  type SavedViewDoc,
} from './firebase/persistence';
import { Header } from './components/Header';
import { FilterBar } from './components/FilterBar';
import { KpiGrid } from './components/KpiGrid';
import { ChartsSection } from './components/ChartsSection';
import { StoryPanel } from './components/StoryPanel';
import { WorkspaceDesk } from './components/WorkspaceDesk';
import { BusinessQuestions } from './components/BusinessQuestions';
import { DataTable } from './components/DataTable';

interface BannerMessage {
  type: 'error' | 'success';
  text: string;
}

function formatFirebaseErrorForBanner(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('Quota exceeded')) {
    return 'Firestore daily free-tier quota exceeded. Quota resets tomorrow at midnight Pacific.';
  }
  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string };
    if (parsed.error) {
      return `Unable to complete ${parsed.operationType ?? 'database'} operation: ${parsed.error}`;
    }
  } catch {
    // Plain error message
  }
  return raw;
}

export default function App() {
  const { user, authReady, authError, isSigningIn, signInWithGoogle, signOutUser, clearAuthError } =
    useFirebaseAuth();

  const [records, setRecords] = useState<EmployeeRecord[]>(SAMPLE_DATASET);
  const [datasetName, setDatasetName] = useState<string>(
    'HR_Attrition_Dataset.csv (Built-in FY25–26)'
  );
  const [isCustomDataset, setIsCustomDataset] = useState<boolean>(false);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [banner, setBanner] = useState<BannerMessage | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  // Firestore synced workspace state
  const [savedViews, setSavedViews] = useState<SavedViewDoc[]>([]);
  const [actionItems, setActionItems] = useState<ActionItemDoc[]>([]);
  const [isSavingView, setIsSavingView] = useState<boolean>(false);

  const chartsRef = useRef<HTMLDivElement | null>(null);
  const selfCheckLoggedRef = useRef<boolean>(false);

  // Self-check console log once on initial load with no filters
  useEffect(() => {
    if (!selfCheckLoggedRef.current) {
      selfCheckLoggedRef.current = true;
      logSelfCheck(SAMPLE_DATASET);
    }
  }, []);

  // Surface auth errors in banner
  useEffect(() => {
    if (authError) {
      setBanner({ type: 'error', text: authError });
    }
  }, [authError]);

  // Subscribe to user's Firestore collections strictly when auth is ready and user is signed in
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) {
      setSavedViews([]);
      setActionItems([]);
      return;
    }

    const unsubViews = subscribeSavedViews(
      uid,
      (views) => setSavedViews(views),
      (err) => setBanner({ type: 'error', text: formatFirebaseErrorForBanner(err) })
    );

    const unsubActions = subscribeActionItems(
      uid,
      (items) => setActionItems(items),
      (err) => setBanner({ type: 'error', text: formatFirebaseErrorForBanner(err) })
    );

    return () => {
      unsubViews();
      unsubActions();
    };
  }, [authReady, uid]);

  const filterOptions = useMemo(
    () => ({
      departments: getUniqueSorted(records, 'Department'),
      jobLevels: sortJobLevels(getUniqueSorted(records, 'Job_Level')),
      locations: getUniqueSorted(records, 'Location'),
      workModes: getUniqueSorted(records, 'Work_Mode'),
      overtimes: ['Yes', 'No'],
    }),
    [records]
  );

  const filteredRecords = useMemo(() => applyFilters(records, filters), [records, filters]);
  const companyKpis = useMemo(() => computeKpis(records), [records]);
  const selectionKpis = useMemo(() => computeKpis(filteredRecords), [filteredRecords]);
  const activeFilterLabels = useMemo(() => getActiveFilterLabels(filters), [filters]);
  const isFiltered = activeFilterLabels.length > 0;

  const { story, questions } = useMemo(
    () => buildStoryAndQuestions(filteredRecords, records, filters),
    [filteredRecords, records, filters]
  );

  const trackedTitles = useMemo(
    () => new Set(actionItems.map((item) => item.title)),
    [actionItems]
  );

  const handleFilterChange = (key: keyof FilterState, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleClearFilters = () => {
    setFilters(DEFAULT_FILTERS);
  };

  const handleUploadFile = async (file: File) => {
    setBanner(null);
    const result = await parseUploadedDataset(file);
    if (!result.ok) {
      setBanner({ type: 'error', text: result.error });
      return;
    }
    setRecords(result.records);
    setDatasetName(`${result.fileName} (${result.records.length.toLocaleString()} records)`);
    setIsCustomDataset(true);
    setFilters(DEFAULT_FILTERS);
    setBanner({
      type: 'success',
      text: `Loaded ${result.records.length.toLocaleString()} employee records from ${result.fileName}. All charts, KPIs, and story panels have updated.`,
    });
  };

  const handleResetSample = () => {
    setRecords(SAMPLE_DATASET);
    setDatasetName('HR_Attrition_Dataset.csv (Built-in FY25–26)');
    setIsCustomDataset(false);
    setFilters(DEFAULT_FILTERS);
    setBanner({
      type: 'success',
      text: 'Restored the built-in 1,200-record FY 2025–26 sample dataset.',
    });
  };

  const handleSaveView = async (name: string, notes: string) => {
    if (!uid) return;
    setIsSavingView(true);
    setBanner(null);
    try {
      await createSavedView(uid, {
        name,
        notes,
        datasetName,
        filters,
        headcount: selectionKpis.headcount,
        exits: selectionKpis.exits,
        attritionRate: selectionKpis.attritionRate,
        voluntaryShare: selectionKpis.voluntaryShare,
        headline: story.headline,
      });
      setBanner({ type: 'success', text: `Saved snapshot "${name}" to your Firebase workspace.` });
    } catch (err) {
      setBanner({ type: 'error', text: formatFirebaseErrorForBanner(err) });
    } finally {
      setIsSavingView(false);
    }
  };

  const handleApplySavedView = (view: SavedViewDoc) => {
    setFilters({
      department: view.department,
      jobLevel: view.jobLevel,
      location: view.location,
      workMode: view.workMode,
      overtime: view.overtime,
    });
    setBanner({ type: 'success', text: `Applied saved filter view "${view.name}".` });
  };

  const handleUpdateSavedView = async (viewId: string, name: string, notes: string) => {
    setBanner(null);
    try {
      await updateSavedViewNotes(viewId, name, notes);
      setBanner({ type: 'success', text: 'Updated saved view.' });
    } catch (err) {
      setBanner({ type: 'error', text: formatFirebaseErrorForBanner(err) });
    }
  };

  const handleDeleteSavedView = async (viewId: string) => {
    setBanner(null);
    try {
      await deleteSavedView(viewId);
    } catch (err) {
      setBanner({ type: 'error', text: formatFirebaseErrorForBanner(err) });
    }
  };

  const handleTrackAction = async (action: RecommendedAction) => {
    if (!uid) {
      await signInWithGoogle();
      return;
    }
    setBanner(null);
    const scopeLabel =
      activeFilterLabels.length > 0 ? activeFilterLabels.join(' · ') : 'Company-wide workforce';
    try {
      await createActionItem(uid, {
        title: action.title,
        ownerRole: action.owner,
        timeline: action.timeline,
        successMetric: action.successMetric,
        scopeLabel,
      });
      setBanner({
        type: 'success',
        text: `Added "${action.title}" to your tracked retention actions.`,
      });
    } catch (err) {
      setBanner({ type: 'error', text: formatFirebaseErrorForBanner(err) });
    }
  };

  const handleUpdateActionStatus = async (itemId: string, status: ActionStatus) => {
    setBanner(null);
    try {
      await updateActionItemStatus(itemId, status);
    } catch (err) {
      setBanner({ type: 'error', text: formatFirebaseErrorForBanner(err) });
    }
  };

  const handleDeleteActionItem = async (itemId: string) => {
    setBanner(null);
    try {
      await deleteActionItem(itemId);
    } catch (err) {
      setBanner({ type: 'error', text: formatFirebaseErrorForBanner(err) });
    }
  };

  const handleDownloadPdf = async () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    setBanner(null);
    try {
      await downloadStoryPdf({
        story,
        kpis: selectionKpis,
        companyKpis,
        filters,
        datasetName,
        chartsElement: chartsRef.current,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: `PDF export encountered an error (${err instanceof Error ? err.message : 'unknown error'}). Please try again.`,
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadCsv = () => {
    downloadFilteredCsv(filteredRecords);
  };

  const handleDownloadExcel = () => {
    downloadFilteredExcel(filteredRecords);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <Header
        datasetName={datasetName}
        isCustomDataset={isCustomDataset}
        isExportingPdf={isExportingPdf}
        userDisplayName={user?.displayName ?? user?.email ?? null}
        isSignedIn={Boolean(user)}
        isSigningIn={isSigningIn}
        onSignIn={() => void signInWithGoogle()}
        onSignOut={() => void signOutUser()}
        onUploadFile={handleUploadFile}
        onResetSample={handleResetSample}
        onDownloadPdf={handleDownloadPdf}
        onDownloadCsv={handleDownloadCsv}
        onDownloadExcel={handleDownloadExcel}
      />

      <FilterBar
        filters={filters}
        options={filterOptions}
        filteredCount={filteredRecords.length}
        totalCount={records.length}
        onChange={handleFilterChange}
        onClear={handleClearFilters}
      />

      {/* Feedback banner */}
      {banner && (
        <div className="max-w-[1380px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div
            role={banner.type === 'error' ? 'alert' : 'status'}
            className={`flex items-start justify-between gap-3 px-4 py-3 rounded-lg border text-sm ${
              banner.type === 'error'
                ? 'bg-[#FFF5F2] border-[#F4C4B8] text-[#9A3412]'
                : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {banner.type === 'error' ? (
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setBanner(null);
                clearAuthError();
              }}
              aria-label="Dismiss notification"
              className="p-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center rounded hover:bg-[#E2E8F0] shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-10">
        {/* 3. Six KPI Cards */}
        <KpiGrid kpis={selectionKpis} companyKpis={companyKpis} isFiltered={isFiltered} />

        {/* 4. Visual Analytics Charts */}
        <ChartsSection
          filtered={filteredRecords}
          company={records}
          kpis={selectionKpis}
          companyKpis={companyKpis}
          chartsRef={chartsRef}
        />

        {/* 5. Rule-Based Story Panel */}
        <StoryPanel
          story={story}
          isSignedIn={Boolean(user)}
          trackedTitles={trackedTitles}
          onTrackAction={(action) => void handleTrackAction(action)}
        />

        {/* Saved Views & Retention Action Tracker (Firebase Firestore) */}
        <WorkspaceDesk
          isSignedIn={Boolean(user)}
          isSigningIn={isSigningIn}
          authReady={authReady}
          userDisplayName={user?.displayName ?? user?.email ?? null}
          savedViews={savedViews}
          actionItems={actionItems}
          currentFilters={filters}
          currentKpis={selectionKpis}
          currentStory={story}
          isSavingView={isSavingView}
          onSignIn={() => void signInWithGoogle()}
          onSaveView={handleSaveView}
          onApplySavedView={handleApplySavedView}
          onUpdateSavedView={handleUpdateSavedView}
          onDeleteSavedView={handleDeleteSavedView}
          onUpdateActionStatus={handleUpdateActionStatus}
          onDeleteActionItem={handleDeleteActionItem}
        />

        {/* 6. Five Collapsible Business Questions */}
        <BusinessQuestions questions={questions} />

        {/* 7. Interactive Filtered Employee Data Table */}
        <DataTable
          records={filteredRecords}
          onClearFilters={handleClearFilters}
          hasActiveFilters={isFiltered}
        />

        {/* 8. Direct Export Strip */}
        <section
          aria-labelledby="downloads-heading"
          className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div>
            <h2 id="downloads-heading" className="text-base font-bold text-[#0F172A]">
              Export This View
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
              Download the executive story, KPIs, and charts as a PDF brief, or export the{' '}
              <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                {filteredRecords.length.toLocaleString()}
              </span>{' '}
              filtered employee records.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 text-sm font-semibold text-[#FFFFFF] bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-70"
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>{isExportingPdf ? 'Generating PDF…' : 'Export PDF Report'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium text-[#0F172A] bg-[#FFFFFF] border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadExcel}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium text-[#0F172A] bg-[#FFFFFF] border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
              <span>Export Excel (.xlsx)</span>
            </button>
          </div>
        </section>
      </main>

      {/* Required Footer */}
      <footer className="bg-[#FFFFFF] border-t border-[#E2E8F0] mt-8">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#64748B]">
          <p className="font-medium text-[#475569]">
            Synthetic classroom data. Associations, not proven causes. Not for decisions about any individual.
          </p>
          <p className="shrink-0">AttritionLens · HR Attrition Story Desk</p>
        </div>
      </footer>
    </div>
  );
}
