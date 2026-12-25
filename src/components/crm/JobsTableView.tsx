import { Plus, Search, X } from 'lucide-react';
import { RefObject, useMemo, useState } from 'react';
import {
  ACTIVE_PRODUCTION_STATUSES,
  JOB_STATUS_OPTIONS,
  JobStatus,
  MEDIA_TYPE_OPTIONS,
  MediaJob,
  MediaType,
} from '../../types/crm';
import {
  compareJobsAutoSort,
  formatDateDMY,
  formatVND,
  getMonthKey,
  getSortableMonthKey,
} from '../../utils/crmCsvParser';

type StatusTab = 'all' | 'active' | 'done_unpaid' | 'paid' | 'cancelled';
type SortOption =
  | 'default'
  | 'sheet_order'
  | 'newest'
  | 'revenue_desc'
  | 'debt_desc'
  | 'profit_desc';

interface JobsTableViewProps {
  jobs: MediaJob[];
  initialClientFilter: string;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onClearInitialClient: () => void;
  onSelectJob: (job: MediaJob) => void;
  onQuickStatusChange: (jobId: string, status: JobStatus) => void;
  onOpenNewJob: () => void;
}

export function JobsTableView({
  jobs,
  initialClientFilter,
  searchInputRef,
  onClearInitialClient,
  onSelectJob,
  onQuickStatusChange,
  onOpenNewJob,
}: JobsTableViewProps) {
  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState<StatusTab>('all');
  const [mediaFilter, setMediaFilter] = useState<'all' | MediaType>('all');
  const [clientFilter, setClientFilter] = useState<string>(initialClientFilter || 'all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('default');

  const effectiveClient =
    initialClientFilter && clientFilter === 'all'
      ? initialClientFilter
      : clientFilter;

  const clientOptions = useMemo(() => {
    const set = new Set<string>();
    jobs.forEach((j) => {
      if (j.client.trim()) set.add(j.client.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [jobs]);

  const monthOptions = useMemo(() => {
    const map = new Map<string, string>();
    jobs.forEach((j) => {
      const sk = getSortableMonthKey(j);
      if (sk !== '0000-00') {
        map.set(sk, getMonthKey(j));
      }
    });
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([value, label]) => ({ value, label }));
  }, [jobs]);

  const tabCounts = useMemo(() => {
    let active = 0;
    let doneUnpaid = 0;
    let paid = 0;
    let cancelled = 0;
    for (const j of jobs) {
      if (ACTIVE_PRODUCTION_STATUSES.includes(j.status)) active++;
      else if (j.status === 'Hoàn thành') doneUnpaid++;
      else if (j.status === 'Đã thanh toán') paid++;
      else if (j.status === 'Hủy') cancelled++;
    }
    return { active, doneUnpaid, paid, cancelled };
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = jobs.filter((j) => {
      if (statusTab === 'active' && !ACTIVE_PRODUCTION_STATUSES.includes(j.status)) {
        return false;
      }
      if (statusTab === 'done_unpaid' && j.status !== 'Hoàn thành') return false;
      if (statusTab === 'paid' && j.status !== 'Đã thanh toán') return false;
      if (statusTab === 'cancelled' && j.status !== 'Hủy') return false;

      if (mediaFilter !== 'all' && j.mediaType !== mediaFilter) return false;
      if (effectiveClient !== 'all' && j.client.trim() !== effectiveClient) {
        return false;
      }
      if (monthFilter !== 'all' && getSortableMonthKey(j) !== monthFilter) {
        return false;
      }
      if (q) {
        const hit =
          j.name.toLowerCase().includes(q) ||
          j.client.toLowerCase().includes(q) ||
          j.notes.toLowerCase().includes(q) ||
          j.mediaType.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    if (sortBy === 'revenue_desc') {
      return [...list].sort((a, b) => b.quoteAmount - a.quoteAmount);
    }
    if (sortBy === 'debt_desc') {
      return [...list].sort((a, b) => b.debtAmount - a.debtAmount);
    }
    if (sortBy === 'profit_desc') {
      return [...list].sort((a, b) => b.profitAmount - a.profitAmount);
    }
    if (sortBy === 'newest') {
      return [...list].sort((a, b) => b.sortOrder - a.sortOrder);
    }
    if (sortBy === 'sheet_order') {
      return [...list].sort((a, b) => a.sortOrder - b.sortOrder);
    }
    return [...list].sort(compareJobsAutoSort);
  }, [effectiveClient, jobs, mediaFilter, monthFilter, search, sortBy, statusTab]);

  const filteredTotals = useMemo(() => {
    let quote = 0;
    let deposit = 0;
    let debt = 0;
    let cost = 0;
    let profit = 0;

    for (const j of filteredJobs) {
      if (j.status !== 'Hủy') {
        quote += j.quoteAmount;
        cost += j.costAmount;
      }
      deposit += j.depositAmount;
      debt += j.debtAmount;
      profit += j.profitAmount;
    }
    return { quote, deposit, debt, cost, profit };
  }, [filteredJobs]);

  const statusTabs: { id: StatusTab; label: string; count: number }[] = [
    { id: 'all', label: 'Tất cả', count: jobs.length },
    { id: 'active', label: 'Đang chạy', count: tabCounts.active },
    { id: 'done_unpaid', label: 'Hoàn thành (chờ thu)', count: tabCounts.doneUnpaid },
    { id: 'paid', label: 'Đã thanh toán', count: tabCounts.paid },
    { id: 'cancelled', label: 'Hủy', count: tabCounts.cancelled },
  ];

  const getStatusTextClass = (status: JobStatus) => {
    if (status === 'Đã thanh toán') return 'text-teal-700 dark:text-[#2CE6B8]';
    if (status === 'Hoàn thành') return 'text-red-600 dark:text-red-400';
    if (status === 'Hủy') return 'text-slate-400 dark:text-[#E2EEF5]/40';
    return 'text-[#3B62C4] dark:text-[#6EB6C7]';
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-white/60 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-white/10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#E2EEF5]">
            Danh sách dự án Media
          </h1>
          <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums dark:text-[#E2EEF5]/70">
            Hiển thị {filteredJobs.length}/{jobs.length} dự án · Tổng doanh thu lọc:{' '}
            {formatVND(filteredTotals.quote)}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewJob}
          className="glass-btn-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Thêm dự án</span>
        </button>
      </div>

      {/* Segmented Status Bar */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div
          role="tablist"
          aria-label="Lọc tình trạng dự án"
          className="glass-segmented inline-flex flex-wrap items-center gap-1 rounded-2xl p-1"
        >
          {statusTabs.map((t) => {
            const active = statusTab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setStatusTab(t.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-gradient-to-r from-[#4A43A8] to-[#3B62C4] text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white/50 hover:text-[#4A43A8] dark:text-[#E2EEF5]/75 dark:hover:bg-white/10 dark:hover:text-[#E2EEF5]'
                }`}
              >
                <span>{t.label}</span>
                <span className="ml-1.5 font-mono text-[11px] opacity-80 tabular-nums">
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Secondary Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[210px] flex-1 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500 dark:text-[#6EB6C7]" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm dự án, nhãn hàng, OS... (⌘K)"
              className="glass-input h-9 w-full rounded-xl pr-3 pl-8.5 text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none dark:text-[#E2EEF5] dark:placeholder:text-[#E2EEF5]/45"
            />
          </div>

          <select
            aria-label="Lọc khách hàng"
            value={effectiveClient}
            onChange={(e) => {
              setClientFilter(e.target.value);
              if (initialClientFilter) onClearInitialClient();
            }}
            className="glass-input h-9 rounded-xl px-2.5 text-xs text-slate-800 focus:outline-none dark:text-[#E2EEF5]"
          >
            <option value="all" className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
              Mọi khách hàng
            </option>
            {clientOptions.map((c) => (
              <option key={c} value={c} className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc loại hình"
            value={mediaFilter}
            onChange={(e) => setMediaFilter(e.target.value as 'all' | MediaType)}
            className="glass-input h-9 rounded-xl px-2.5 text-xs text-slate-800 focus:outline-none dark:text-[#E2EEF5]"
          >
            <option value="all" className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
              Mọi loại hình
            </option>
            {MEDIA_TYPE_OPTIONS.map((m) => (
              <option key={m} value={m} className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
                {m}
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

          <select
            aria-label="Sắp xếp"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="glass-input h-9 rounded-xl px-2.5 text-xs text-slate-800 focus:outline-none dark:text-[#E2EEF5]"
          >
            <option value="default" className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
              Tự động: Đang chạy &amp; Còn nợ lên đầu
            </option>
            <option value="sheet_order" className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
              Thứ tự bảng gốc
            </option>
            <option value="newest" className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
              Mới nhất lên đầu
            </option>
            <option value="revenue_desc" className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
              Báo giá cao nhất
            </option>
            <option value="profit_desc" className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
              Lợi nhuận cao nhất
            </option>
            <option value="debt_desc" className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]">
              Công nợ cao nhất
            </option>
          </select>

          {(effectiveClient !== 'all' ||
            mediaFilter !== 'all' ||
            monthFilter !== 'all' ||
            search.trim()) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setClientFilter('all');
                setMediaFilter('all');
                setMonthFilter('all');
                onClearInitialClient();
              }}
              className="glass-btn inline-flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-medium text-slate-700 whitespace-nowrap dark:text-[#E2EEF5]"
            >
              <X className="h-3.5 w-3.5" />
              <span>Xóa lọc</span>
            </button>
          )}
        </div>
      </div>

      {/* High-Density Liquid Glass Spreadsheet Table */}
      <div className="glass-panel overflow-hidden rounded-3xl">
        <div className="overflow-x-auto">
          {filteredJobs.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-semibold text-slate-800 dark:text-[#E2EEF5]">
                Không có dự án nào khớp bộ lọc hiện tại
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-[#E2EEF5]/65">
                Thử xóa bộ lọc hoặc nhấn &quot;Thêm dự án&quot; để tạo bản ghi mới.
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[1040px] border-collapse text-left">
              <thead>
                <tr className="border-b border-white/55 bg-white/35 text-xs font-semibold text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-[#6EB6C7]">
                  <th className="w-10 px-3 py-3 text-right">#</th>
                  <th className="px-3 py-3">Tên Dự Án / Nhãn Hàng</th>
                  <th className="px-3 py-3">Liên Hệ</th>
                  <th className="px-3 py-3">Loại Hình</th>
                  <th className="px-3 py-3">Tình Trạng</th>
                  <th className="px-3 py-3">Onset / Deadline</th>
                  <th className="px-3 py-3 text-right">Báo Giá</th>
                  <th className="px-3 py-3 text-right">Cọc</th>
                  <th className="px-3 py-3 text-right">Công Nợ</th>
                  <th className="px-3 py-3 text-right">Chi Phí</th>
                  <th className="px-4 py-3 text-right">Lợi Nhuận</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/45 text-xs dark:divide-white/8">
                {filteredJobs.map((job, idx) => (
                  <tr
                    key={job.id}
                    className={`group transition-colors hover:bg-white/45 dark:hover:bg-white/6 ${
                      job.status === 'Hủy' ? 'opacity-60' : ''
                    }`}
                  >
                    <td className="px-3 py-2.5 text-right font-mono text-[11px] text-slate-500 tabular-nums dark:text-[#E2EEF5]/45">
                      {idx + 1}
                    </td>
                    <td className="max-w-[260px] px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectJob(job)}
                        className="block w-full text-left"
                      >
                        <div className="truncate text-sm font-semibold text-slate-900 group-hover:text-[#4A43A8] dark:text-[#E2EEF5] dark:group-hover:text-[#2CE6B8]">
                          {job.name}
                        </div>
                        {job.notes && (
                          <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-[#E2EEF5]/55">
                            {job.notes.replace(/\n/g, ' · ')}
                          </div>
                        )}
                      </button>
                    </td>
                    <td className="max-w-[140px] truncate px-3 py-2.5 text-slate-700 dark:text-[#E2EEF5]/80">
                      {job.client || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap dark:text-[#E2EEF5]/65">
                      {job.mediaType}
                    </td>
                    <td className="px-3 py-2.5">
                      <select
                        aria-label={`Tình trạng của ${job.name}`}
                        value={job.status}
                        onChange={(e) =>
                          onQuickStatusChange(job.id, e.target.value as JobStatus)
                        }
                        className={`rounded-lg border border-transparent bg-transparent py-1 text-xs font-semibold hover:border-white/70 hover:bg-white/40 focus:border-[#3B62C4] focus:outline-none dark:hover:border-white/15 dark:hover:bg-white/8 ${getStatusTextClass(
                          job.status
                        )}`}
                      >
                        {JOB_STATUS_OPTIONS.map((st) => (
                          <option
                            key={st}
                            value={st}
                            className="bg-white text-slate-900 dark:bg-[#101735] dark:text-[#E2EEF5]"
                          >
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600 tabular-nums whitespace-nowrap dark:text-[#E2EEF5]/65">
                      <div>
                        {job.onsetDate
                          ? `Onset: ${formatDateDMY(job.onsetDate)}`
                          : job.quoteDate
                          ? `Chốt: ${formatDateDMY(job.quoteDate)}`
                          : '—'}
                      </div>
                      {job.deadline && (
                        <div className="text-slate-500 dark:text-[#E2EEF5]/45">
                          DL: {formatDateDMY(job.deadline)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap dark:text-[#E2EEF5]/90">
                      {formatVND(job.quoteAmount)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap dark:text-[#E2EEF5]/65">
                      {job.depositAmount > 0 ? formatVND(job.depositAmount) : '—'}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap ${
                        job.debtAmount > 0
                          ? 'font-bold text-red-600 dark:text-red-400'
                          : 'text-slate-400 dark:text-[#E2EEF5]/35'
                      }`}
                    >
                      {job.debtAmount > 0 ? formatVND(job.debtAmount) : '0 ₫'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap dark:text-[#E2EEF5]/70">
                      {job.costAmount > 0 ? formatVND(job.costAmount) : '0 ₫'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-teal-700 tabular-nums whitespace-nowrap dark:text-[#2CE6B8]">
                      {formatVND(job.profitAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-white/65 bg-white/45 font-mono text-xs font-bold text-slate-900 tabular-nums dark:border-white/12 dark:bg-white/6 dark:text-[#E2EEF5]">
                  <td colSpan={6} className="px-4 py-3 font-sans">
                    Tổng cộng ({filteredJobs.length} dự án hiển thị)
                  </td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">
                    {formatVND(filteredTotals.quote)}
                  </td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">
                    {formatVND(filteredTotals.deposit)}
                  </td>
                  <td className="px-3 py-3 text-right text-red-600 whitespace-nowrap dark:text-red-400">
                    {formatVND(filteredTotals.debt)}
                  </td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">
                    {formatVND(filteredTotals.cost)}
                  </td>
                  <td className="px-4 py-3 text-right text-teal-700 whitespace-nowrap dark:text-[#2CE6B8]">
                    {formatVND(filteredTotals.profit)}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
