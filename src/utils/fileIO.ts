import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import {
  REQUIRED_COLUMNS,
  type EmployeeRecord,
  type FilterState,
  type KpiMetrics,
  type StoryData,
} from '../types';
import { formatNum, formatPct, getActiveFilterLabels } from './analytics';

export interface UploadResult {
  ok: true;
  records: EmployeeRecord[];
  fileName: string;
}

export interface UploadError {
  ok: false;
  error: string;
  missingColumns?: string[];
}

function normalizeYesNo(raw: unknown): 'Yes' | 'No' {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'yes' || s === 'y' || s === 'true' || s === '1') return 'Yes';
  return 'No';
}

function normalizeExitType(raw: unknown, isAttrition: boolean): 'Voluntary' | 'Involuntary' | '' {
  if (!isAttrition) return '';
  const s = String(raw ?? '').trim().toLowerCase();
  if (s.startsWith('vol')) return 'Voluntary';
  if (s.startsWith('invol')) return 'Involuntary';
  return '';
}

function normalizeDate(raw: unknown, isAttrition: boolean): string {
  if (!isAttrition || raw === null || raw === undefined || raw === '') return '';
  if (typeof raw === 'number' && raw > 20000 && raw < 80000) {
    // Excel serial date
    const utcDays = Math.floor(raw - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString().slice(0, 10);
    }
  }
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.toISOString().slice(0, 10);
  }
  const str = String(raw).trim();
  if (!str) return '';
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(str);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  }
  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(str);
  if (dmy) {
    const first = Number(dmy[1]);
    const second = Number(dmy[2]);
    const year = dmy[3];
    if (second >= 1 && second <= 12) {
      return `${year}-${String(second).padStart(2, '0')}-${String(first).padStart(2, '0')}`;
    }
    if (first >= 1 && first <= 12) {
      return `${year}-${String(first).padStart(2, '0')}-${String(second).padStart(2, '0')}`;
    }
  }
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return str;
}

function toOptionalNumber(raw: unknown): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : Number.NaN;
  const cleaned = String(raw ?? '').replace(/,/g, '').trim();
  if (!cleaned) return Number.NaN;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : Number.NaN;
}

export async function parseUploadedDataset(file: File): Promise<UploadResult | UploadError> {
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.csv') && !lower.endsWith('.xlsx') && !lower.endsWith('.xls')) {
    return {
      ok: false,
      error: 'Please upload a .csv or .xlsx spreadsheet file.',
    };
  }

  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return { ok: false, error: 'The uploaded workbook does not contain any sheets.' };
    }

    const sheet = workbook.Sheets[firstSheetName];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

    if (!rawRows || rawRows.length === 0) {
      return { ok: false, error: 'The uploaded file has no employee rows.' };
    }

    // Build case-insensitive header lookup (stripping UTF-8 BOM if present)
    const headerKeys = Object.keys(rawRows[0]);
    const normalizedHeaderMap = new Map<string, string>();
    for (const h of headerKeys) {
      const cleaned = h.replace(/^\uFEFF/, '').trim().toLowerCase().replace(/\s+/g, '_');
      normalizedHeaderMap.set(cleaned, h);
    }

    const missingColumns: string[] = [];
    const columnKeyMap = new Map<keyof EmployeeRecord, string>();

    for (const reqCol of REQUIRED_COLUMNS) {
      const match = normalizedHeaderMap.get(reqCol.toLowerCase());
      if (!match) {
        missingColumns.push(reqCol);
      } else {
        columnKeyMap.set(reqCol, match);
      }
    }

    if (missingColumns.length > 0) {
      return {
        ok: false,
        error: `Missing ${missingColumns.length} required column${missingColumns.length === 1 ? '' : 's'}: ${missingColumns.join(', ')}.`,
        missingColumns,
      };
    }

    const getVal = (row: Record<string, unknown>, col: keyof EmployeeRecord) => {
      const actualKey = columnKeyMap.get(col)!;
      return row[actualKey];
    };

    const records: EmployeeRecord[] = rawRows
      .filter((row) => String(getVal(row, 'Employee_ID') ?? '').trim() !== '')
      .map((row, idx) => {
        const attrition = normalizeYesNo(getVal(row, 'Attrition'));
        const isExit = attrition === 'Yes';

        return {
          Employee_ID: String(getVal(row, 'Employee_ID') ?? `ROW-${idx + 1}`).trim(),
          Department: String(getVal(row, 'Department') ?? 'Unspecified').trim() || 'Unspecified',
          Job_Level: String(getVal(row, 'Job_Level') ?? 'Unspecified').trim() || 'Unspecified',
          Location: String(getVal(row, 'Location') ?? 'Unspecified').trim() || 'Unspecified',
          Gender: String(getVal(row, 'Gender') ?? 'Unspecified').trim() || 'Unspecified',
          Age: toOptionalNumber(getVal(row, 'Age')),
          Tenure_Years: toOptionalNumber(getVal(row, 'Tenure_Years')),
          Annual_CTC_Lakh: toOptionalNumber(getVal(row, 'Annual_CTC_Lakh')),
          Work_Mode: String(getVal(row, 'Work_Mode') ?? 'Unspecified').trim() || 'Unspecified',
          Commute_Minutes: toOptionalNumber(getVal(row, 'Commute_Minutes')),
          Overtime: normalizeYesNo(getVal(row, 'Overtime')),
          Job_Satisfaction: toOptionalNumber(getVal(row, 'Job_Satisfaction')),
          Work_Life_Balance: toOptionalNumber(getVal(row, 'Work_Life_Balance')),
          Manager_Rating: toOptionalNumber(getVal(row, 'Manager_Rating')),
          Performance_Rating: toOptionalNumber(getVal(row, 'Performance_Rating')),
          Years_Since_Promotion: toOptionalNumber(getVal(row, 'Years_Since_Promotion')),
          Training_Hours: toOptionalNumber(getVal(row, 'Training_Hours')),
          Attrition: attrition,
          Exit_Date: normalizeDate(getVal(row, 'Exit_Date'), isExit),
          Exit_Type: normalizeExitType(getVal(row, 'Exit_Type'), isExit),
          Exit_Reason: isExit ? String(getVal(row, 'Exit_Reason') ?? '').trim() : '',
        };
      });

    if (records.length === 0) {
      return { ok: false, error: 'No valid employee rows with an Employee_ID were found.' };
    }

    return { ok: true, records, fileName: file.name };
  } catch (err) {
    return {
      ok: false,
      error: `Could not read the file (${err instanceof Error ? err.message : 'invalid format'}). Please check that it is a valid .csv or .xlsx file.`,
    };
  }
}

export function downloadFilteredCsv(records: EmployeeRecord[]): void {
  const worksheet = XLSX.utils.json_to_sheet(records, { header: [...REQUIRED_COLUMNS] });
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `AttritionLens_Filtered_Data_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadFilteredExcel(records: EmployeeRecord[]): void {
  const worksheet = XLSX.utils.json_to_sheet(records, { header: [...REQUIRED_COLUMNS] });
  worksheet['!cols'] = REQUIRED_COLUMNS.map((col) => ({
    wch: Math.max(col.length + 2, col === 'Exit_Reason' ? 28 : 15),
  }));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Filtered_Attrition_Data');
  XLSX.writeFile(
    workbook,
    `AttritionLens_Filtered_Data_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}

interface PdfExportPayload {
  story: StoryData;
  kpis: KpiMetrics;
  companyKpis: KpiMetrics;
  filters: FilterState;
  datasetName: string;
  chartsElement: HTMLElement | null;
}

export async function downloadStoryPdf({
  story,
  kpis,
  companyKpis,
  filters,
  datasetName,
  chartsElement,
}: PdfExportPayload): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 16;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 16) {
      doc.addPage();
      y = 16;
    }
  };

  // Title banner
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('AttritionLens: HR Attrition Story Desk', margin, y);
  y += 6.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const filterLabels = getActiveFilterLabels(filters);
  const scopeStr = filterLabels.length > 0 ? filterLabels.join('  |  ') : 'All employees (no filters applied)';
  doc.text(`Dataset: ${datasetName}   |   Generated: ${new Date().toLocaleDateString('en-GB')}`, margin, y);
  y += 4.5;
  const scopeLines = doc.splitTextToSize(`Scope: ${scopeStr}`, contentWidth);
  doc.text(scopeLines, margin, y);
  y += scopeLines.length * 4.2 + 3;

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // 6 KPI Summary Grid (3 x 2)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Executive KPI Summary (Selection vs. Company-Wide)', margin, y);
  y += 5;

  const kpiCards = [
    {
      label: 'Headcount',
      val: formatNum(kpis.headcount),
      sub: `Company: ${formatNum(companyKpis.headcount)}`,
      warm: false,
    },
    {
      label: 'Total Exits',
      val: formatNum(kpis.exits),
      sub: `Company: ${formatNum(companyKpis.exits)}`,
      warm: true,
    },
    {
      label: 'Attrition Rate',
      val: formatPct(kpis.attritionRate),
      sub: `Company: ${formatPct(companyKpis.attritionRate)}`,
      warm: true,
    },
    {
      label: 'Voluntary Share',
      val: kpis.exits > 0 ? formatPct(kpis.voluntaryShare) : '—',
      sub: `Company: ${formatPct(companyKpis.voluntaryShare)}`,
      warm: false,
    },
    {
      label: 'Avg Tenure of Leavers',
      val: kpis.avgTenureLeavers !== null ? `${kpis.avgTenureLeavers.toFixed(1)} yrs` : '—',
      sub:
        companyKpis.avgTenureLeavers !== null
          ? `Company: ${companyKpis.avgTenureLeavers.toFixed(1)} yrs`
          : 'Company: —',
      warm: false,
    },
    {
      label: 'High Performers Left (4–5)',
      val: formatNum(kpis.highPerformerExits),
      sub: `Rate: ${formatPct(kpis.highPerformerAttritionRate)} (Co: ${formatNum(companyKpis.highPerformerExits)})`,
      warm: true,
    },
  ];

  const cardGap = 4;
  const cardW = (contentWidth - cardGap * 2) / 3;
  const cardH = 19;

  kpiCards.forEach((card, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = margin + col * (cardW + cardGap);
    const cy = y + row * (cardH + 3.5);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, cy, cardW, cardH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, x + 3, cy + 5.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    if (card.warm) doc.setTextColor(185, 56, 21);
    else doc.setTextColor(15, 23, 42);
    doc.text(card.val, x + 3, cy + 11.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(card.sub, x + 3, cy + 16.5);
  });

  y += cardH * 2 + 11;

  // Story Panel: Headline, Context, Insights, Actions, KPIs
  const writeSectionTitle = (title: string) => {
    ensureSpace(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(29, 78, 216);
    doc.text(title, margin, y);
    y += 5;
  };

  const writeParagraph = (text: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(text, contentWidth);
    ensureSpace(lines.length * 4.5 + 3);
    doc.text(lines, margin, y);
    y += lines.length * 4.5 + 3;
  };

  writeSectionTitle('1. Headline Finding');
  writeParagraph(story.headline, true);

  writeSectionTitle('2. Context');
  writeParagraph(story.context);

  writeSectionTitle('3. Top 3 Insights (Associations, Not Proven Causes)');
  story.insights.forEach((ins, idx) => {
    writeParagraph(`${idx + 1}. ${ins}`);
  });

  writeSectionTitle('4. Prioritized Recommended Actions');
  story.actions.forEach((act) => {
    ensureSpace(18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    const headLines = doc.splitTextToSize(`Priority ${act.priority}: ${act.title}`, contentWidth);
    doc.text(headLines, margin, y);
    y += headLines.length * 4.4;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(71, 85, 105);
    const metaLines = doc.splitTextToSize(
      `Owner: ${act.owner}   |   Timeline: ${act.timeline}   |   Success Metric: ${act.successMetric}`,
      contentWidth
    );
    doc.text(metaLines, margin, y);
    y += metaLines.length * 4.1;

    const ratLines = doc.splitTextToSize(act.rationale, contentWidth);
    doc.text(ratLines, margin, y);
    y += ratLines.length * 4.1 + 3;
  });

  writeSectionTitle('5. How Success Is Measured (Monthly KPIs)');
  story.monthlyKpis.forEach((m, idx) => {
    writeParagraph(`${idx + 1}. ${m.name} — ${m.target} (${m.cadence})`);
  });

  // Capture charts section via html2canvas (safe against oklch via hex-styled clone)
  if (chartsElement) {
    try {
      const chartCards = Array.from(
        chartsElement.querySelectorAll<HTMLElement>('[data-pdf-chart="true"]')
      );
      const targets = chartCards.length > 0 ? chartCards : [chartsElement];

      doc.addPage();
      y = 16;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text('Visual Analytics Snapshot', margin, y);
      y += 6;

      for (const el of targets) {
        const canvas = await html2canvas(el, {
          scale: 1.6,
          backgroundColor: '#FFFFFF',
          useCORS: true,
          logging: false,
          onclone: (clonedDoc) => {
            // Strip oklch/oklab/color-mix functions from cloned stylesheets so html2canvas never throws
            const styleTags = Array.from(clonedDoc.querySelectorAll('style'));
            for (const tag of styleTags) {
              if (tag.textContent && /(oklch|oklab|color-mix)\(/i.test(tag.textContent)) {
                tag.textContent = tag.textContent
                  .replace(/color-mix\([^;{}]*\)/gi, 'rgba(15, 23, 42, 0.12)')
                  .replace(/oklch\([^)]*\)/gi, '#334155')
                  .replace(/oklab\([^)]*\)/gi, '#334155');
              }
            }
            const linkTags = Array.from(
              clonedDoc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')
            );
            for (const link of linkTags) {
              try {
                const sheet = link.sheet;
                if (!sheet) continue;
                const rules = Array.from(sheet.cssRules || []);
                let sanitized = '';
                for (const rule of rules) {
                  sanitized += rule.cssText + '\n';
                }
                if (/(oklch|oklab|color-mix)\(/i.test(sanitized)) {
                  const replacement = clonedDoc.createElement('style');
                  replacement.textContent = sanitized
                    .replace(/color-mix\([^;{}]*\)/gi, 'rgba(15, 23, 42, 0.12)')
                    .replace(/oklch\([^)]*\)/gi, '#334155')
                    .replace(/oklab\([^)]*\)/gi, '#334155');
                  link.replaceWith(replacement);
                }
              } catch {
                // Cross-origin stylesheet (e.g., Google Fonts) — safe to keep as-is
              }
            }
          },
        });

        const imgData = canvas.toDataURL('image/png');
        const aspect = canvas.height / canvas.width;
        const imgW = contentWidth;
        const imgH = Math.min(pageHeight - 36, imgW * aspect);

        if (y + imgH > pageHeight - 16) {
          doc.addPage();
          y = 16;
        }

        doc.addImage(imgData, 'PNG', margin, y, imgW, imgH);
        y += imgH + 5;
      }
    } catch (captureErr) {
      console.warn('Chart rasterization skipped during PDF export:', captureErr);
    }
  }

  // Footer disclaimer on every page
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Synthetic classroom data. Associations, not proven causes. Not for decisions about any individual.',
      margin,
      pageHeight - 8
    );
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - margin - 18, pageHeight - 8);
  }

  doc.save(`AttritionLens_Executive_Brief_${new Date().toISOString().slice(0, 10)}.pdf`);
}
