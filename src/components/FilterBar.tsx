import { useState } from 'react';
import { ChevronDown, ChevronUp, SlidersHorizontal, X } from 'lucide-react';
import type { FilterState } from '../types';
import { formatNum, getActiveFilterLabels } from '../utils/analytics';

interface FilterBarProps {
  filters: FilterState;
  options: {
    departments: string[];
    jobLevels: string[];
    locations: string[];
    workModes: string[];
    overtimes: string[];
  };
  filteredCount: number;
  totalCount: number;
  onChange: (key: keyof FilterState, value: string) => void;
  onClear: () => void;
}

export function FilterBar({
  filters,
  options,
  filteredCount,
  totalCount,
  onChange,
  onClear,
}: FilterBarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const activeLabels = getActiveFilterLabels(filters);
  const activeCount = activeLabels.length;

  const selectClass =
    'w-full min-h-[44px] px-3 py-2 text-sm text-[#0F172A] bg-[#FFFFFF] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#DBEAFE] transition-colors cursor-pointer';

  const filterFields: {
    id: string;
    key: keyof FilterState;
    label: string;
    items: string[];
  }[] = [
    { id: 'filter-department', key: 'department', label: 'Department', items: options.departments },
    { id: 'filter-level', key: 'jobLevel', label: 'Job Level', items: options.jobLevels },
    { id: 'filter-location', key: 'location', label: 'Location', items: options.locations },
    { id: 'filter-workmode', key: 'workMode', label: 'Work Mode', items: options.workModes },
    { id: 'filter-overtime', key: 'overtime', label: 'Overtime', items: options.overtimes },
  ];

  return (
    <section
      aria-label="Workforce filters"
      className="bg-[#FFFFFF] border-b border-[#E2E8F0] md:sticky md:top-0 z-30"
    >
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-3">
        {/* Mobile drawer toggle row */}
        <div className="flex items-center justify-between gap-3 md:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-filter-drawer"
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium text-[#0F172A] bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9] transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
            <span>
              Filters{activeCount > 0 ? ` (${activeCount} active)` : ''}
            </span>
            {mobileOpen ? (
              <ChevronUp className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
            )}
          </button>

          <div className="text-right text-xs text-[#475569] tabular-nums">
            <span className="font-semibold text-[#0F172A]">{formatNum(filteredCount)}</span>
            <span> / {formatNum(totalCount)} employees</span>
          </div>
        </div>

        {/* Filter Controls (always visible on md+, collapsible on mobile) */}
        <div
          id="mobile-filter-drawer"
          className={`${mobileOpen ? 'block mt-3 pt-3 border-t border-[#E2E8F0]' : 'hidden'} md:block`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
            {filterFields.map((field) => (
              <div key={field.key}>
                <label
                  htmlFor={field.id}
                  className="block text-xs font-medium text-[#475569] mb-1"
                >
                  {field.label}
                </label>
                <select
                  id={field.id}
                  value={filters[field.key]}
                  onChange={(e) => onChange(field.key, e.target.value)}
                  className={selectClass}
                >
                  <option value="All">All</option>
                  {field.items.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            ))}

            <div className="flex flex-col justify-end">
              <button
                type="button"
                onClick={onClear}
                disabled={activeCount === 0}
                className={`inline-flex items-center justify-center gap-1.5 w-full min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  activeCount > 0
                    ? 'text-[#1D4ED8] bg-[#EFF6FF] border-[#BFDBFE] hover:bg-[#DBEAFE] cursor-pointer'
                    : 'text-[#94A3B8] bg-[#F8FAFC] border-[#E2E8F0] cursor-not-allowed'
                }`}
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span>Clear filters</span>
              </button>
            </div>
          </div>

          {/* Selection summary line (desktop) */}
          <div className="hidden md:flex items-center justify-between gap-4 mt-2.5 pt-2.5 border-t border-[#F1F5F9] text-xs text-[#475569]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>
                Showing{' '}
                <strong className="font-semibold text-[#0F172A] tabular-nums">
                  {formatNum(filteredCount)}
                </strong>{' '}
                of{' '}
                <span className="tabular-nums">{formatNum(totalCount)}</span> employees
              </span>
              {activeCount > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                  <span className="text-[#1D4ED8] font-medium">
                    {activeLabels.join(' · ')}
                  </span>
                </>
              )}
            </div>
            <span className="text-[#64748B] shrink-0">
              All KPIs, charts, story text, Q&amp;A, and exports update live
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
