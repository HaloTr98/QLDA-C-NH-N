import { Calculator, Check, Lock, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import {
  EXPENSE_CATEGORY_OPTIONS,
  ExpenseCategory,
  FIELD_LIMITS,
  JOB_STATUS_OPTIONS,
  JobExpense,
  JobExpenseInput,
  JobStatus,
  MEDIA_TYPE_OPTIONS,
  MediaJob,
  MediaJobInput,
  MediaType,
} from '../../types/crm';
import { computeJobDebt, formatVND } from '../../utils/crmCsvParser';
import { getTodayISO } from '../../utils/dateUtils';

interface JobDrawerProps {
  job: MediaJob | null;
  jobExpenses: JobExpense[];
  defaultOnsetDate?: string;
  existingClients: string[];
  existingPartners: string[];
  onClose: () => void;
  onSave: (
    input: MediaJobInput,
    jobExpenses: JobExpenseInput[]
  ) => Promise<void>;
  onDelete?: (jobId: string) => Promise<void>;
}

interface DraftExpenseRow {
  localKey: string;
  id?: string;
  partnerName: string;
  category: ExpenseCategory;
  roleNote: string;
  amount: number;
  paid: boolean;
  paidDate: string;
}

export function JobDrawer({
  job,
  jobExpenses,
  defaultOnsetDate = '',
  existingClients,
  existingPartners,
  onClose,
  onSave,
  onDelete,
}: JobDrawerProps) {
  const [name, setName] = useState(job?.name ?? '');
  const [client, setClient] = useState(job?.client ?? '');
  const [mediaType, setMediaType] = useState<MediaType>(
    job?.mediaType ?? 'Video'
  );
  const [status, setStatus] = useState<JobStatus>(
    job?.status ?? 'Post-production'
  );
  const [createdDate, setCreatedDate] = useState(
    job?.createdDate ?? getTodayISO()
  );
  const [quoteDate, setQuoteDate] = useState(job?.quoteDate ?? getTodayISO());
  const [onsetDate, setOnsetDate] = useState(
    job?.onsetDate ?? defaultOnsetDate
  );
  const [deadline, setDeadline] = useState(job?.deadline ?? '');

  const [quoteAmount, setQuoteAmount] = useState<number>(job?.quoteAmount ?? 0);
  const [depositAmount, setDepositAmount] = useState<number>(
    job?.depositAmount ?? 0
  );
  const [costAmount, setCostAmount] = useState<number>(job?.costAmount ?? 0);
  const [profitAmount, setProfitAmount] = useState<number>(
    job?.profitAmount ?? 0
  );
  const [notes, setNotes] = useState(job?.notes ?? '');
  const [expenseRows, setExpenseRows] = useState<DraftExpenseRow[]>(() =>
    jobExpenses.map((e) => ({
      localKey: e.id,
      id: e.id,
      partnerName: e.partnerName,
      category: e.category,
      roleNote: e.roleNote,
      amount: e.amount,
      paid: e.paid,
      paidDate: e.paidDate,
    }))
  );

  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const hasItemizedExpenses = expenseRows.length > 0;
  const effectiveCostAmount = hasItemizedExpenses
    ? expenseRows.reduce((sum, row) => sum + Math.max(0, row.amount), 0)
    : costAmount;

  const computedDebt = computeJobDebt(quoteAmount, depositAmount, status);

  const debtFormulaNote =
    status === 'Đã thanh toán'
      ? 'Tự động = 0 ₫ (Đã thanh toán)'
      : status === 'Hủy'
      ? 'Tự động = 0 ₫ (Dự án đã hủy)'
      : 'Tự động = Báo giá − Cọc';

  const recalculateProfit = (
    nextQuote = quoteAmount,
    nextCost = effectiveCostAmount,
    nextStatus = status
  ) => {
    if (nextStatus === 'Hủy') {
      setProfitAmount(0);
      return;
    }
    setProfitAmount(nextQuote - nextCost);
  };

  const handleStatusChange = (nextStatus: JobStatus) => {
    setStatus(nextStatus);
    recalculateProfit(quoteAmount, effectiveCostAmount, nextStatus);
  };

  const handleAddExpenseRow = () => {
    const nextRow: DraftExpenseRow = {
      localKey: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      partnerName: '',
      category: 'Outsource',
      roleNote: '',
      amount: 0,
      paid: status === 'Đã thanh toán',
      paidDate: status === 'Đã thanh toán' ? getTodayISO() : '',
    };
    const nextRows = [...expenseRows, nextRow];
    setExpenseRows(nextRows);
    const nextTotal = nextRows.reduce((s, r) => s + Math.max(0, r.amount), 0);
    setCostAmount(nextTotal);
    recalculateProfit(quoteAmount, nextTotal, status);
  };

  const handleUpdateExpenseRow = (
    localKey: string,
    patch: Partial<DraftExpenseRow>
  ) => {
    const nextRows = expenseRows.map((row) =>
      row.localKey === localKey ? { ...row, ...patch } : row
    );
    setExpenseRows(nextRows);
    const nextTotal = nextRows.reduce((s, r) => s + Math.max(0, r.amount), 0);
    setCostAmount(nextTotal);
    recalculateProfit(quoteAmount, nextTotal, status);
  };

  const handleRemoveExpenseRow = (localKey: string) => {
    const nextRows = expenseRows.filter((row) => row.localKey !== localKey);
    setExpenseRows(nextRows);
    const nextTotal = nextRows.reduce((s, r) => s + Math.max(0, r.amount), 0);
    setCostAmount(nextTotal);
    recalculateProfit(quoteAmount, nextTotal, status);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const cleanedExpenses: JobExpenseInput[] = expenseRows
        .filter((r) => r.partnerName.trim() !== '' || r.amount > 0)
        .map((r) => ({
          id: r.id,
          jobId: job?.id ?? '',
          partnerName: r.partnerName.trim() || 'Chi phí phát sinh',
          category: r.category,
          roleNote: r.roleNote.trim(),
          amount: Math.max(0, r.amount),
          paid: r.paid,
          paidDate: r.paid ? r.paidDate || getTodayISO() : '',
        }));

      const finalCost =
        cleanedExpenses.length > 0
          ? cleanedExpenses.reduce((s, r) => s + r.amount, 0)
          : costAmount;

      await onSave(
        {
          name: name.trim(),
          client: client.trim(),
          mediaType,
          status,
          createdDate,
          quoteDate,
          onsetDate,
          deadline,
          quoteAmount,
          depositAmount,
          debtAmount: computedDebt,
          costAmount: finalCost,
          profitAmount,
          notes,
        },
        cleanedExpenses
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={job ? 'Chỉnh sửa dự án Media' : 'Thêm dự án Media mới'}
    >
      <div
        className="fixed inset-0 bg-[#0B1026]/45 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <form
        onSubmit={handleSubmit}
        className="glass-modal relative z-10 flex h-full w-full max-w-xl flex-col sm:rounded-l-3xl"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-white/60 px-6 py-4 pt-[max(1rem,env(safe-area-inset-top))] dark:border-white/10">
          <h2 className="text-base font-bold text-slate-900 dark:text-[#E2EEF5]">
            {job ? 'Chi tiết dự án Media' : 'Thêm dự án Media mới'}
          </h2>
          <div className="flex items-center gap-2">
            {job && status !== 'Đã thanh toán' && (
              <button
                type="button"
                onClick={() => handleStatusChange('Đã thanh toán')}
                className="inline-flex items-center gap-1 rounded-xl border border-teal-500/45 bg-teal-500/12 px-2.5 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-500/20 whitespace-nowrap dark:border-[#2CE6B8]/40 dark:bg-[#2CE6B8]/15 dark:text-[#2CE6B8]"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Đã thanh toán</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-500 hover:bg-white/60 dark:text-[#E2EEF5]/70 dark:hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Fields */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Core Identity */}
          <div className="space-y-4">
            <div>
              <label
                htmlFor="job-name"
                className="block text-xs font-semibold text-slate-700 dark:text-[#E2EEF5]/85"
              >
                Tên Dự Án / Nhãn Hàng
              </label>
              <input
                id="job-name"
                type="text"
                required
                autoFocus
                maxLength={FIELD_LIMITS.nameMax}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ví dụ: [EVENT] SUNHOUSE x ..."
                className="glass-input mt-1.5 h-9.5 w-full rounded-xl px-3 text-sm text-slate-900 focus:outline-none dark:text-[#E2EEF5]"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="job-client"
                  className="block text-xs font-semibold text-slate-700 dark:text-[#E2EEF5]/85"
                >
                  Liên Hệ / Agency
                </label>
                <input
                  id="job-client"
                  type="text"
                  list="crm-clients-list"
                  maxLength={FIELD_LIMITS.clientMax}
                  value={client}
                  onChange={(e) => setClient(e.target.value)}
                  placeholder="TIDO, BeeZ_AHOAN..."
                  className="glass-input mt-1.5 h-9.5 w-full rounded-xl px-3 text-xs text-slate-900 focus:outline-none dark:text-[#E2EEF5]"
                />
                <datalist id="crm-clients-list">
                  {existingClients.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              <div>
                <label
                  htmlFor="job-type"
                  className="block text-xs font-semibold text-slate-700 dark:text-[#E2EEF5]/85"
                >
                  Loại Hình
                </label>
                <select
                  id="job-type"
                  value={mediaType}
                  onChange={(e) => setMediaType(e.target.value as MediaType)}
                  className="glass-input mt-1.5 h-9.5 w-full rounded-xl px-2.5 text-xs text-slate-900 focus:outline-none dark:text-[#E2EEF5]"
                >
                  {MEDIA_TYPE_OPTIONS.map((m) => (
                    <option key={m} value={m} className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="job-status"
                  className="block text-xs font-semibold text-slate-700 dark:text-[#E2EEF5]/85"
                >
                  Tình Trạng
                </label>
                <select
                  id="job-status"
                  value={status}
                  onChange={(e) =>
                    handleStatusChange(e.target.value as JobStatus)
                  }
                  className="glass-input mt-1.5 h-9.5 w-full rounded-xl px-2.5 text-xs text-slate-900 focus:outline-none dark:text-[#E2EEF5]"
                >
                  {JOB_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st} className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Schedule Dates */}
          <div className="border-t border-white/55 pt-4 dark:border-white/10">
            <div className="mb-3 text-xs font-bold text-slate-800 dark:text-[#E2EEF5]">
              Mốc thời gian sản xuất
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-[#6EB6C7]">
                  Ngày tạo
                </label>
                <input
                  type="date"
                  value={createdDate}
                  onChange={(e) => setCreatedDate(e.target.value)}
                  className="glass-input mt-1 h-8.5 w-full rounded-xl px-2 font-mono text-xs text-slate-800 focus:outline-none dark:text-[#E2EEF5]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-[#6EB6C7]">
                  Ngày chốt giá
                </label>
                <input
                  type="date"
                  value={quoteDate}
                  onChange={(e) => setQuoteDate(e.target.value)}
                  className="glass-input mt-1 h-8.5 w-full rounded-xl px-2 font-mono text-xs text-slate-800 focus:outline-none dark:text-[#E2EEF5]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-[#6EB6C7]">
                  Ngày Onset
                </label>
                <input
                  type="date"
                  value={onsetDate}
                  onChange={(e) => setOnsetDate(e.target.value)}
                  className="glass-input mt-1 h-8.5 w-full rounded-xl px-2 font-mono text-xs text-slate-800 focus:outline-none dark:text-[#E2EEF5]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-[#6EB6C7]">
                  Deadline
                </label>
                <input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="glass-input mt-1 h-8.5 w-full rounded-xl px-2 font-mono text-xs text-slate-800 focus:outline-none dark:text-[#E2EEF5]"
                />
              </div>
            </div>
          </div>

          {/* Financials */}
          <div className="border-t border-white/55 pt-4 dark:border-white/10">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-[#E2EEF5]">
                Tài chính dự án (VNĐ)
              </span>
              <button
                type="button"
                onClick={() => recalculateProfit()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A43A8] hover:text-[#3B62C4] dark:text-[#2CE6B8]"
              >
                <Calculator className="h-3.5 w-3.5" />
                <span>Tự tính lợi nhuận</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-[#6EB6C7]">
                  Tổng Báo Giá
                </label>
                <input
                  type="number"
                  min={0}
                  step={100000}
                  value={quoteAmount}
                  onChange={(e) => {
                    const val = Math.max(0, Number(e.target.value) || 0);
                    setQuoteAmount(val);
                    recalculateProfit(val, effectiveCostAmount, status);
                  }}
                  className="glass-input mt-1 h-9.5 w-full rounded-xl px-2.5 font-mono text-xs text-slate-900 tabular-nums focus:outline-none dark:text-[#E2EEF5]"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 dark:text-[#6EB6C7]">
                  Tiền Cọc
                </label>
                <input
                  type="number"
                  min={0}
                  step={100000}
                  value={depositAmount}
                  onChange={(e) => {
                    const val = Math.max(0, Number(e.target.value) || 0);
                    setDepositAmount(val);
                  }}
                  className="glass-input mt-1 h-9.5 w-full rounded-xl px-2.5 font-mono text-xs text-slate-900 tabular-nums focus:outline-none dark:text-[#E2EEF5]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] text-slate-600 dark:text-[#6EB6C7]">
                    Chi Phí (OS / Thiết bị)
                  </label>
                  {hasItemizedExpenses && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-500 dark:text-[#E2EEF5]/55">
                      <Lock className="h-2.5 w-2.5" />
                      <span>Cộng từ {expenseRows.length} mục</span>
                    </span>
                  )}
                </div>
                {hasItemizedExpenses ? (
                  <div className="mt-1 flex h-9.5 w-full items-center rounded-xl border border-dashed border-[#3B62C4]/40 bg-white/45 px-2.5 font-mono text-xs font-bold text-slate-900 tabular-nums dark:border-[#6EB6C7]/35 dark:bg-white/5 dark:text-[#E2EEF5]">
                    {formatVND(effectiveCostAmount)}
                  </div>
                ) : (
                  <input
                    type="number"
                    min={0}
                    step={100000}
                    value={costAmount}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      setCostAmount(val);
                      recalculateProfit(quoteAmount, val, status);
                    }}
                    className="glass-input mt-1 h-9.5 w-full rounded-xl px-2.5 font-mono text-xs text-slate-900 tabular-nums focus:outline-none dark:text-[#E2EEF5]"
                  />
                )}
              </div>
            </div>

            {/* Itemized Cost & Partner Editor */}
            <div className="mt-4 border-t border-white/45 pt-3.5 dark:border-white/8">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800 dark:text-[#E2EEF5]">
                  Bóc tách chi phí &amp; Đối tác ({expenseRows.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddExpenseRow}
                  className="glass-btn inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-semibold text-[#4A43A8] whitespace-nowrap dark:text-[#2CE6B8]"
                >
                  <Plus className="h-3 w-3" />
                  <span>Thêm khoản chi đối tác</span>
                </button>
              </div>

              <datalist id="drawer-partners-list">
                {existingPartners.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>

              {expenseRows.length === 0 ? (
                <p className="mt-2 text-[11px] text-slate-500 dark:text-[#E2EEF5]/55">
                  Chưa tách khoản chi chi tiết. Bấm &quot;Thêm khoản chi đối tác&quot; để gắn OS, thuê thiết bị hoặc cashback và theo dõi trạng thái đã trả.
                </p>
              ) : (
                <div className="mt-2.5 space-y-2.5">
                  {expenseRows.map((row) => (
                    <div
                      key={row.localKey}
                      className="glass-panel space-y-2 rounded-2xl p-2.5"
                    >
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                        <input
                          type="text"
                          list="drawer-partners-list"
                          maxLength={FIELD_LIMITS.partnerNameMax}
                          value={row.partnerName}
                          onChange={(e) =>
                            handleUpdateExpenseRow(row.localKey, {
                              partnerName: e.target.value,
                            })
                          }
                          placeholder="Tên đối tác (OS Huy, A Thành...)"
                          className="glass-input h-8 rounded-xl px-2.5 text-xs text-slate-900 focus:outline-none sm:col-span-5 dark:text-[#E2EEF5]"
                        />
                        <select
                          aria-label="Danh mục khoản chi"
                          value={row.category}
                          onChange={(e) =>
                            handleUpdateExpenseRow(row.localKey, {
                              category: e.target.value as ExpenseCategory,
                            })
                          }
                          className="glass-input h-8 rounded-xl px-2 text-xs text-slate-800 focus:outline-none sm:col-span-3 dark:text-[#E2EEF5]"
                        >
                          {EXPENSE_CATEGORY_OPTIONS.map((c) => (
                            <option key={c} value={c} className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
                              {c}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={0}
                          step={100000}
                          aria-label="Số tiền khoản chi"
                          value={row.amount}
                          onChange={(e) =>
                            handleUpdateExpenseRow(row.localKey, {
                              amount: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="glass-input h-8 rounded-xl px-2 text-right font-mono text-xs text-slate-900 tabular-nums focus:outline-none sm:col-span-4 dark:text-[#E2EEF5]"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <input
                          type="text"
                          maxLength={FIELD_LIMITS.roleNoteMax}
                          value={row.roleNote}
                          onChange={(e) =>
                            handleUpdateExpenseRow(row.localKey, {
                              roleNote: e.target.value,
                            })
                          }
                          placeholder="Vai trò / ghi chú (Dựng video, thuê máy...)"
                          className="glass-input h-7.5 min-w-[160px] flex-1 rounded-xl px-2.5 text-[11px] text-slate-700 focus:outline-none dark:text-[#E2EEF5]"
                        />

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateExpenseRow(row.localKey, {
                                paid: !row.paid,
                                paidDate: !row.paid ? getTodayISO() : '',
                              })
                            }
                            className={`inline-flex h-7.5 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-semibold whitespace-nowrap ${
                              row.paid
                                ? 'border-teal-500/35 bg-teal-500/12 text-teal-700 dark:border-[#2CE6B8]/35 dark:bg-[#2CE6B8]/15 dark:text-[#2CE6B8]'
                                : 'border-red-400/50 bg-red-500/10 text-red-600 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-400'
                            }`}
                          >
                            {row.paid ? (
                              <>
                                <Check className="h-3 w-3" />
                                <span>Đã trả</span>
                              </>
                            ) : (
                              <span>Chưa trả</span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveExpenseRow(row.localKey)}
                            aria-label="Xóa dòng chi phí"
                            className="flex h-7.5 w-7.5 items-center justify-center rounded-xl text-slate-500 hover:bg-red-500/15 hover:text-red-600 dark:text-[#E2EEF5]/55 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-600 dark:text-[#6EB6C7]">
                    Công Nợ Còn Lại
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 dark:text-[#E2EEF5]/55">
                    <Lock className="h-2.5 w-2.5" />
                    <span>Tự động</span>
                  </span>
                </div>
                <div
                  aria-label="Công nợ tự động tính"
                  className={`mt-1 flex h-9.5 w-full items-center justify-between rounded-xl border border-dashed px-3 font-mono text-xs font-bold tabular-nums ${
                    computedDebt > 0
                      ? 'border-red-400/70 bg-red-500/10 text-red-600 dark:border-red-500/50 dark:bg-red-500/15 dark:text-red-400'
                      : status === 'Đã thanh toán'
                      ? 'border-teal-500/45 bg-teal-500/10 text-teal-700 dark:border-[#2CE6B8]/40 dark:bg-[#2CE6B8]/12 dark:text-[#2CE6B8]'
                      : 'border-white/60 bg-white/40 text-slate-500 dark:border-white/15 dark:bg-white/5 dark:text-[#E2EEF5]/55'
                  }`}
                >
                  <span>{formatVND(computedDebt)}</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-600 dark:text-[#E2EEF5]/60">
                  {debtFormulaNote}
                </p>
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 dark:text-[#6EB6C7]">
                  Lợi Nhuận Ròng
                </label>
                <input
                  type="number"
                  step={100000}
                  value={profitAmount}
                  onChange={(e) => setProfitAmount(Number(e.target.value) || 0)}
                  className="glass-input mt-1 h-9.5 w-full rounded-xl px-3 font-mono text-xs font-bold text-teal-700 tabular-nums focus:outline-none dark:text-[#2CE6B8]"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-[#E2EEF5]/55">
                  Mặc định: Báo giá − Chi phí
                </p>
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-600 tabular-nums dark:text-[#E2EEF5]/65">
              <span>Báo giá: {formatVND(quoteAmount)}</span>
              <span aria-hidden="true">·</span>
              <span>Chi phí: {formatVND(effectiveCostAmount)}</span>
              <span aria-hidden="true">·</span>
              <span className={computedDebt > 0 ? 'font-bold text-red-600 dark:text-red-400' : ''}>
                Công nợ: {formatVND(computedDebt)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-teal-700 dark:text-[#2CE6B8]">
                Lợi nhuận: {formatVND(profitAmount)}
              </span>
            </div>
          </div>

          {/* Notes */}
          <div className="border-t border-white/55 pt-4 dark:border-white/10">
            <label
              htmlFor="job-notes"
              className="block text-xs font-bold text-slate-800 dark:text-[#E2EEF5]"
            >
              Ghi Chú (Chi tiết OS, thiết bị, cash back, lưu ý dựng)
            </label>
            <textarea
              id="job-notes"
              rows={4}
              maxLength={FIELD_LIMITS.notesMax}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ví dụ:&#10;OS Huy dựng 1m&#10;Thiết bị A Thành 1m"
              className="glass-input mt-2 w-full rounded-2xl p-3 text-sm leading-relaxed text-slate-800 focus:outline-none dark:text-[#E2EEF5]"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/60 px-6 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] dark:border-white/10">
          <div>
            {job && onDelete && (
              <>
                {confirmDelete ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        await onDelete(job.id);
                        onClose();
                      }}
                      className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
                    >
                      Xác nhận xóa
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="glass-btn rounded-xl px-2.5 py-1.5 text-xs text-slate-700 dark:text-[#E2EEF5]"
                    >
                      Hủy
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-red-500/15 hover:text-red-600 dark:text-[#E2EEF5]/70 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Xóa dự án</span>
                  </button>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="glass-btn rounded-xl px-4 py-2 text-xs font-semibold text-slate-700 dark:text-[#E2EEF5]"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="glass-btn-primary rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
            >
              {saving ? 'Đang lưu...' : job ? 'Lưu thay đổi' : 'Tạo dự án'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
