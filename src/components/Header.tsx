import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  LogIn,
  LogOut,
  RotateCcw,
  Upload,
} from 'lucide-react';

interface HeaderProps {
  datasetName: string;
  isCustomDataset: boolean;
  isExportingPdf: boolean;
  userDisplayName: string | null;
  isSignedIn: boolean;
  isSigningIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onUploadFile: (file: File) => void;
  onResetSample: () => void;
  onDownloadPdf: () => void;
  onDownloadCsv: () => void;
  onDownloadExcel: () => void;
}

export function Header({
  datasetName,
  isCustomDataset,
  isExportingPdf,
  userDisplayName,
  isSignedIn,
  isSigningIn,
  onSignIn,
  onSignOut,
  onUploadFile,
  onResetSample,
  onDownloadPdf,
  onDownloadCsv,
  onDownloadExcel,
}: HeaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [downloadOpen, setDownloadOpen] = useState(false);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDownloadOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDownloadOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
    }
    e.target.value = '';
  };

  return (
    <header className="bg-[#FFFFFF] border-b border-[#E2E8F0]">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          {/* Title & Subtitle */}
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] leading-tight">
              AttritionLens
            </h1>
            <p className="text-sm text-[#475569] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>HR Attrition Story Desk</span>
              <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
              <span className="text-xs text-[#64748B] truncate max-w-[260px] sm:max-w-[340px]">
                {datasetName}
              </span>
            </p>
          </div>

          {/* Section Jump Links (desktop) */}
          <nav
            aria-label="Dashboard sections"
            className="hidden xl:flex items-center gap-5 text-sm font-medium text-[#475569]"
          >
            <a
              href="#kpis"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 py-1"
            >
              KPIs
            </a>
            <a
              href="#charts"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 py-1"
            >
              Charts
            </a>
            <a
              href="#story"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 py-1"
            >
              Story Desk
            </a>
            <a
              href="#workspace"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 py-1"
            >
              Saved
            </a>
            <a
              href="#records"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 py-1"
            >
              Records
            </a>
          </nav>

          {/* Action Buttons (all >= 44px touch target) */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFileChange}
              className="sr-only"
              aria-label="Upload HR dataset file (.csv or .xlsx)"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 py-2 text-sm font-medium text-[#0F172A] bg-[#FFFFFF] border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] hover:border-[#94A3B8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#475569]" aria-hidden="true" />
              <span>Upload data</span>
            </button>

            <button
              type="button"
              onClick={onResetSample}
              disabled={!isCustomDataset}
              title={
                isCustomDataset
                  ? 'Restore the built-in 1,200-record sample dataset'
                  : 'Already viewing the built-in sample dataset'
              }
              className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                isCustomDataset
                  ? 'text-[#0F172A] bg-[#FFFFFF] border-[#CBD5E1] hover:bg-[#F8FAFC] hover:border-[#94A3B8] cursor-pointer'
                  : 'text-[#94A3B8] bg-[#F8FAFC] border-[#E2E8F0] cursor-not-allowed'
              }`}
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reset sample</span>
            </button>

            {/* Download Menu */}
            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setDownloadOpen((prev) => !prev)}
                aria-expanded={downloadOpen}
                aria-haspopup="menu"
                disabled={isExportingPdf}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 text-sm font-semibold text-[#FFFFFF] bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-70"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>{isExportingPdf ? 'Preparing PDF…' : 'Download'}</span>
                <ChevronDown className="w-4 h-4 opacity-80" aria-hidden="true" />
              </button>

              {downloadOpen && (
                <div
                  role="menu"
                  aria-label="Download options"
                  className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-60 bg-[#FFFFFF] border border-[#E2E8F0] rounded-lg shadow-lg py-1.5 z-40"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setDownloadOpen(false);
                      onDownloadPdf();
                    }}
                    className="w-full flex items-center gap-3 px-4 min-h-[44px] text-left text-sm text-[#0F172A] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-[#C84B31] shrink-0" aria-hidden="true" />
                    <div>
                      <div className="font-medium">Story + KPIs + Charts (PDF)</div>
                      <div className="text-xs text-[#64748B]">Board-ready executive brief</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setDownloadOpen(false);
                      onDownloadCsv();
                    }}
                    className="w-full flex items-center gap-3 px-4 min-h-[44px] text-left text-sm text-[#0F172A] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
                    <div>
                      <div className="font-medium">Filtered Data (CSV)</div>
                      <div className="text-xs text-[#64748B]">Plain spreadsheet export</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setDownloadOpen(false);
                      onDownloadExcel();
                    }}
                    className="w-full flex items-center gap-3 px-4 min-h-[44px] text-left text-sm text-[#0F172A] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
                    <div>
                      <div className="font-medium">Filtered Data (Excel .xlsx)</div>
                      <div className="text-xs text-[#64748B]">Formatted Excel workbook</div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            {/* Auth Button */}
            {isSignedIn ? (
              <button
                type="button"
                onClick={onSignOut}
                title={userDisplayName ? `Signed in as ${userDisplayName}` : 'Sign out'}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 py-2 text-sm font-medium text-[#475569] bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9] hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span className="max-w-[110px] truncate">
                  {userDisplayName ? userDisplayName.split(' ')[0] : 'Account'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 py-2 text-sm font-medium text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg hover:bg-[#DBEAFE] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-70"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>{isSigningIn ? 'Signing in…' : 'Sign in'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
