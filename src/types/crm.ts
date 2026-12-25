export type MediaType = 'Video' | 'Photo' | 'Video & Photo' | 'Khác';

export type JobStatus =
  | 'Báo giá'
  | 'Pre-production'
  | 'Onset'
  | 'Post-production'
  | 'Hoàn thành'
  | 'Đã thanh toán'
  | 'Hủy';

export const MEDIA_TYPE_OPTIONS: MediaType[] = [
  'Video',
  'Photo',
  'Video & Photo',
  'Khác',
];

export const JOB_STATUS_OPTIONS: JobStatus[] = [
  'Báo giá',
  'Pre-production',
  'Onset',
  'Post-production',
  'Hoàn thành',
  'Đã thanh toán',
  'Hủy',
];

export const ACTIVE_PRODUCTION_STATUSES: JobStatus[] = [
  'Báo giá',
  'Pre-production',
  'Onset',
  'Post-production',
];

export interface MediaJob {
  id: string;
  name: string;
  client: string;
  mediaType: MediaType;
  status: JobStatus;
  createdDate: string; // YYYY-MM-DD or ""
  quoteDate: string; // YYYY-MM-DD or ""
  onsetDate: string; // YYYY-MM-DD or ""
  deadline: string; // YYYY-MM-DD or ""
  quoteAmount: number;
  depositAmount: number;
  debtAmount: number;
  costAmount: number;
  profitAmount: number;
  notes: string;
  sortOrder: number;
}

export interface ProductionNote {
  id: string;
  jobId: string; // "" for standalone note
  title: string;
  content: string;
  pinned: boolean;
  updatedAt: string;
}

export type ExpenseCategory = 'Outsource' | 'Thiết bị' | 'Cashback' | 'Khác';

export const EXPENSE_CATEGORY_OPTIONS: ExpenseCategory[] = [
  'Outsource',
  'Thiết bị',
  'Cashback',
  'Khác',
];

export interface JobExpense {
  id: string;
  jobId: string;
  partnerName: string;
  category: ExpenseCategory;
  roleNote: string;
  amount: number;
  paid: boolean;
  paidDate: string; // YYYY-MM-DD or ""
}

export interface JobExpenseInput {
  id?: string;
  jobId: string;
  partnerName: string;
  category: ExpenseCategory;
  roleNote: string;
  amount: number;
  paid: boolean;
  paidDate: string;
}

export type CrmViewSection =
  | 'dashboard'
  | 'jobs'
  | 'board'
  | 'debt'
  | 'partners'
  | 'clients'
  | 'schedule'
  | 'notes';

export type SyncState =
  | 'local'
  | 'connecting'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error';

export type ThemeMode = 'light' | 'dark';

export interface MediaJobInput {
  name: string;
  client: string;
  mediaType: MediaType;
  status: JobStatus;
  createdDate: string;
  quoteDate: string;
  onsetDate: string;
  deadline: string;
  quoteAmount: number;
  depositAmount: number;
  debtAmount: number;
  costAmount: number;
  profitAmount: number;
  notes: string;
}

export const FIELD_LIMITS = {
  nameMax: 200,
  clientMax: 120,
  partnerNameMax: 120,
  roleNoteMax: 200,
  dateMax: 32,
  notesMax: 2000,
  noteTitleMax: 200,
  noteContentMax: 10000,
  moneyMax: 10000000000,
} as const;
