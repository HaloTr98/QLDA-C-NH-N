import { ArrowRight, Check, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { JobStatus, MediaJob } from '../../types/crm';
import { formatDateDMY, formatVND } from '../../utils/crmCsvParser';

interface DebtViewProps {
  jobs: MediaJob[];
  onSelectJob: (job: MediaJob) => void;
  onQuickStatusChange: (jobId: string, status: JobStatus) => void;
}

export function DebtRecoveryView({
  jobs,
  onSelectJob,
  onQuickStatusChange,
}: DebtViewProps) {
  const unpaidJobs = useMemo(
    () =>
      jobs
        .filter((j) => j.debtAmount > 0)
        .sort((a, b) => b.debtAmount - a.debtAmount),
    [jobs]
  );

  const totalDebt = unpaidJobs.reduce((sum, j) => sum + j.debtAmount, 0);
  const doneDebt = unpaidJobs
    .filter((j) => j.status === 'Hoàn thành')
    .reduce((sum, j) => sum + j.debtAmount, 0);
  const inProgressDebt = totalDebt - doneDebt;

  const groupedByClient = useMemo(() => {
    const map = new Map<string, { client: string; debt: number; jobs: MediaJob[] }>();
    for (const j of unpaidJobs) {
      const key = j.client.trim() || 'Khách lẻ';
      const entry = map.get(key) ?? { client: key, debt: 0, jobs: [] };
      entry.debt += j.debtAmount;
      entry.jobs.push(j);
      map.set(key, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.debt - a.debt);
  }, [unpaidJobs]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="border-b border-white/60 pb-5 dark:border-white/10">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#E2EEF5]">
          Theo dõi công nợ phải thu
        </h1>
        <p className="mt-1 text-xs text-slate-600 dark:text-[#E2EEF5]/70">
          Đối soát theo từng khách hàng / agency và đánh dấu thanh toán ngay khi tiền về tài khoản
        </p>
      </div>

      {/* 3-Column Liquid Glass Debt Strip */}
      <div className="glass-panel grid grid-cols-1 overflow-hidden rounded-3xl sm:grid-cols-3 sm:divide-x sm:divide-white/55 dark:sm:divide-white/10">
        <div className="border-b border-white/55 p-5 sm:border-b-0 dark:border-white/10">
          <div className="text-xs font-medium text-slate-600 dark:text-[#6EB6C7]">
            Tổng công nợ hiện tại
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-red-600 tabular-nums dark:text-red-400">
            {formatVND(totalDebt)}
          </div>
          <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums dark:text-[#E2EEF5]/60">
            {unpaidJobs.length} dự án · {groupedByClient.length} khách hàng
          </div>
        </div>
        <div className="border-b border-white/55 p-5 sm:border-b-0 dark:border-white/10">
          <div className="text-xs font-medium text-slate-600 dark:text-[#6EB6C7]">
            Đã giao bài, sẵn sàng đòi nợ
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-red-600 tabular-nums dark:text-red-400">
            {formatVND(doneDebt)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-[#E2EEF5]/60">
            Trạng thái: Hoàn thành
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-600 dark:text-[#6EB6C7]">
            Đang hậu kỳ (sắp thu)
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-[#E2EEF5]">
            {formatVND(inProgressDebt)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-[#E2EEF5]/60">
            Trạng thái: Post-production / Đang chạy
          </div>
        </div>
      </div>

      {/* Grouped Client Debt Tables */}
      {groupedByClient.length === 0 ? (
        <div className="glass-panel rounded-3xl px-6 py-12 text-center">
          <p className="text-sm font-semibold text-teal-700 dark:text-[#2CE6B8]">
            Tuyệt vời — Không còn khoản công nợ nào chưa thu
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedByClient.map((group) => (
            <div
              key={group.client}
              className="glass-panel overflow-hidden rounded-3xl"
            >
              <div className="flex items-center justify-between border-b border-white/55 bg-white/35 px-5 py-3.5 dark:border-white/10 dark:bg-white/5">
                <div>
                  <span className="text-sm font-bold text-slate-900 dark:text-[#E2EEF5]">
                    {group.client}
                  </span>
                  <span className="ml-2 text-xs text-slate-600 dark:text-[#E2EEF5]/65">
                    · {group.jobs.length} dự án
                  </span>
                </div>
                <span className="font-mono text-sm font-bold text-red-600 tabular-nums dark:text-red-400">
                  {formatVND(group.debt)}
                </span>
              </div>

              <ul className="divide-y divide-white/45 dark:divide-white/8">
                {group.jobs.map((job) => (
                  <li
                    key={job.id}
                    className="flex flex-col gap-3 px-5 py-3.5 transition-colors hover:bg-white/35 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-white/5"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectJob(job)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="text-sm font-semibold text-slate-900 hover:text-[#4A43A8] dark:text-[#E2EEF5] dark:hover:text-[#2CE6B8]">
                        {job.name}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-600 dark:text-[#E2EEF5]/65">
                        <span>{job.status}</span>
                        <span aria-hidden="true">·</span>
                        <span>Báo giá {formatVND(job.quoteAmount)}</span>
                        {job.costAmount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Chi phí {formatVND(job.costAmount)}</span>
                          </>
                        )}
                        {job.deadline && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              Deadline {formatDateDMY(job.deadline)}
                            </span>
                          </>
                        )}
                      </div>
                      {job.notes && (
                        <p className="mt-1.5 whitespace-pre-line text-xs text-slate-500 dark:text-[#E2EEF5]/55">
                          {job.notes}
                        </p>
                      )}
                    </button>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-sm font-bold text-red-600 dark:text-red-400">
                          {formatVND(job.debtAmount)}
                        </div>
                        <div className="text-[11px] font-semibold text-teal-700 dark:text-[#2CE6B8]">
                          Lãi {formatVND(job.profitAmount)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onQuickStatusChange(job.id, 'Đã thanh toán')
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-teal-700/25 transition-all hover:brightness-110 whitespace-nowrap"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Đã thu tiền</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface ClientsDirectoryViewProps {
  jobs: MediaJob[];
  onFilterByClient: (clientName: string) => void;
}

export function ClientsDirectoryView({
  jobs,
  onFilterByClient,
}: ClientsDirectoryViewProps) {
  const [search, setSearch] = useState('');

  const clients = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        jobCount: number;
        cancelledCount: number;
        revenue: number;
        cost: number;
        profit: number;
        debt: number;
        types: Set<string>;
      }
    >();

    for (const j of jobs) {
      const key = j.client.trim() || 'Khách lẻ / Chưa ghi tên';
      const entry = map.get(key) ?? {
        name: key,
        jobCount: 0,
        cancelledCount: 0,
        revenue: 0,
        cost: 0,
        profit: 0,
        debt: 0,
        types: new Set<string>(),
      };

      entry.jobCount += 1;
      entry.types.add(j.mediaType);
      if (j.status === 'Hủy') {
        entry.cancelledCount += 1;
      } else {
        entry.revenue += j.quoteAmount;
        entry.cost += j.costAmount;
        entry.profit += j.profitAmount;
        entry.debt += j.debtAmount;
      }
      map.set(key, entry);
    }

    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter((c) => !q || c.name.toLowerCase().includes(q))
      .sort((a, b) => b.revenue - a.revenue);
  }, [jobs, search]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 border-b border-white/60 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-white/10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#E2EEF5]">
            Khách hàng &amp; Agency
          </h1>
          <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums dark:text-[#E2EEF5]/70">
            {clients.length} đầu mối liên hệ được tổng hợp tự động từ lịch sử dự án
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500 dark:text-[#6EB6C7]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên liên hệ / agency..."
            className="glass-input h-9 w-full rounded-xl pr-3 pl-8.5 text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none dark:text-[#E2EEF5] dark:placeholder:text-[#E2EEF5]/45"
          />
        </div>
      </div>

      <div className="glass-panel overflow-hidden rounded-3xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="border-b border-white/55 bg-white/35 text-xs font-semibold text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-[#6EB6C7]">
                <th className="px-4 py-3">Liên hệ / Agency</th>
                <th className="px-3 py-3">Loại hình</th>
                <th className="px-3 py-3 text-right">Số dự án</th>
                <th className="px-3 py-3 text-right">Tổng doanh thu</th>
                <th className="px-3 py-3 text-right">Tổng lợi nhuận</th>
                <th className="px-3 py-3 text-right">Công nợ</th>
                <th className="px-4 py-3 text-right">Xem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/45 text-sm dark:divide-white/8">
              {clients.map((c) => (
                <tr
                  key={c.name}
                  onClick={() =>
                    c.name !== 'Khách lẻ / Chưa ghi tên' &&
                    onFilterByClient(c.name)
                  }
                  className="cursor-pointer transition-colors hover:bg-white/45 dark:hover:bg-white/6"
                >
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-[#E2EEF5]">
                    {c.name}
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-600 dark:text-[#E2EEF5]/65">
                    {Array.from(c.types).join(' · ')}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs text-slate-700 tabular-nums dark:text-[#E2EEF5]/80">
                    {c.jobCount}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums dark:text-[#E2EEF5]">
                    {formatVND(c.revenue)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs font-semibold text-teal-700 tabular-nums dark:text-[#2CE6B8]">
                    {formatVND(c.profit)}
                  </td>
                  <td
                    className={`px-3 py-3 text-right font-mono text-xs tabular-nums ${
                      c.debt > 0
                        ? 'font-bold text-red-600 dark:text-red-400'
                        : 'text-slate-400 dark:text-[#E2EEF5]/35'
                    }`}
                  >
                    {formatVND(c.debt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {c.name !== 'Khách lẻ / Chưa ghi tên' && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A43A8] dark:text-[#2CE6B8]">
                        <span>Lọc job</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
