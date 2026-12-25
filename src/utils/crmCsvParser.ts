import {
  ACTIVE_PRODUCTION_STATUSES,
  EXPENSE_CATEGORY_OPTIONS,
  ExpenseCategory,
  FIELD_LIMITS,
  JOB_STATUS_OPTIONS,
  JobExpense,
  JobStatus,
  MEDIA_TYPE_OPTIONS,
  MediaJob,
  MediaType,
} from '../types/crm';

export function formatVND(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toLocaleString('vi-VN')} ₫`;
}

export function formatShortVND(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const millions = abs / 1_000_000;
    const formatted =
      Number.isInteger(millions) ? millions.toString() : millions.toFixed(1);
    return `${sign}${formatted.replace('.', ',')}tr`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}k`;
  }
  return `${sign}${abs} ₫`;
}

export function formatDateDMY(iso: string): string {
  if (!iso) return '—';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getMonthKey(job: MediaJob): string {
  const dateStr =
    job.onsetDate || job.quoteDate || job.deadline || job.createdDate;
  if (!dateStr || dateStr.length < 7) return 'Chưa có ngày';
  const [y, m] = dateStr.split('-');
  return `${m}/${y}`;
}

export function getSortableMonthKey(job: MediaJob): string {
  const dateStr =
    job.onsetDate || job.quoteDate || job.deadline || job.createdDate;
  if (!dateStr || dateStr.length < 7) return '0000-00';
  return dateStr.slice(0, 7);
}

export function parseVNDString(raw: string): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[^0-9-]/g, '');
  const val = Number(cleaned);
  return Number.isFinite(val) ? val : 0;
}

export function parseVNDateToISO(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const datePart = trimmed.split(' ')[0];
  const match = datePart.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return '';
  const dd = match[1].padStart(2, '0');
  const mm = match[2].padStart(2, '0');
  const yyyy = match[3];
  return `${yyyy}-${mm}-${dd}`;
}

export function parseCSVRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\n') {
        row.push(field.replace(/\r$/, ''));
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.replace(/\r$/, ''));
    rows.push(row);
  }
  return rows;
}

export function normalizeMediaType(raw: string): MediaType {
  const trimmed = raw.trim();
  if (MEDIA_TYPE_OPTIONS.includes(trimmed as MediaType)) {
    return trimmed as MediaType;
  }
  if (/video/i.test(trimmed) && /photo/i.test(trimmed)) return 'Video & Photo';
  if (/video/i.test(trimmed)) return 'Video';
  if (/photo|chụp/i.test(trimmed)) return 'Photo';
  return 'Khác';
}

export function normalizeJobStatus(raw: string): JobStatus {
  const trimmed = raw.trim();
  if (JOB_STATUS_OPTIONS.includes(trimmed as JobStatus)) {
    return trimmed as JobStatus;
  }
  if (/hủy|huỷ/i.test(trimmed)) return 'Hủy';
  if (/thanh toán/i.test(trimmed)) return 'Đã thanh toán';
  if (/hoàn thành/i.test(trimmed)) return 'Hoàn thành';
  if (/post/i.test(trimmed)) return 'Post-production';
  if (/onset/i.test(trimmed)) return 'Onset';
  if (/pre/i.test(trimmed)) return 'Pre-production';
  return 'Báo giá';
}

export function normalizeExpenseCategory(raw: string): ExpenseCategory {
  const trimmed = raw.trim();
  if (EXPENSE_CATEGORY_OPTIONS.includes(trimmed as ExpenseCategory)) {
    return trimmed as ExpenseCategory;
  }
  if (/outsource|os\b|dựng|quay|chụp/i.test(trimmed)) return 'Outsource';
  if (/thiết bị|gear|đèn|máy|thuê/i.test(trimmed)) return 'Thiết bị';
  if (/cash\s*back|hoa hồng|agency/i.test(trimmed)) return 'Cashback';
  return 'Khác';
}

export function clampMoney(val: number): number {
  if (!Number.isFinite(val) || val < 0) return 0;
  return Math.min(Math.round(val), FIELD_LIMITS.moneyMax);
}

export function clampProfit(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(
    -FIELD_LIMITS.moneyMax,
    Math.min(Math.round(val), FIELD_LIMITS.moneyMax)
  );
}

export function computeJobDebt(
  quoteAmount: number,
  depositAmount: number,
  status: JobStatus
): number {
  if (status === 'Đã thanh toán' || status === 'Hủy') return 0;
  const safeQuote = clampMoney(quoteAmount);
  const safeDeposit = clampMoney(depositAmount);
  return clampMoney(Math.max(0, safeQuote - safeDeposit));
}

export function getJobSortTier(job: MediaJob): number {
  if (ACTIVE_PRODUCTION_STATUSES.includes(job.status)) return 0;
  if (job.status === 'Hoàn thành') return 1;
  if (job.status === 'Đã thanh toán') return 2;
  return 3; // Hủy
}

export function compareJobsAutoSort(a: MediaJob, b: MediaJob): number {
  const tierDiff = getJobSortTier(a) - getJobSortTier(b);
  if (tierDiff !== 0) return tierDiff;

  // Active & Hoàn thành: highest unpaid debt first, then newest job first
  if (getJobSortTier(a) <= 1) {
    const debtDiff = b.debtAmount - a.debtAmount;
    if (debtDiff !== 0) return debtDiff;
  }

  // Paid & Cancelled (or tie-breaker): newest job first
  return b.sortOrder - a.sortOrder;
}

export function parseCrmCsvText(csvText: string): MediaJob[] {
  const rows = parseCSVRows(csvText);
  // Find header row containing "Tên Dự Án"
  const headerIdx = rows.findIndex((r) =>
    r.some((cell) => cell.toLowerCase().includes('tên dự án'))
  );
  const startIdx = headerIdx >= 0 ? headerIdx + 1 : 0;
  const headerRow = headerIdx >= 0 ? rows[headerIdx] : [];
  const nameCol =
    headerIdx >= 0
      ? Math.max(
          0,
          headerRow.findIndex((c) => c.toLowerCase().includes('tên dự án'))
        )
      : 2;
  const offset = nameCol - 2; // Original sheet has blank column A (offset = 0)

  const jobs: MediaJob[] = [];
  let sortIndex = 0;

  for (let i = startIdx; i < rows.length; i++) {
    const r = rows[i];
    const col = (idx: number) => (r[idx + offset] ?? '').trim();
    const name = col(2).slice(0, FIELD_LIMITS.nameMax);
    if (!name) continue;

    const status = normalizeJobStatus(col(5));
    const quoteAmount = clampMoney(parseVNDString(col(9)));
    const depositAmount = clampMoney(parseVNDString(col(10)));
    const debtAmount = computeJobDebt(quoteAmount, depositAmount, status);
    const costAmount = clampMoney(parseVNDString(col(12)));
    const rawProfit = col(13);
    const profitAmount = rawProfit
      ? clampProfit(parseVNDString(rawProfit))
      : status === 'Hủy'
      ? 0
      : clampProfit(quoteAmount - costAmount);

    jobs.push({
      id: `job_csv_${String(sortIndex + 1).padStart(3, '0')}`,
      name,
      client: col(3).slice(0, FIELD_LIMITS.clientMax),
      mediaType: normalizeMediaType(col(4)),
      status,
      createdDate: parseVNDateToISO(col(1)),
      quoteDate: parseVNDateToISO(col(6)),
      onsetDate: parseVNDateToISO(col(7)),
      deadline: parseVNDateToISO(col(8)),
      quoteAmount,
      depositAmount,
      debtAmount,
      costAmount,
      profitAmount,
      notes: (r[14 + offset] ?? '').trim().slice(0, FIELD_LIMITS.notesMax),
      sortOrder: sortIndex,
    });
    sortIndex += 1;
  }

  return jobs;
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportJobsToCsv(jobs: MediaJob[]): string {
  const header = [
    'Ngày tạo',
    'Tên Dự Án/Nhãn Hàng',
    'Liên Hệ',
    'Loại Hình',
    'Tình Trạng',
    'Ngày Chốt Giá',
    'Ngày Onset',
    'Deadline',
    'Tổng Báo Giá',
    'Cọc',
    'Công nợ',
    'Chi Phí',
    'Lợi Nhuận',
    'Ghi Chú',
  ];

  const lines = [header.map(escapeCsvCell).join(',')];

  for (const job of jobs) {
    const row = [
      job.createdDate ? formatDateDMY(job.createdDate) : '',
      job.name,
      job.client,
      job.mediaType === 'Khác' ? '' : job.mediaType,
      job.status,
      job.quoteDate ? formatDateDMY(job.quoteDate) : '',
      job.onsetDate ? formatDateDMY(job.onsetDate) : '',
      job.deadline ? formatDateDMY(job.deadline) : '',
      String(job.quoteAmount),
      job.depositAmount > 0 ? String(job.depositAmount) : '',
      String(job.debtAmount),
      String(job.costAmount),
      String(job.profitAmount),
      job.notes,
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  // BOM so Excel/Numbers on macOS reads Vietnamese UTF-8 properly
  return `\uFEFF${lines.join('\n')}`;
}

export function exportExpensesToCsv(
  expenses: JobExpense[],
  jobsById: Map<string, MediaJob>
): string {
  const header = [
    'Dự Án',
    'Khách Hàng / Agency',
    'Tháng',
    'Đối Tác',
    'Danh Mục',
    'Vai Trò / Ghi Chú',
    'Số Tiền (VNĐ)',
    'Trạng Thái Trả',
    'Ngày Đã Trả',
  ];

  const lines = [header.map(escapeCsvCell).join(',')];

  for (const exp of expenses) {
    const job = jobsById.get(exp.jobId);
    const row = [
      job?.name ?? exp.jobId,
      job?.client ?? '',
      job ? getMonthKey(job) : '',
      exp.partnerName,
      exp.category,
      exp.roleNote,
      String(exp.amount),
      exp.paid ? 'Đã trả' : 'Chưa trả',
      exp.paidDate ? formatDateDMY(exp.paidDate) : '',
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  return `\uFEFF${lines.join('\n')}`;
}
