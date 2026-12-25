import {
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  EXPENSE_CATEGORY_OPTIONS,
  ExpenseCategory,
  FIELD_LIMITS,
  JobExpense,
  JobExpenseInput,
  MediaJob,
} from '../../types/crm';
import {
  compareJobsAutoSort,
  exportExpensesToCsv,
  formatDateDMY,
  formatShortVND,
  formatVND,
  getMonthKey,
  getSortableMonthKey,
} from '../../utils/crmCsvParser';
import { getTodayISO } from '../../utils/dateUtils';

type SubTab = 'partners' | 'ledger' | 'analytics';
type PaidFilter = 'all' | 'unpaid' | 'paid';

interface CostsAndPartnersViewProps {
  jobs: MediaJob[];
  expenses: JobExpense[];
  onSelectJob: (job: MediaJob) => void;
  onAddExpense: (input: JobExpenseInput) => Promise<void>;
  onUpdateExpense: (
    expenseId: string,
    input: JobExpenseInput
  ) => Promise<void>;
  onRenamePartner: (oldName: string, newName: string) => Promise<number>;
  onToggleExpensePaid: (expenseId: string, nextPaid: boolean) => Promise<void>;
  onSettlePartner: (partnerName: string) => Promise<void>;
  onDeleteExpense: (expenseId: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

const CATEGORY_BAR_COLOR: Record<ExpenseCategory, string> = {
  Outsource: 'bg-[#4A43A8]',
  'Thiết bị': 'bg-[#3B62C4]',
  Cashback: 'bg-[#2CE6B8]',
  Khác: 'bg-[#6EB6C7]',
};

const CATEGORY_TEXT_COLOR: Record<ExpenseCategory, string> = {
  Outsource: 'text-[#4A43A8] dark:text-[#A5B4FC]',
  'Thiết bị': 'text-[#3B62C4] dark:text-[#6EB6C7]',
  Cashback: 'text-teal-700 dark:text-[#2CE6B8]',
  Khác: 'text-slate-600 dark:text-[#E2EEF5]/70',
};

export function CostsAndPartnersView({
  jobs,
  expenses,
  onSelectJob,
  onAddExpense,
  onUpdateExpense,
  onRenamePartner,
  onToggleExpensePaid,
  onSettlePartner,
  onDeleteExpense,
  onNotify,
}: CostsAndPartnersViewProps) {
  const [subTab, setSubTab] = useState<SubTab>('partners');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseCategory>(
    'all'
  );
  const [paidFilter, setPaidFilter] = useState<PaidFilter>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [expandedPartners, setExpandedPartners] = useState<Set<string>>(
    () => new Set()
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editorModalState, setEditorModalState] = useState<{
    open: boolean;
    expense: JobExpense | null;
  }>({ open: false, expense: null });
  const [renamingPartner, setRenamingPartner] = useState<{
    key: string;
    oldName: string;
    draftName: string;
  } | null>(null);
  const [savingRename, setSavingRename] = useState(false);

  const jobsById = useMemo(
    () => new Map(jobs.map((j) => [j.id, j])),
    [jobs]
  );

  const sortedJobsForPicker = useMemo(
    () => [...jobs].sort(compareJobsAutoSort),
    [jobs]
  );

  const existingPartners = useMemo(() => {
    const set = new Set<string>();
    for (const e of expenses) {
      const name = e.partnerName.trim();
      if (name) set.add(name);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [expenses]);

  const monthOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of expenses) {
      const job = jobsById.get(e.jobId);
      if (!job) continue;
      const sk = getSortableMonthKey(job);
      if (sk !== '0000-00') {
        map.set(sk, getMonthKey(job));
      }
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([value, label]) => ({ value, label }));
  }, [expenses, jobsById]);

  const summary = useMemo(() => {
    let totalRevenue = 0;
    for (const j of jobs) {
      if (j.status !== 'Hủy') totalRevenue += j.quoteAmount;
    }

    let totalExpense = 0;
    let unpaidTotal = 0;
    let paidTotal = 0;
    let unpaidCount = 0;
    let paidCount = 0;
    const partnerSet = new Set<string>();
    const osPartners = new Set<string>();
    const gearPartners = new Set<string>();
    const cashbackPartners = new Set<string>();

    for (const e of expenses) {
      totalExpense += e.amount;
      if (e.paid) {
        paidTotal += e.amount;
        paidCount += 1;
      } else {
        unpaidTotal += e.amount;
        unpaidCount += 1;
      }
      const key = e.partnerName.trim().toLowerCase();
      if (key) {
        partnerSet.add(key);
        if (e.category === 'Outsource') osPartners.add(key);
        else if (e.category === 'Thiết bị') gearPartners.add(key);
        else if (e.category === 'Cashback') cashbackPartners.add(key);
      }
    }

    const costRatio =
      totalRevenue > 0 ? Math.round((totalExpense / totalRevenue) * 100) : 0;

    return {
      totalRevenue,
      totalExpense,
      unpaidTotal,
      paidTotal,
      unpaidCount,
      paidCount,
      costRatio,
      partnerCount: partnerSet.size,
      osCount: osPartners.size,
      gearCount: gearPartners.size,
      cashbackCount: cashbackPartners.size,
    };
  }, [expenses, jobs]);

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter((e) => {
        if (categoryFilter !== 'all' && e.category !== categoryFilter) {
          return false;
        }
        if (paidFilter === 'unpaid' && e.paid) return false;
        if (paidFilter === 'paid' && !e.paid) return false;
        const job = jobsById.get(e.jobId);
        if (monthFilter !== 'all') {
          if (!job || getSortableMonthKey(job) !== monthFilter) return false;
        }
        if (q) {
          const hit =
            e.partnerName.toLowerCase().includes(q) ||
            e.roleNote.toLowerCase().includes(q) ||
            e.category.toLowerCase().includes(q) ||
            (job?.name.toLowerCase().includes(q) ?? false) ||
            (job?.client.toLowerCase().includes(q) ?? false);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.paid !== b.paid) return a.paid ? 1 : -1;
        const jobA = jobsById.get(a.jobId);
        const jobB = jobsById.get(b.jobId);
        const orderDiff = (jobB?.sortOrder ?? 0) - (jobA?.sortOrder ?? 0);
        if (orderDiff !== 0) return orderDiff;
        return b.amount - a.amount;
      });
  }, [categoryFilter, expenses, jobsById, monthFilter, paidFilter, search]);

  const partnerGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        categories: Set<ExpenseCategory>;
        jobIds: Set<string>;
        items: JobExpense[];
        total: number;
        paid: number;
        unpaid: number;
        unpaidCount: number;
      }
    >();

    for (const e of filteredExpenses) {
      const displayName = e.partnerName.trim() || 'Đối tác chưa đặt tên';
      const key = displayName.toLowerCase();
      const entry = map.get(key) ?? {
        key,
        name: displayName,
        categories: new Set<ExpenseCategory>(),
        jobIds: new Set<string>(),
        items: [],
        total: 0,
        paid: 0,
        unpaid: 0,
        unpaidCount: 0,
      };
      entry.categories.add(e.category);
      entry.jobIds.add(e.jobId);
      entry.items.push(e);
      entry.total += e.amount;
      if (e.paid) {
        entry.paid += e.amount;
      } else {
        entry.unpaid += e.amount;
        entry.unpaidCount += 1;
      }
      map.set(key, entry);
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.unpaid > 0 !== b.unpaid > 0) return a.unpaid > 0 ? -1 : 1;
      if (b.unpaid !== a.unpaid) return b.unpaid - a.unpaid;
      return b.total - a.total;
    });
  }, [filteredExpenses]);

  const analytics = useMemo(() => {
    const revenueByMonth = new Map<string, number>();
    for (const j of jobs) {
      if (j.status === 'Hủy') continue;
      const sk = getSortableMonthKey(j);
      if (sk === '0000-00') continue;
      revenueByMonth.set(sk, (revenueByMonth.get(sk) ?? 0) + j.quoteAmount);
    }

    const monthMap = new Map<
      string,
      {
        sortKey: string;
        label: string;
        total: number;
        revenue: number;
        count: number;
        byCat: Record<ExpenseCategory, number>;
      }
    >();

    const categoryTotals: Record<
      ExpenseCategory,
      { total: number; unpaid: number; count: number; partners: Set<string> }
    > = {
      Outsource: { total: 0, unpaid: 0, count: 0, partners: new Set() },
      'Thiết bị': { total: 0, unpaid: 0, count: 0, partners: new Set() },
      Cashback: { total: 0, unpaid: 0, count: 0, partners: new Set() },
      Khác: { total: 0, unpaid: 0, count: 0, partners: new Set() },
    };

    for (const e of expenses) {
      const cat = categoryTotals[e.category];
      cat.total += e.amount;
      if (!e.paid) cat.unpaid += e.amount;
      cat.count += 1;
      if (e.partnerName.trim()) {
        cat.partners.add(e.partnerName.trim().toLowerCase());
      }

      const job = jobsById.get(e.jobId);
      const sk = job ? getSortableMonthKey(job) : '0000-00';
      const label = job && sk !== '0000-00' ? getMonthKey(job) : 'Chưa có ngày';
      const entry = monthMap.get(sk) ?? {
        sortKey: sk,
        label,
        total: 0,
        revenue: revenueByMonth.get(sk) ?? 0,
        count: 0,
        byCat: { Outsource: 0, 'Thiết bị': 0, Cashback: 0, Khác: 0 },
      };
      entry.total += e.amount;
      entry.count += 1;
      entry.byCat[e.category] += e.amount;
      monthMap.set(sk, entry);
    }

    const monthlyList = Array.from(monthMap.values()).sort((a, b) =>
      a.sortKey.localeCompare(b.sortKey)
    );
    const maxMonthlyCost = monthlyList.reduce(
      (max, m) => Math.max(max, m.total),
      1
    );

    return { monthlyList, maxMonthlyCost, categoryTotals };
  }, [expenses, jobs, jobsById]);

  const togglePartnerExpand = (key: string) => {
    setExpandedPartners((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleExportCsv = () => {
    const csv = exportExpensesToCsv(filteredExpenses, jobsById);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ChiPhi_DoiTac_${getTodayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Đã xuất ${filteredExpenses.length} khoản chi phí ra tệp CSV.`);
  };

  const hasActiveFilters =
    search.trim() !== '' ||
    categoryFilter !== 'all' ||
    paidFilter !== 'all' ||
    monthFilter !== 'all';

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-white/60 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-white/10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#E2EEF5]">
            Thống kê Chi phí &amp; Đối tác
          </h1>
          <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums dark:text-[#E2EEF5]/70">
            {expenses.length} khoản chi · {summary.partnerCount} đối tác · Chiếm{' '}
            {summary.costRatio}% tổng doanh thu
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredExpenses.length === 0}
            className="glass-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 dark:text-[#E2EEF5]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Xuất CSV Chi phí</span>
          </button>
          <button
            type="button"
            onClick={() => setEditorModalState({ open: true, expense: null })}
            className="glass-btn-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm khoản chi</span>
          </button>
        </div>
      </div>

      {/* 4-Column Liquid Glass Financial Strip */}
      <section
        aria-label="Tổng quan chi phí đối tác"
        className="glass-panel grid grid-cols-2 overflow-hidden rounded-3xl lg:grid-cols-4 lg:divide-x lg:divide-white/55 dark:lg:divide-white/10"
      >
        <div className="border-b border-r border-white/55 p-4 lg:border-b-0 lg:border-r-0 dark:border-white/10">
          <div className="text-xs font-medium text-slate-600 dark:text-[#6EB6C7]">
            Tổng Chi Phí Sản Xuất
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-slate-900 tabular-nums dark:text-[#E2EEF5]">
            {formatVND(summary.totalExpense)}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums dark:text-[#E2EEF5]/60">
            {summary.costRatio}% trên tổng doanh thu
          </div>
        </div>

        <div className="border-b border-white/55 p-4 lg:border-b-0 dark:border-white/10">
          <div className="text-xs font-medium text-slate-600 dark:text-[#6EB6C7]">
            Chưa Trả Đối Tác
          </div>
          <div
            className={`mt-2 font-mono text-xl font-bold tabular-nums ${
              summary.unpaidTotal > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-slate-900 dark:text-[#E2EEF5]'
            }`}
          >
            {formatVND(summary.unpaidTotal)}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums dark:text-[#E2EEF5]/60">
            {summary.unpaidCount} khoản chờ thanh toán
          </div>
        </div>

        <div className="border-r border-white/55 p-4 lg:border-r-0 dark:border-white/10">
          <div className="text-xs font-medium text-slate-600 dark:text-[#6EB6C7]">
            Đã Thanh Toán Đối Tác
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-teal-700 tabular-nums dark:text-[#2CE6B8]">
            {formatVND(summary.paidTotal)}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums dark:text-[#E2EEF5]/60">
            {summary.paidCount} khoản đã tất toán
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-600 dark:text-[#6EB6C7]">
            Đối Tác Hoạt Động
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-[#4A43A8] tabular-nums dark:text-[#6EB6C7]">
            {summary.partnerCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-[#E2EEF5]/60">
            {summary.osCount} OS · {summary.gearCount} Thiết bị ·{' '}
            {summary.cashbackCount} Cashback
          </div>
        </div>
      </section>

      {/* Segmented View Switcher & Filters */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div
          role="tablist"
          aria-label="Chế độ xem chi phí và đối tác"
          className="glass-segmented inline-flex flex-wrap items-center gap-1 rounded-2xl p-1"
        >
          {(
            [
              {
                id: 'partners',
                label: 'Tổng hợp Đối tác',
                count: partnerGroups.length,
              },
              {
                id: 'ledger',
                label: 'Sổ Khoản Chi',
                count: filteredExpenses.length,
              },
              {
                id: 'analytics',
                label: 'Phân tích Tháng & Danh mục',
                count: null,
              },
            ] as const
          ).map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setSubTab(t.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-gradient-to-r from-[#4A43A8] to-[#3B62C4] text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white/50 hover:text-[#4A43A8] dark:text-[#E2EEF5]/75 dark:hover:bg-white/10 dark:hover:text-[#E2EEF5]'
                }`}
              >
                <span>{t.label}</span>
                {t.count !== null && (
                  <span className="ml-1.5 font-mono text-[11px] opacity-80 tabular-nums">
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {subTab !== 'analytics' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:flex-none">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500 dark:text-[#6EB6C7]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm đối tác, dự án, hạng mục..."
                className="glass-input h-9 w-full rounded-xl pr-3 pl-8.5 text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none dark:text-[#E2EEF5] dark:placeholder:text-[#E2EEF5]/45"
              />
            </div>

            <select
              aria-label="Lọc trạng thái thanh toán đối tác"
              value={paidFilter}
              onChange={(e) => setPaidFilter(e.target.value as PaidFilter)}
              className="glass-input h-9 rounded-xl px-2.5 text-xs text-slate-800 focus:outline-none dark:text-[#E2EEF5]"
            >
              <option value="all" className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
                Mọi trạng thái trả
              </option>
              <option value="unpaid" className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
                Chưa trả đối tác
              </option>
              <option value="paid" className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
                Đã trả đối tác
              </option>
            </select>

            <select
              aria-label="Lọc danh mục chi phí"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'all' | ExpenseCategory)
              }
              className="glass-input h-9 rounded-xl px-2.5 text-xs text-slate-800 focus:outline-none dark:text-[#E2EEF5]"
            >
              <option value="all" className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
                Mọi danh mục
              </option>
              {EXPENSE_CATEGORY_OPTIONS.map((c) => (
                <option key={c} value={c} className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Lọc theo tháng"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="glass-input h-9 rounded-xl px-2.5 text-xs text-slate-800 focus:outline-none dark:text-[#E2EEF5]"
            >
              <option value="all" className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
                Mọi tháng
              </option>
              {monthOptions.map((m) => (
                <option key={m.value} value={m.value} className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
                  Tháng {m.label}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('all');
                  setPaidFilter('all');
                  setMonthFilter('all');
                }}
                className="glass-btn inline-flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-medium text-slate-700 whitespace-nowrap dark:text-[#E2EEF5]"
              >
                <X className="h-3.5 w-3.5" />
                <span>Xóa lọc</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* TAB 1: Partner Leaderboard & Payable Breakdown */}
      {subTab === 'partners' && (
        <div className="glass-panel overflow-hidden rounded-3xl">
          {partnerGroups.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-semibold text-slate-800 dark:text-[#E2EEF5]">
                Chưa có đối tác hoặc khoản chi nào khớp bộ lọc
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-[#E2EEF5]/65">
                Bấm &quot;Thêm khoản chi&quot; hoặc mở chi tiết từng dự án để bóc tách chi phí OS, thiết bị và cashback.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/45 dark:divide-white/8">
              <div className="hidden grid-cols-12 items-center bg-white/35 px-5 py-3 text-xs font-semibold text-slate-600 md:grid dark:bg-white/5 dark:text-[#6EB6C7]">
                <div className="col-span-3">Đối tác / Nhóm</div>
                <div className="col-span-1 text-right">Dự án</div>
                <div className="col-span-2 text-right">Tổng chi</div>
                <div className="col-span-2 text-right">Đã trả</div>
                <div className="col-span-2 text-right">Chưa trả</div>
                <div className="col-span-2 text-right">Tác vụ</div>
              </div>

              {partnerGroups.map((group) => {
                const isOpen = expandedPartners.has(group.key);
                const isRenaming = renamingPartner?.key === group.key;
                const categoryList = Array.from(group.categories).join(' · ');

                return (
                  <div key={group.key}>
                    <div className="grid grid-cols-1 items-center gap-2 px-5 py-3.5 transition-colors hover:bg-white/40 md:grid-cols-12 md:gap-0 dark:hover:bg-white/5">
                      <button
                        type="button"
                        onClick={() => togglePartnerExpand(group.key)}
                        className="flex min-w-0 items-center gap-2.5 text-left md:col-span-3"
                      >
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4 shrink-0 text-[#4A43A8] dark:text-[#2CE6B8]" />
                        ) : (
                          <ChevronRight className="h-4 w-4 shrink-0 text-slate-500 dark:text-[#6EB6C7]" />
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-slate-900 dark:text-[#E2EEF5]">
                            {group.name}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-600 dark:text-[#E2EEF5]/60">
                            {categoryList} · {group.items.length} khoản
                          </div>
                        </div>
                      </button>

                      <div className="hidden text-right font-mono text-xs text-slate-700 tabular-nums md:col-span-1 md:block dark:text-[#E2EEF5]/80">
                        {group.jobIds.size}
                      </div>

                      <div className="flex items-center justify-between md:col-span-2 md:block md:text-right">
                        <span className="text-xs text-slate-500 md:hidden">
                          Tổng chi:
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-900 tabular-nums dark:text-[#E2EEF5]">
                          {formatVND(group.total)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between md:col-span-2 md:block md:text-right">
                        <span className="text-xs text-slate-500 md:hidden">
                          Đã trả:
                        </span>
                        <span className="font-mono text-xs font-semibold text-teal-700 tabular-nums dark:text-[#2CE6B8]">
                          {formatVND(group.paid)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between md:col-span-2 md:block md:text-right">
                        <span className="text-xs text-slate-500 md:hidden">
                          Chưa trả:
                        </span>
                        <span
                          className={`font-mono text-xs tabular-nums ${
                            group.unpaid > 0
                              ? 'font-bold text-red-600 dark:text-red-400'
                              : 'text-slate-400 dark:text-[#E2EEF5]/35'
                          }`}
                        >
                          {formatVND(group.unpaid)}
                        </span>
                      </div>

                      <div className="flex items-center justify-end gap-1.5 md:col-span-2">
                        <button
                          type="button"
                          onClick={() =>
                            setRenamingPartner(
                              isRenaming
                                ? null
                                : {
                                    key: group.key,
                                    oldName: group.name,
                                    draftName: group.name,
                                  }
                            )
                          }
                          aria-label={`Đổi tên đối tác ${group.name}`}
                          title="Đổi tên đối tác"
                          className="glass-btn inline-flex h-7.5 w-7.5 items-center justify-center rounded-xl text-slate-600 hover:text-[#4A43A8] dark:text-[#E2EEF5]/75 dark:hover:text-[#2CE6B8]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {group.unpaid > 0 ? (
                          <button
                            type="button"
                            onClick={() => void onSettlePartner(group.name)}
                            className="inline-flex h-7.5 items-center gap-1 rounded-xl border border-teal-500/40 bg-teal-500/12 px-2.5 text-[11px] font-semibold text-teal-700 transition-colors hover:bg-teal-500/20 whitespace-nowrap dark:border-[#2CE6B8]/40 dark:bg-[#2CE6B8]/15 dark:text-[#2CE6B8]"
                          >
                            <Check className="h-3 w-3" />
                            <span>Trả hết</span>
                          </button>
                        ) : (
                          <span className="px-1.5 text-[11px] font-semibold text-teal-700 dark:text-[#2CE6B8]">
                            Đã đủ
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Inline Partner Rename Bar */}
                    {isRenaming && renamingPartner && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const trimmed = renamingPartner.draftName.trim();
                          if (!trimmed) return;
                          setSavingRename(true);
                          try {
                            await onRenamePartner(
                              renamingPartner.oldName,
                              trimmed
                            );
                            setRenamingPartner(null);
                          } finally {
                            setSavingRename(false);
                          }
                        }}
                        className="flex flex-wrap items-center gap-2 border-t border-white/50 bg-[#4A43A8]/8 px-5 py-2.5 dark:border-white/10 dark:bg-[#3B62C4]/15"
                      >
                        <span className="text-xs font-semibold text-slate-700 dark:text-[#E2EEF5]">
                          Đổi tên đối tác:
                        </span>
                        <input
                          type="text"
                          required
                          autoFocus
                          maxLength={FIELD_LIMITS.partnerNameMax}
                          value={renamingPartner.draftName}
                          onChange={(e) =>
                            setRenamingPartner({
                              ...renamingPartner,
                              draftName: e.target.value,
                            })
                          }
                          placeholder="Nhập tên đối tác mới..."
                          className="glass-input h-8 min-w-[180px] flex-1 rounded-xl px-2.5 text-xs text-slate-900 focus:outline-none sm:max-w-xs dark:text-[#E2EEF5]"
                        />
                        <button
                          type="submit"
                          disabled={
                            savingRename ||
                            !renamingPartner.draftName.trim() ||
                            renamingPartner.draftName.trim().toLowerCase() ===
                              renamingPartner.oldName.trim().toLowerCase()
                          }
                          className="glass-btn-primary h-8 rounded-xl px-3 text-xs font-semibold disabled:opacity-50"
                        >
                          {savingRename ? 'Đang lưu...' : 'Lưu tên'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingPartner(null)}
                          className="glass-btn h-8 rounded-xl px-2.5 text-xs text-slate-700 dark:text-[#E2EEF5]"
                        >
                          Hủy
                        </button>
                      </form>
                    )}

                    {/* Expanded Partner Expense Items */}
                    {isOpen && (
                      <div className="border-t border-white/45 bg-white/25 px-5 py-2 dark:border-white/8 dark:bg-[#0B1026]/35">
                        <ul className="divide-y divide-white/40 dark:divide-white/8">
                          {group.items.map((item) => {
                            const job = jobsById.get(item.jobId);
                            return (
                              <li
                                key={item.id}
                                className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="min-w-0 flex-1 pl-6">
                                  <button
                                    type="button"
                                    onClick={() => job && onSelectJob(job)}
                                    className="truncate text-left text-xs font-semibold text-slate-900 hover:text-[#4A43A8] dark:text-[#E2EEF5] dark:hover:text-[#2CE6B8]"
                                  >
                                    {job?.name ?? 'Dự án không xác định'}
                                  </button>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-600 dark:text-[#E2EEF5]/65">
                                    <span
                                      className={`font-semibold ${
                                        CATEGORY_TEXT_COLOR[item.category]
                                      }`}
                                    >
                                      {item.category}
                                    </span>
                                    {item.roleNote && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>{item.roleNote}</span>
                                      </>
                                    )}
                                    {job && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-mono tabular-nums">
                                          Tháng {getMonthKey(job)}
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center justify-end gap-2 pl-6 sm:pl-0 shrink-0">
                                  <span className="font-mono text-xs font-bold text-slate-900 tabular-nums dark:text-[#E2EEF5]">
                                    {formatVND(item.amount)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void onToggleExpensePaid(
                                        item.id,
                                        !item.paid
                                      )
                                    }
                                    className={`inline-flex h-7 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                                      item.paid
                                        ? 'border-teal-500/35 bg-teal-500/12 text-teal-700 hover:bg-teal-500/20 dark:border-[#2CE6B8]/35 dark:bg-[#2CE6B8]/15 dark:text-[#2CE6B8]'
                                        : 'border-red-400/50 bg-red-500/10 text-red-600 hover:bg-red-500/20 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-400'
                                    }`}
                                  >
                                    {item.paid ? (
                                      <>
                                        <Check className="h-3 w-3" />
                                        <span>
                                          Đã trả
                                          {item.paidDate
                                            ? ` (${formatDateDMY(item.paidDate)})`
                                            : ''}
                                        </span>
                                      </>
                                    ) : (
                                      <span>Đánh dấu đã trả</span>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditorModalState({
                                        open: true,
                                        expense: item,
                                      })
                                    }
                                    aria-label={`Sửa khoản chi ${item.partnerName}`}
                                    title="Sửa khoản chi"
                                    className="glass-btn inline-flex h-7 items-center gap-1 rounded-xl px-2 text-[11px] font-medium text-slate-700 whitespace-nowrap dark:text-[#E2EEF5]"
                                  >
                                    <Pencil className="h-3 w-3" />
                                    <span>Sửa</span>
                                  </button>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Detailed Ledger Table */}
      {subTab === 'ledger' && (
        <div className="glass-panel overflow-hidden rounded-3xl">
          <div className="overflow-x-auto">
            {filteredExpenses.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-semibold text-slate-800 dark:text-[#E2EEF5]">
                  Không có khoản chi nào khớp bộ lọc
                </p>
              </div>
            ) : (
              <table className="w-full min-w-[920px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/55 bg-white/35 text-xs font-semibold text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-[#6EB6C7]">
                    <th className="px-4 py-3">Đối tác</th>
                    <th className="px-3 py-3">Danh mục</th>
                    <th className="px-3 py-3">Dự án &amp; Hạng mục</th>
                    <th className="px-3 py-3">Tháng</th>
                    <th className="px-3 py-3 text-right">Số tiền</th>
                    <th className="px-3 py-3 text-right">Thanh toán đối tác</th>
                    <th className="w-24 px-3 py-3 text-right">Tác vụ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/45 text-xs dark:divide-white/8">
                  {filteredExpenses.map((exp) => {
                    const job = jobsById.get(exp.jobId);
                    return (
                      <tr
                        key={exp.id}
                        className="transition-colors hover:bg-white/45 dark:hover:bg-white/6"
                      >
                        <td className="px-4 py-3 font-semibold text-slate-900 dark:text-[#E2EEF5]">
                          {exp.partnerName}
                        </td>
                        <td
                          className={`px-3 py-3 font-semibold whitespace-nowrap ${
                            CATEGORY_TEXT_COLOR[exp.category]
                          }`}
                        >
                          {exp.category}
                        </td>
                        <td className="max-w-xs px-3 py-3">
                          <button
                            type="button"
                            onClick={() => job && onSelectJob(job)}
                            className="block w-full text-left"
                          >
                            <div className="truncate text-xs font-semibold text-slate-900 hover:text-[#4A43A8] dark:text-[#E2EEF5] dark:hover:text-[#2CE6B8]">
                              {job?.name ?? exp.jobId}
                            </div>
                            {exp.roleNote && (
                              <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-[#E2EEF5]/55">
                                {exp.roleNote}
                              </div>
                            )}
                          </button>
                        </td>
                        <td className="px-3 py-3 font-mono text-[11px] text-slate-600 tabular-nums whitespace-nowrap dark:text-[#E2EEF5]/65">
                          {job ? getMonthKey(job) : '—'}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap dark:text-[#E2EEF5]">
                          {formatVND(exp.amount)}
                        </td>
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              void onToggleExpensePaid(exp.id, !exp.paid)
                            }
                            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                              exp.paid
                                ? 'border-teal-500/35 bg-teal-500/12 text-teal-700 hover:bg-teal-500/20 dark:border-[#2CE6B8]/35 dark:bg-[#2CE6B8]/15 dark:text-[#2CE6B8]'
                                : 'border-red-400/50 bg-red-500/10 text-red-600 hover:bg-red-500/20 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-400'
                            }`}
                          >
                            {exp.paid ? (
                              <>
                                <Check className="h-3 w-3" />
                                <span>
                                  Đã trả
                                  {exp.paidDate
                                    ? ` · ${formatDateDMY(exp.paidDate)}`
                                    : ''}
                                </span>
                              </>
                            ) : (
                              <span>Chưa trả · Bấm trả</span>
                            )}
                          </button>
                        </td>
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          {confirmDeleteId === exp.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteExpense(exp.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="rounded-lg bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
                              >
                                Xóa
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="glass-btn rounded-lg px-1.5 py-1 text-[11px] text-slate-600 dark:text-[#E2EEF5]"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setEditorModalState({
                                    open: true,
                                    expense: exp,
                                  })
                                }
                                aria-label={`Sửa khoản chi ${exp.partnerName}`}
                                title="Sửa khoản chi"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-xl text-slate-600 hover:bg-white/60 hover:text-[#4A43A8] dark:text-[#E2EEF5]/70 dark:hover:bg-white/10 dark:hover:text-[#2CE6B8]"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(exp.id)}
                                aria-label={`Xóa khoản chi ${exp.partnerName}`}
                                title="Xóa khoản chi"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-xl text-slate-500 hover:bg-red-500/15 hover:text-red-600 dark:text-[#E2EEF5]/55 dark:hover:text-red-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-white/65 bg-white/45 font-mono text-xs font-bold text-slate-900 tabular-nums dark:border-white/12 dark:bg-white/6 dark:text-[#E2EEF5]">
                    <td colSpan={4} className="px-4 py-3 font-sans">
                      Tổng cộng ({filteredExpenses.length} khoản chi hiển thị)
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      {formatVND(
                        filteredExpenses.reduce((s, e) => s + e.amount, 0)
                      )}
                    </td>
                    <td
                      colSpan={2}
                      className="px-3 py-3 text-right text-[11px] font-normal text-slate-600 dark:text-[#E2EEF5]/70"
                    >
                      Chưa trả:{' '}
                      <span className="font-bold text-red-600 dark:text-red-400">
                        {formatVND(
                          filteredExpenses
                            .filter((e) => !e.paid)
                            .reduce((s, e) => s + e.amount, 0)
                        )}
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Monthly & Category Analytics */}
      {subTab === 'analytics' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="lg:col-span-7">
            <div className="flex items-center justify-between pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-[#E2EEF5]">
                Chi phí sản xuất theo tháng
              </h2>
              <span className="text-xs text-slate-600 dark:text-[#E2EEF5]/65">
                So sánh với doanh thu tháng
              </span>
            </div>

            <div className="glass-panel rounded-3xl p-5">
              {analytics.monthlyList.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  Chưa có dữ liệu chi phí theo tháng.
                </p>
              ) : (
                <div className="space-y-4">
                  {analytics.monthlyList.map((m) => {
                    const totalPct = Math.max(
                      4,
                      Math.round((m.total / analytics.maxMonthlyCost) * 100)
                    );
                    const ratio =
                      m.revenue > 0
                        ? Math.round((m.total / m.revenue) * 100)
                        : null;

                    return (
                      <div key={m.sortKey} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-semibold text-slate-800 tabular-nums dark:text-[#E2EEF5]">
                            Tháng {m.label}{' '}
                            <span className="font-sans font-normal text-slate-500 dark:text-[#E2EEF5]/60">
                              ({m.count} khoản)
                            </span>
                          </span>
                          <span className="font-mono text-slate-700 tabular-nums dark:text-[#E2EEF5]/80">
                            <strong className="font-bold text-slate-900 dark:text-[#E2EEF5]">
                              {formatVND(m.total)}
                            </strong>
                            {ratio !== null && (
                              <span className="ml-1.5 text-[11px] text-slate-500 dark:text-[#6EB6C7]">
                                ({ratio}% DT)
                              </span>
                            )}
                          </span>
                        </div>

                        <div className="h-3 w-full overflow-hidden rounded-full bg-[#4A43A8]/12 dark:bg-white/10">
                          <div
                            className="flex h-full overflow-hidden rounded-full"
                            style={{ width: `${totalPct}%` }}
                          >
                            {EXPENSE_CATEGORY_OPTIONS.map((cat) => {
                              const val = m.byCat[cat];
                              if (val <= 0) return null;
                              const segPct = (val / m.total) * 100;
                              return (
                                <div
                                  key={cat}
                                  title={`${cat}: ${formatVND(val)}`}
                                  className={CATEGORY_BAR_COLOR[cat]}
                                  style={{ width: `${segPct}%` }}
                                />
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  <div className="flex flex-wrap items-center gap-4 border-t border-white/55 pt-3 text-[11px] text-slate-600 dark:border-white/10 dark:text-[#E2EEF5]/70">
                    {EXPENSE_CATEGORY_OPTIONS.map((cat) => (
                      <span
                        key={cat}
                        className="inline-flex items-center gap-1.5"
                      >
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${CATEGORY_BAR_COLOR[cat]}`}
                        />
                        <span>{cat}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="lg:col-span-5">
            <div className="flex items-center justify-between pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-[#E2EEF5]">
                Cơ cấu theo danh mục
              </h2>
              <span className="font-mono text-xs text-slate-600 tabular-nums dark:text-[#6EB6C7]">
                {formatShortVND(summary.totalExpense)}
              </span>
            </div>

            <div className="glass-panel overflow-hidden rounded-3xl">
              <div className="border-b border-white/55 p-5 dark:border-white/10">
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#4A43A8]/12 dark:bg-white/10">
                  {EXPENSE_CATEGORY_OPTIONS.map((cat) => {
                    const val = analytics.categoryTotals[cat].total;
                    if (val <= 0 || summary.totalExpense <= 0) return null;
                    const pct = (val / summary.totalExpense) * 100;
                    return (
                      <div
                        key={cat}
                        title={`${cat}: ${formatVND(val)}`}
                        className={CATEGORY_BAR_COLOR[cat]}
                        style={{ width: `${pct}%` }}
                      />
                    );
                  })}
                </div>
              </div>

              <ul className="divide-y divide-white/45 dark:divide-white/8">
                {EXPENSE_CATEGORY_OPTIONS.map((cat) => {
                  const data = analytics.categoryTotals[cat];
                  const pct =
                    summary.totalExpense > 0
                      ? Math.round((data.total / summary.totalExpense) * 100)
                      : 0;
                  return (
                    <li
                      key={cat}
                      className="flex items-center justify-between gap-3 px-5 py-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2.5 w-2.5 shrink-0 rounded-full ${CATEGORY_BAR_COLOR[cat]}`}
                          />
                          <span className="text-sm font-semibold text-slate-900 dark:text-[#E2EEF5]">
                            {cat}
                          </span>
                          <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-[#6EB6C7]">
                            {pct}%
                          </span>
                        </div>
                        <div className="mt-0.5 pl-4.5 text-xs text-slate-600 dark:text-[#E2EEF5]/65">
                          {data.count} khoản · {data.partners.size} đối tác
                          {data.unpaid > 0 && (
                            <span className="font-semibold text-red-600 dark:text-red-400">
                              {' · '}Chưa trả {formatShortVND(data.unpaid)}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-mono text-xs font-bold text-slate-900 tabular-nums dark:text-[#E2EEF5]">
                        {formatVND(data.total)}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        </div>
      )}

      {/* Add / Edit Expense Modal */}
      {editorModalState.open && (
        <ExpenseEditorModal
          expense={editorModalState.expense}
          jobs={sortedJobsForPicker}
          existingPartners={existingPartners}
          onClose={() => setEditorModalState({ open: false, expense: null })}
          onSubmit={async (input) => {
            if (editorModalState.expense) {
              await onUpdateExpense(editorModalState.expense.id, input);
            } else {
              await onAddExpense(input);
            }
            setEditorModalState({ open: false, expense: null });
          }}
          onDelete={
            editorModalState.expense
              ? async () => {
                  await onDeleteExpense(editorModalState.expense!.id);
                  setEditorModalState({ open: false, expense: null });
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

interface ExpenseEditorModalProps {
  expense: JobExpense | null;
  jobs: MediaJob[];
  existingPartners: string[];
  onClose: () => void;
  onSubmit: (input: JobExpenseInput) => Promise<void>;
  onDelete?: () => Promise<void>;
}

function ExpenseEditorModal({
  expense,
  jobs,
  existingPartners,
  onClose,
  onSubmit,
  onDelete,
}: ExpenseEditorModalProps) {
  const isEditing = Boolean(expense);
  const [jobId, setJobId] = useState(expense?.jobId ?? jobs[0]?.id ?? '');
  const [partnerName, setPartnerName] = useState(expense?.partnerName ?? '');
  const [category, setCategory] = useState<ExpenseCategory>(
    expense?.category ?? 'Outsource'
  );
  const [roleNote, setRoleNote] = useState(expense?.roleNote ?? '');
  const [amount, setAmount] = useState<number>(expense?.amount ?? 500000);
  const [paid, setPaid] = useState<boolean>(expense?.paid ?? false);
  const [paidDate, setPaidDate] = useState<string>(
    expense?.paidDate || getTodayISO()
  );
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const selectedJob = jobs.find((j) => j.id === jobId);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobId || !partnerName.trim()) return;
    setSaving(true);
    try {
      await onSubmit({
        id: expense?.id,
        jobId,
        partnerName: partnerName.trim(),
        category,
        roleNote: roleNote.trim(),
        amount: Math.max(0, amount),
        paid,
        paidDate: paid ? paidDate || getTodayISO() : '',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={
        isEditing ? 'Chỉnh sửa khoản chi phí' : 'Thêm khoản chi phí đối tác'
      }
    >
      <div
        className="fixed inset-0 bg-[#0B1026]/50 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <form
        onSubmit={handleFormSubmit}
        className="glass-modal relative z-10 max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl pb-safe sm:max-w-lg sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-white/60 px-5 py-4 dark:border-white/10">
          <h2 className="text-base font-bold text-slate-900 dark:text-[#E2EEF5]">
            {isEditing
              ? 'Chỉnh sửa khoản chi phí'
              : 'Thêm khoản chi phí đối tác'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-500 hover:bg-white/60 dark:text-[#E2EEF5]/70 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-5">
          <div>
            <label
              htmlFor="exp-job"
              className="block text-xs font-semibold text-slate-700 dark:text-[#E2EEF5]/85"
            >
              Gắn với dự án
            </label>
            <select
              id="exp-job"
              required
              value={jobId}
              onChange={(e) => setJobId(e.target.value)}
              className="glass-input mt-1.5 h-9.5 w-full rounded-xl px-2.5 text-xs text-slate-900 focus:outline-none dark:text-[#E2EEF5]"
            >
              {jobs.map((j) => (
                <option key={j.id} value={j.id} className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
                  {j.name} {j.client ? `(${j.client})` : ''} — {j.status}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="exp-partner"
                className="block text-xs font-semibold text-slate-700 dark:text-[#E2EEF5]/85"
              >
                Tên đối tác / Nhân sự
              </label>
              <input
                id="exp-partner"
                type="text"
                required
                autoFocus
                list="crm-partners-datalist"
                maxLength={FIELD_LIMITS.partnerNameMax}
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="OS Huy, A Thành, Trung..."
                className="glass-input mt-1.5 h-9.5 w-full rounded-xl px-3 text-xs text-slate-900 focus:outline-none dark:text-[#E2EEF5]"
              />
              <datalist id="crm-partners-datalist">
                {existingPartners.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="exp-cat"
                className="block text-xs font-semibold text-slate-700 dark:text-[#E2EEF5]/85"
              >
                Danh mục chi phí
              </label>
              <select
                id="exp-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="glass-input mt-1.5 h-9.5 w-full rounded-xl px-2.5 text-xs text-slate-900 focus:outline-none dark:text-[#E2EEF5]"
              >
                {EXPENSE_CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c} className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="exp-amount"
                className="block text-xs font-semibold text-slate-700 dark:text-[#E2EEF5]/85"
              >
                Số tiền (VNĐ)
              </label>
              <input
                id="exp-amount"
                type="number"
                required
                min={0}
                step={100000}
                value={amount}
                onChange={(e) =>
                  setAmount(Math.max(0, Number(e.target.value) || 0))
                }
                className="glass-input mt-1.5 h-9.5 w-full rounded-xl px-3 font-mono text-xs text-slate-900 tabular-nums focus:outline-none dark:text-[#E2EEF5]"
              />
            </div>

            <div>
              <label
                htmlFor="exp-role"
                className="block text-xs font-semibold text-slate-700 dark:text-[#E2EEF5]/85"
              >
                Hạng mục / Ghi chú
              </label>
              <input
                id="exp-role"
                type="text"
                maxLength={FIELD_LIMITS.roleNoteMax}
                value={roleNote}
                onChange={(e) => setRoleNote(e.target.value)}
                placeholder="Dựng video, thuê đèn, 10% agency..."
                className="glass-input mt-1.5 h-9.5 w-full rounded-xl px-3 text-xs text-slate-900 focus:outline-none dark:text-[#E2EEF5]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/55 pt-3 dark:border-white/10">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-[#E2EEF5]/85">
              <input
                type="checkbox"
                checked={paid}
                onChange={(e) => setPaid(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#4A43A8] focus:ring-[#3B62C4]"
              />
              <span>Đã thanh toán cho đối tác này</span>
            </label>

            {paid && (
              <input
                type="date"
                aria-label="Ngày thanh toán đối tác"
                value={paidDate}
                onChange={(e) => setPaidDate(e.target.value)}
                className="glass-input h-8.5 rounded-xl px-2.5 font-mono text-xs text-slate-800 focus:outline-none dark:text-[#E2EEF5]"
              />
            )}
          </div>

          {selectedJob && (
            <p className="font-mono text-[11px] text-slate-600 tabular-nums dark:text-[#E2EEF5]/65">
              {isEditing ? (
                <>
                  Khi lưu, tổng chi phí và lợi nhuận ròng của dự án{' '}
                  <strong className="text-slate-900 dark:text-[#E2EEF5]">
                    {selectedJob.name}
                  </strong>{' '}
                  sẽ tự động tính lại.
                </>
              ) : (
                <>
                  Khi lưu, tổng chi phí của dự án sẽ tự động cộng thêm{' '}
                  <strong className="text-slate-900 dark:text-[#E2EEF5]">
                    {formatVND(amount)}
                  </strong>{' '}
                  và tính lại lợi nhuận ròng.
                </>
              )}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-white/60 px-5 py-3.5 dark:border-white/10">
          <div>
            {isEditing && onDelete && (
              <>
                {confirmDelete ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void onDelete()}
                      className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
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
                    <span>Xóa khoản chi</span>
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
              disabled={saving || !partnerName.trim() || !jobId}
              className="glass-btn-primary rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
            >
              {saving
                ? 'Đang lưu...'
                : isEditing
                ? 'Lưu thay đổi'
                : 'Lưu khoản chi'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
