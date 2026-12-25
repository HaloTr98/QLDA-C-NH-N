import {
  ArrowRight,
  Check,
  Cloud,
  Plus,
} from 'lucide-react';
import { useMemo } from 'react';
import { User } from 'firebase/auth';
import {
  ACTIVE_PRODUCTION_STATUSES,
  JobExpense,
  JobStatus,
  MediaJob,
} from '../../types/crm';
import {
  formatDateDMY,
  formatShortVND,
  formatVND,
  getMonthKey,
  getSortableMonthKey,
} from '../../utils/crmCsvParser';

interface CrmDashboardViewProps {
  jobs: MediaJob[];
  expenses: JobExpense[];
  user: User | null;
  onOpenNewJob: () => void;
  onSelectJob: (job: MediaJob) => void;
  onQuickStatusChange: (jobId: string, status: JobStatus) => void;
  onGoToSection: (section: 'jobs' | 'debt' | 'clients' | 'partners') => void;
  onFilterByClient: (clientName: string) => void;
  onSignIn: () => void;
}

export function CrmDashboardView({
  jobs,
  expenses,
  user,
  onOpenNewJob,
  onSelectJob,
  onQuickStatusChange,
  onGoToSection,
  onFilterByClient,
  onSignIn,
}: CrmDashboardViewProps) {
  const kpis = useMemo(() => {
    let totalRevenue = 0;
    let totalCost = 0;
    let totalProfit = 0;
    let totalDebt = 0;
    let runningCount = 0;
    let paidCount = 0;
    let cancelledCount = 0;

    for (const j of jobs) {
      totalCost += j.costAmount;
      if (j.status === 'Hủy') {
        cancelledCount += 1;
        continue;
      }
      totalRevenue += j.quoteAmount;
      totalProfit += j.profitAmount;
      totalDebt += j.debtAmount;
      if (ACTIVE_PRODUCTION_STATUSES.includes(j.status)) runningCount += 1;
      if (j.status === 'Đã thanh toán') paidCount += 1;
    }

    const profitMargin =
      totalRevenue > 0 ? Math.round((totalProfit / totalRevenue) * 100) : 0;

    return {
      totalRevenue,
      totalCost,
      totalProfit,
      totalDebt,
      runningCount,
      paidCount,
      cancelledCount,
      profitMargin,
    };
  }, [jobs]);

  const activeAndDebtJobs = useMemo(() => {
    return jobs
      .filter(
        (j) =>
          j.debtAmount > 0 || ACTIVE_PRODUCTION_STATUSES.includes(j.status)
      )
      .sort((a, b) => b.debtAmount - a.debtAmount);
  }, [jobs]);

  const monthlyStats = useMemo(() => {
    const map = new Map<
      string,
      { sortKey: string; label: string; revenue: number; profit: number; count: number }
    >();

    for (const j of jobs) {
      if (j.status === 'Hủy') continue;
      const sortKey = getSortableMonthKey(j);
      if (sortKey === '0000-00') continue;
      const label = getMonthKey(j);
      const entry = map.get(sortKey) ?? {
        sortKey,
        label,
        revenue: 0,
        profit: 0,
        count: 0,
      };
      entry.revenue += j.quoteAmount;
      entry.profit += j.profitAmount;
      entry.count += 1;
      map.set(sortKey, entry);
    }

    const list = Array.from(map.values()).sort((a, b) =>
      a.sortKey.localeCompare(b.sortKey)
    );
    const maxRevenue = list.reduce((m, item) => Math.max(m, item.revenue), 1);
    return { list, maxRevenue };
  }, [jobs]);

  const topClients = useMemo(() => {
    const map = new Map<
      string,
      { name: string; revenue: number; profit: number; debt: number; count: number }
    >();

    for (const j of jobs) {
      if (j.status === 'Hủy') continue;
      const key = j.client.trim() || 'Khách lẻ / Chưa ghi tên';
      const entry = map.get(key) ?? {
        name: key,
        revenue: 0,
        profit: 0,
        debt: 0,
        count: 0,
      };
      entry.revenue += j.quoteAmount;
      entry.profit += j.profitAmount;
      entry.debt += j.debtAmount;
      entry.count += 1;
      map.set(key, entry);
    }

    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 7);
  }, [jobs]);

  const unpaidPartnerTotal = useMemo(
    () => expenses.filter((e) => !e.paid).reduce((s, e) => s + e.amount, 0),
    [expenses]
  );

  return (
    <div className="mx-auto max-w-6xl space-y-7 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-white/60 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-white/10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#E2EEF5]">
            CRM Quản Lý Dự Án Media
          </h1>
          <p className="mt-1 text-xs text-slate-600 tabular-nums dark:text-[#E2EEF5]/70">
            {jobs.length} dự án tổng cộng · {kpis.paidCount} đã thanh toán ·{' '}
            {kpis.runningCount} đang sản xuất · {kpis.cancelledCount} đã hủy
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {!user && (
            <button
              type="button"
              onClick={onSignIn}
              className="glass-btn inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-[#4A43A8] whitespace-nowrap shrink-0 dark:text-[#E2EEF5]"
            >
              <Cloud className="h-3.5 w-3.5 text-[#3B62C4] dark:text-[#2CE6B8]" />
              <span>Bật đồng bộ Cloud</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenNewJob}
            className="glass-btn-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm dự án mới</span>
          </button>
        </div>
      </div>

      {/* 5-Column Frosted Liquid Glass KPI Strip */}
      <section
        aria-label="Chỉ số tài chính CRM"
        className="glass-panel grid grid-cols-2 overflow-hidden rounded-3xl lg:grid-cols-5 lg:divide-x lg:divide-white/55 dark:lg:divide-white/10"
      >
        <div className="border-b border-r border-white/55 p-4 lg:border-b-0 lg:border-r-0 dark:border-white/10">
          <div className="text-xs font-medium text-slate-600 dark:text-[#6EB6C7]">
            Tổng Doanh Thu
          </div>
          <div className="mt-2 font-mono text-lg font-bold text-slate-900 tabular-nums dark:text-[#E2EEF5]">
            {formatVND(kpis.totalRevenue)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-[#E2EEF5]/60">
            Không tính dự án hủy
          </div>
        </div>

        <div className="border-b border-white/55 p-4 lg:border-b-0 dark:border-white/10">
          <div className="text-xs font-medium text-slate-600 dark:text-[#6EB6C7]">
            Tổng Lợi Nhuận
          </div>
          <div className="mt-2 font-mono text-lg font-bold text-teal-700 tabular-nums dark:text-[#2CE6B8]">
            {formatVND(kpis.totalProfit)}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums dark:text-[#E2EEF5]/60">
            Biên lợi nhuận {kpis.profitMargin}%
          </div>
        </div>

        <button
          type="button"
          onClick={() => onGoToSection('debt')}
          className="border-b border-r border-white/55 p-4 text-left transition-colors hover:bg-white/40 lg:border-b-0 lg:border-r-0 dark:border-white/10 dark:hover:bg-white/5"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-600 dark:text-[#6EB6C7]">
            <span>Công Nợ Phải Thu</span>
            <ArrowRight className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
          </div>
          <div
            className={`mt-2 font-mono text-lg font-bold tabular-nums ${
              kpis.totalDebt > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-slate-900 dark:text-[#E2EEF5]'
            }`}
          >
            {formatVND(kpis.totalDebt)}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums dark:text-[#E2EEF5]/60">
            {jobs.filter((j) => j.debtAmount > 0).length} dự án chưa thanh toán
          </div>
        </button>

        <button
          type="button"
          onClick={() => onGoToSection('partners')}
          className="border-b border-white/55 p-4 text-left transition-colors hover:bg-white/40 lg:border-b-0 dark:border-white/10 dark:hover:bg-white/5"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-600 dark:text-[#6EB6C7]">
            <span>Tổng Chi Phí</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#3B62C4] dark:text-[#2CE6B8]" />
          </div>
          <div className="mt-2 font-mono text-lg font-bold text-slate-900 tabular-nums dark:text-[#E2EEF5]">
            {formatVND(kpis.totalCost)}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums dark:text-[#E2EEF5]/60">
            {unpaidPartnerTotal > 0 ? (
              <span className="font-semibold text-red-600 dark:text-red-400">
                Chưa trả đối tác {formatShortVND(unpaidPartnerTotal)}
              </span>
            ) : (
              'OS, thiết bị, cashback'
            )}
          </div>
        </button>

        <div className="col-span-2 p-4 lg:col-span-1">
          <div className="text-xs font-medium text-slate-600 dark:text-[#6EB6C7]">
            Dự Án Đang Chạy
          </div>
          <div className="mt-2 font-mono text-lg font-bold text-[#4A43A8] tabular-nums dark:text-[#6EB6C7]">
            {kpis.runningCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-[#E2EEF5]/60">
            Đang sản xuất / hậu kỳ
          </div>
        </div>
      </section>

      {/* Active & Outstanding Debt Priority Table */}
      <section>
        <div className="flex items-center justify-between pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-[#E2EEF5]">
              Dự án đang chạy &amp; Công nợ chờ thu
            </h2>
            <p className="text-xs text-slate-600 dark:text-[#E2EEF5]/65">
              Ưu tiên hoàn thiện hậu kỳ và đối soát thanh toán
            </p>
          </div>
          <button
            type="button"
            onClick={() => onGoToSection('debt')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A43A8] hover:text-[#3B62C4] whitespace-nowrap shrink-0 dark:text-[#2CE6B8]"
          >
            <span>Chi tiết công nợ</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="glass-panel overflow-hidden rounded-3xl">
          <div className="overflow-x-auto">
            {activeAndDebtJobs.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs text-slate-600 dark:text-[#E2EEF5]/65">
                Không còn dự án đang chạy hay công nợ tồn đọng.
              </div>
            ) : (
              <table className="w-full min-w-[740px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/55 bg-white/35 text-xs font-semibold text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-[#6EB6C7]">
                    <th className="px-4 py-3">Dự án / Nhãn hàng</th>
                    <th className="px-3 py-3">Liên hệ</th>
                    <th className="px-3 py-3">Tình trạng</th>
                    <th className="px-3 py-3">Deadline</th>
                    <th className="px-3 py-3 text-right">Báo giá</th>
                    <th className="px-3 py-3 text-right">Công nợ</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/45 text-sm dark:divide-white/8">
                  {activeAndDebtJobs.map((job) => (
                    <tr
                      key={job.id}
                      className="transition-colors hover:bg-white/45 dark:hover:bg-white/6"
                    >
                      <td className="max-w-xs px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onSelectJob(job)}
                          className="block w-full text-left"
                        >
                          <div className="truncate font-semibold text-slate-900 hover:text-[#4A43A8] dark:text-[#E2EEF5] dark:hover:text-[#2CE6B8]">
                            {job.name}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-[#E2EEF5]/60">
                            {job.mediaType}
                            {job.costAmount > 0 && (
                              <>
                                {' · '}Chi phí {formatShortVND(job.costAmount)}
                              </>
                            )}
                          </div>
                        </button>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-700 dark:text-[#E2EEF5]/80">
                        {job.client || '—'}
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold whitespace-nowrap">
                        <span
                          className={
                            job.status === 'Post-production'
                              ? 'text-[#3B62C4] dark:text-[#6EB6C7]'
                              : job.status === 'Hoàn thành'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-[#4A43A8] dark:text-[#2CE6B8]'
                          }
                        >
                          {job.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap dark:text-[#E2EEF5]/65">
                        {formatDateDMY(job.deadline)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap dark:text-[#E2EEF5]/85">
                        {formatVND(job.quoteAmount)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs font-bold text-red-600 tabular-nums whitespace-nowrap dark:text-red-400">
                        {formatVND(job.debtAmount)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            onQuickStatusChange(job.id, 'Đã thanh toán')
                          }
                          className="glass-btn inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-teal-700 hover:border-teal-500/50 whitespace-nowrap dark:text-[#2CE6B8]"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Đã thu tiền</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </section>

      {/* Bottom 2-Column Split: Monthly Performance & Top Clients */}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
        {/* Monthly Revenue & Profit Bar Breakdown */}
        <section className="lg:col-span-7">
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-[#E2EEF5]">
              Doanh thu &amp; Lợi nhuận theo tháng
            </h2>
            <span className="text-xs text-slate-600 dark:text-[#E2EEF5]/65">
              Theo ngày Onset / Chốt giá
            </span>
          </div>

          <div className="glass-panel rounded-3xl p-5">
            {monthlyStats.list.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                Chưa có dữ liệu tháng.
              </p>
            ) : (
              <div className="space-y-3.5">
                {monthlyStats.list.map((m) => {
                  const revPct = Math.max(
                    3,
                    Math.round((m.revenue / monthlyStats.maxRevenue) * 100)
                  );
                  const profPct = Math.max(
                    0,
                    Math.round((m.profit / monthlyStats.maxRevenue) * 100)
                  );
                  return (
                    <div key={m.sortKey} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-semibold text-slate-800 tabular-nums dark:text-[#E2EEF5]">
                          Tháng {m.label}{' '}
                          <span className="font-sans font-normal text-slate-500 dark:text-[#E2EEF5]/60">
                            ({m.count} job)
                          </span>
                        </span>
                        <span className="font-mono text-slate-600 tabular-nums dark:text-[#E2EEF5]/75">
                          {formatShortVND(m.revenue)} · Lãi{' '}
                          <strong className="font-bold text-teal-700 dark:text-[#2CE6B8]">
                            {formatShortVND(m.profit)}
                          </strong>
                        </span>
                      </div>
                      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#4A43A8]/12 dark:bg-white/10">
                        <div
                          className="absolute inset-y-0 left-0 rounded-full bg-[#6EB6C7]/55 dark:bg-[#3B62C4]/55"
                          style={{ width: `${revPct}%` }}
                        />
                        <div
                          className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#4A43A8] via-[#3B62C4] to-[#2CE6B8]"
                          style={{ width: `${profPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                <div className="flex items-center gap-4 border-t border-white/55 pt-3 text-[11px] text-slate-600 dark:border-white/10 dark:text-[#E2EEF5]/65">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-gradient-to-r from-[#4A43A8] to-[#2CE6B8]" />
                    Lợi nhuận ròng
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#6EB6C7]/70 dark:bg-[#3B62C4]/70" />
                    Chi phí / Doanh thu gộp
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Top Clients / Agencies */}
        <section className="lg:col-span-5">
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-[#E2EEF5]">
              Khách hàng &amp; Agency hàng đầu
            </h2>
            <button
              type="button"
              onClick={() => onGoToSection('clients')}
              className="text-xs font-semibold text-[#4A43A8] hover:text-[#3B62C4] whitespace-nowrap dark:text-[#2CE6B8]"
            >
              Xem tất cả
            </button>
          </div>

          <div className="glass-panel overflow-hidden rounded-3xl">
            <ul className="divide-y divide-white/45 dark:divide-white/8">
              {topClients.map((client) => (
                <li key={client.name}>
                  <button
                    type="button"
                    onClick={() => onFilterByClient(client.name)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/45 dark:hover:bg-white/6"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-slate-900 dark:text-[#E2EEF5]">
                        {client.name}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums dark:text-[#E2EEF5]/65">
                        {client.count} dự án
                        {client.debt > 0 && (
                          <span className="font-semibold text-red-600 dark:text-red-400">
                            {' · '}Nợ {formatShortVND(client.debt)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono tabular-nums">
                      <div className="text-xs font-bold text-slate-900 dark:text-[#E2EEF5]">
                        {formatVND(client.revenue)}
                      </div>
                      <div className="text-[11px] font-semibold text-teal-700 dark:text-[#2CE6B8]">
                        Lãi {formatShortVND(client.profit)}
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
