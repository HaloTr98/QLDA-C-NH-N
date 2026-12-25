import { ArrowLeft, ArrowRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { JobStatus, MediaJob } from '../../types/crm';
import { formatDateDMY, formatShortVND, formatVND } from '../../utils/crmCsvParser';

interface JobBoardViewProps {
  jobs: MediaJob[];
  onSelectJob: (job: MediaJob) => void;
  onQuickStatusChange: (jobId: string, status: JobStatus) => void;
  onOpenNewJob: () => void;
}

interface BoardColumn {
  id: string;
  targetStatus: JobStatus;
  matchStatuses: JobStatus[];
  title: string;
  subtitle: string;
}

const BOARD_COLUMNS: BoardColumn[] = [
  {
    id: 'pre',
    targetStatus: 'Pre-production',
    matchStatuses: ['Báo giá', 'Pre-production', 'Onset'],
    title: 'Báo giá / Pre / Onset',
    subtitle: 'Chuẩn bị & Quay chụp',
  },
  {
    id: 'post',
    targetStatus: 'Post-production',
    matchStatuses: ['Post-production'],
    title: 'Post-production',
    subtitle: 'Đang dựng & chỉnh màu',
  },
  {
    id: 'done',
    targetStatus: 'Hoàn thành',
    matchStatuses: ['Hoàn thành'],
    title: 'Hoàn thành (Chờ thu)',
    subtitle: 'Đã giao bài, chờ thanh toán',
  },
  {
    id: 'paid',
    targetStatus: 'Đã thanh toán',
    matchStatuses: ['Đã thanh toán'],
    title: 'Đã thanh toán',
    subtitle: 'Quyết toán xong',
  },
];

export function JobBoardView({
  jobs,
  onSelectJob,
  onQuickStatusChange,
  onOpenNewJob,
}: JobBoardViewProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [overColId, setOverColId] = useState<string | null>(null);
  const [showAllPaid, setShowAllPaid] = useState(false);

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 border-b border-white/60 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-white/10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#E2EEF5]">
            Bảng tiến độ sản xuất
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-[#E2EEF5]/70">
            Kéo thả dự án qua từng giai đoạn; chuyển sang Đã thanh toán sẽ tự động tất toán công nợ về 0 ₫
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

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {BOARD_COLUMNS.map((col, colIndex) => {
          const colJobs = jobs
            .filter((j) => col.matchStatuses.includes(j.status))
            .sort((a, b) => b.sortOrder - a.sortOrder);
          const colValue = colJobs.reduce((sum, j) => sum + j.quoteAmount, 0);
          const visibleJobs =
            col.id === 'paid' && !showAllPaid ? colJobs.slice(0, 10) : colJobs;
          const isOver = overColId === col.id;

          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                if (overColId !== col.id) setOverColId(col.id);
              }}
              onDragLeave={() => {
                if (overColId === col.id) setOverColId(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData('text/plain') || draggedId;
                if (id) {
                  onQuickStatusChange(id, col.targetStatus);
                }
                setDraggedId(null);
                setOverColId(null);
              }}
              className={`glass-panel flex min-h-[480px] flex-col rounded-3xl transition-all ${
                isOver
                  ? 'ring-2 ring-[#2CE6B8]'
                  : ''
              }`}
            >
              {/* Column Header */}
              <div className="border-b border-white/55 px-4 py-3.5 dark:border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-[#E2EEF5]">
                    {col.title}
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#4A43A8] tabular-nums dark:text-[#2CE6B8]">
                    {colJobs.length}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-slate-600 dark:text-[#E2EEF5]/65">
                  <span>{col.subtitle}</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatShortVND(colValue)}
                  </span>
                </div>
              </div>

              {/* Cards */}
              <div className="flex-1 space-y-2.5 p-3">
                {visibleJobs.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-[#E2EEF5]/45">
                    Kéo dự án vào cột này
                  </div>
                ) : (
                  visibleJobs.map((job) => (
                    <div
                      key={job.id}
                      draggable
                      onDragStart={(e) => {
                        setDraggedId(job.id);
                        e.dataTransfer.setData('text/plain', job.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        setDraggedId(null);
                        setOverColId(null);
                      }}
                      className="group cursor-grab rounded-2xl border border-white/75 bg-white/70 p-3.5 shadow-xs backdrop-blur-md transition-all hover:bg-white/90 hover:shadow-md active:cursor-grabbing dark:border-white/12 dark:bg-[#141D40]/70 dark:hover:bg-[#1B2652]/85"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectJob(job)}
                        className="block w-full text-left"
                      >
                        <div className="text-sm font-semibold leading-snug text-slate-900 group-hover:text-[#4A43A8] dark:text-[#E2EEF5] dark:group-hover:text-[#2CE6B8]">
                          {job.name}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-600 dark:text-[#E2EEF5]/65">
                          <span>{job.client || 'Khách lẻ'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{job.mediaType}</span>
                          {job.deadline && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                DL {formatDateDMY(job.deadline)}
                              </span>
                            </>
                          )}
                        </div>
                      </button>

                      <div className="mt-3 flex items-center justify-between border-t border-white/55 pt-2.5 dark:border-white/10">
                        <div className="font-mono text-xs tabular-nums">
                          <span className="font-bold text-slate-900 dark:text-[#E2EEF5]">
                            {formatVND(job.quoteAmount)}
                          </span>
                          {job.debtAmount > 0 && (
                            <span className="ml-1.5 text-[11px] font-bold text-red-600 dark:text-red-400">
                              (Nợ {formatShortVND(job.debtAmount)})
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          {colIndex > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                onQuickStatusChange(
                                  job.id,
                                  BOARD_COLUMNS[colIndex - 1].targetStatus
                                )
                              }
                              title={`Lùi về ${BOARD_COLUMNS[colIndex - 1].title}`}
                              aria-label={`Lùi về ${BOARD_COLUMNS[colIndex - 1].title}`}
                              className="flex h-6.5 w-6.5 items-center justify-center rounded-lg text-slate-500 hover:bg-white/80 hover:text-[#4A43A8] dark:text-[#E2EEF5]/65 dark:hover:bg-white/10 dark:hover:text-[#2CE6B8]"
                            >
                              <ArrowLeft className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {colIndex < BOARD_COLUMNS.length - 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                onQuickStatusChange(
                                  job.id,
                                  BOARD_COLUMNS[colIndex + 1].targetStatus
                                )
                              }
                              title={`Chuyển sang ${BOARD_COLUMNS[colIndex + 1].title}`}
                              aria-label={`Chuyển sang ${BOARD_COLUMNS[colIndex + 1].title}`}
                              className="flex h-6.5 w-6.5 items-center justify-center rounded-lg text-slate-500 hover:bg-white/80 hover:text-[#4A43A8] dark:text-[#E2EEF5]/65 dark:hover:bg-white/10 dark:hover:text-[#2CE6B8]"
                            >
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}

                {col.id === 'paid' && colJobs.length > 10 && (
                  <button
                    type="button"
                    onClick={() => setShowAllPaid((prev) => !prev)}
                    className="glass-btn w-full rounded-xl py-2 text-xs font-semibold text-slate-700 dark:text-[#E2EEF5]"
                  >
                    {showAllPaid
                      ? 'Thu gọn danh sách đã thanh toán'
                      : `Xem thêm ${colJobs.length - 10} dự án đã thanh toán`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
