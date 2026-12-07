import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { EmployeeRecord } from '../types';
import { formatNum } from '../utils/analytics';

interface DataTableProps {
  records: EmployeeRecord[];
  onClearFilters: () => void;
  hasActiveFilters: boolean;
}

type SortKey =
  | 'Employee_ID'
  | 'Department'
  | 'Job_Level'
  | 'Location'
  | 'Work_Mode'
  | 'Tenure_Years'
  | 'Annual_CTC_Lakh'
  | 'Overtime'
  | 'Job_Satisfaction'
  | 'Manager_Rating'
  | 'Performance_Rating'
  | 'Years_Since_Promotion'
  | 'Attrition'
  | 'Exit_Date'
  | 'Exit_Type'
  | 'Exit_Reason';

const PAGE_SIZE = 25;

const COLUMNS: { key: SortKey; label: string; align?: 'left' | 'right' }[] = [
  { key: 'Employee_ID', label: 'Employee ID' },
  { key: 'Department', label: 'Department' },
  { key: 'Job_Level', label: 'Job Level' },
  { key: 'Location', label: 'Location' },
  { key: 'Work_Mode', label: 'Work Mode' },
  { key: 'Tenure_Years', label: 'Tenure (Yrs)', align: 'right' },
  { key: 'Annual_CTC_Lakh', label: 'CTC (₹L)', align: 'right' },
  { key: 'Overtime', label: 'Overtime' },
  { key: 'Job_Satisfaction', label: 'Job Sat.', align: 'right' },
  { key: 'Manager_Rating', label: 'Mgr Rating', align: 'right' },
  { key: 'Performance_Rating', label: 'Perf.', align: 'right' },
  { key: 'Years_Since_Promotion', label: 'Yrs Promo', align: 'right' },
  { key: 'Attrition', label: 'Attrition' },
  { key: 'Exit_Date', label: 'Exit Date' },
  { key: 'Exit_Type', label: 'Exit Type' },
  { key: 'Exit_Reason', label: 'Exit Reason' },
];

export function DataTable({ records, onClearFilters, hasActiveFilters }: DataTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('Employee_ID');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  // Reset to page 1 when filters or search change
  useEffect(() => {
    setPage(1);
  }, [records, searchQuery]);

  const searchedRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) =>
      [
        r.Employee_ID,
        r.Department,
        r.Job_Level,
        r.Location,
        r.Work_Mode,
        r.Attrition,
        r.Exit_Type,
        r.Exit_Reason,
        r.Exit_Date,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [records, searchQuery]);

  const sortedRecords = useMemo(() => {
    const copy = [...searchedRecords];
    copy.sort((a, b) => {
      const va = a[sortKey];
      const vb = b[sortKey];
      let cmp = 0;
      if (typeof va === 'number' && typeof vb === 'number') {
        const aOk = Number.isFinite(va);
        const bOk = Number.isFinite(vb);
        if (!aOk && !bOk) cmp = 0;
        else if (!aOk) return 1;
        else if (!bOk) return -1;
        else cmp = va - vb;
      } else {
        cmp = String(va ?? '').localeCompare(String(vb ?? ''));
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [searchedRecords, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedRecords.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const pageRecords = sortedRecords.slice(startIndex, startIndex + PAGE_SIZE);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  return (
    <section id="records" aria-labelledby="records-heading" className="scroll-mt-24">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
        <div>
          <h2 id="records-heading" className="text-lg font-bold text-[#0F172A] tracking-tight">
            Filtered Employee Records
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
            Showing {formatNum(sortedRecords.length)} record{sortedRecords.length === 1 ? '' : 's'} · 25 per page · Click any column header to sort
          </p>
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-80">
          <Search
            className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="records-search" className="sr-only">
            Search employee records
          </label>
          <input
            id="records-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ID, department, location, reason…"
            className="w-full min-h-[44px] pl-10 pr-3.5 py-2 text-sm text-[#0F172A] bg-[#FFFFFF] border border-[#CBD5E1] rounded-lg placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#DBEAFE]"
          />
        </div>
      </div>

      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl overflow-hidden">
        {sortedRecords.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-[#0F172A]">
              No matching employee records found
            </p>
            <p className="text-xs text-[#64748B] mt-1">
              Try clearing your search query or adjusting the active workforce filters.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="min-h-[44px] px-4 py-2 text-sm font-medium text-[#0F172A] bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9] cursor-pointer"
                >
                  Clear search
                </button>
              )}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="min-h-[44px] px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] cursor-pointer"
                >
                  Clear all filters
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto table-scroll">
              <table className="w-full text-left border-collapse min-w-[1160px]">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                    {COLUMNS.map((col) => {
                      const isActive = sortKey === col.key;
                      return (
                        <th
                          key={col.key}
                          scope="col"
                          aria-sort={
                            isActive
                              ? sortDir === 'asc'
                                ? 'ascending'
                                : 'descending'
                              : 'none'
                          }
                          className={`px-3.5 py-3 text-xs font-semibold text-[#475569] whitespace-nowrap ${
                            col.align === 'right' ? 'text-right' : 'text-left'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSort(col.key)}
                            className={`inline-flex items-center gap-1 hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-[#1D4ED8] cursor-pointer ${
                              col.align === 'right' ? 'flex-row-reverse' : ''
                            }`}
                          >
                            <span>{col.label}</span>
                            {isActive ? (
                              sortDir === 'asc' ? (
                                <ArrowUp className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                              ) : (
                                <ArrowDown className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                              )
                            ) : (
                              <ArrowUpDown className="w-3.5 h-3.5 text-[#CBD5E1]" aria-hidden="true" />
                            )}
                          </button>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] text-xs sm:text-[13px]">
                  {pageRecords.map((row, idx) => {
                    const isExit = row.Attrition === 'Yes';
                    const fmtDec = (n: number) => (Number.isFinite(n) ? n.toFixed(1) : '—');
                    const fmtInt = (n: number) => (Number.isFinite(n) ? String(n) : '—');
                    return (
                      <tr
                        key={`${row.Employee_ID}-${startIndex + idx}`}
                        className="hover:bg-[#F8FAFC] transition-colors"
                      >
                        <td className="px-3.5 py-2.5 font-mono tabular-nums text-[#0F172A] font-medium whitespace-nowrap">
                          {row.Employee_ID}
                        </td>
                        <td className="px-3.5 py-2.5 text-[#334155] whitespace-nowrap">
                          {row.Department}
                        </td>
                        <td className="px-3.5 py-2.5 text-[#334155] whitespace-nowrap">
                          {row.Job_Level}
                        </td>
                        <td className="px-3.5 py-2.5 text-[#334155] whitespace-nowrap">
                          {row.Location}
                        </td>
                        <td className="px-3.5 py-2.5 text-[#475569] whitespace-nowrap">
                          {row.Work_Mode}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#334155] whitespace-nowrap">
                          {fmtDec(row.Tenure_Years)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#334155] whitespace-nowrap">
                          {fmtDec(row.Annual_CTC_Lakh)}
                        </td>
                        <td
                          className={`px-3.5 py-2.5 whitespace-nowrap font-medium ${
                            row.Overtime === 'Yes' ? 'text-[#B93815]' : 'text-[#475569]'
                          }`}
                        >
                          {row.Overtime}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#334155]">
                          {fmtInt(row.Job_Satisfaction)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#334155]">
                          {fmtInt(row.Manager_Rating)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#334155]">
                          {fmtInt(row.Performance_Rating)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#334155]">
                          {fmtDec(row.Years_Since_Promotion)}
                        </td>
                        <td
                          className={`px-3.5 py-2.5 whitespace-nowrap font-semibold ${
                            isExit ? 'text-[#B93815]' : 'text-[#475569]'
                          }`}
                        >
                          {row.Attrition}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono tabular-nums text-[#475569] whitespace-nowrap">
                          {row.Exit_Date || '—'}
                        </td>
                        <td className="px-3.5 py-2.5 text-[#475569] whitespace-nowrap">
                          {row.Exit_Type || '—'}
                        </td>
                        <td className="px-3.5 py-2.5 text-[#334155] whitespace-nowrap">
                          {row.Exit_Reason || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="px-4 sm:px-5 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-[#475569] tabular-nums">
                Showing{' '}
                <strong className="font-semibold text-[#0F172A]">
                  {formatNum(startIndex + 1)}–
                  {formatNum(Math.min(startIndex + PAGE_SIZE, sortedRecords.length))}
                </strong>{' '}
                of <strong className="font-semibold text-[#0F172A]">{formatNum(sortedRecords.length)}</strong>{' '}
                records · Page {safePage} of {totalPages}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="inline-flex items-center justify-center gap-1 min-h-[44px] px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-[#FFFFFF] border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="inline-flex items-center justify-center gap-1 min-h-[44px] px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-[#FFFFFF] border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
