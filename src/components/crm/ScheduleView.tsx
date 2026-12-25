import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { MediaJob } from '../../types/crm';
import { formatVND } from '../../utils/crmCsvParser';
import {
  buildMonthCalendar,
  formatFullDateVN,
  getTodayISO,
} from '../../utils/dateUtils';

interface ScheduleViewProps {
  jobs: MediaJob[];
  onSelectJob: (job: MediaJob) => void;
  onOpenNewJobWithDate: (isoDate: string) => void;
}

interface DayEvent {
  job: MediaJob;
  kind: 'Onset' | 'Deadline' | 'Chốt giá';
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export function ScheduleView({
  jobs,
  onSelectJob,
  onOpenNewJobWithDate,
}: ScheduleViewProps) {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(10);
  const [selectedISO, setSelectedISO] = useState(getTodayISO());

  const cells = useMemo(
    () => buildMonthCalendar(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const eventsByDate = useMemo(() => {
    const map = new Map<string, DayEvent[]>();
    const add = (iso: string, ev: DayEvent) => {
      if (!iso) return;
      const list = map.get(iso) ?? [];
      list.push(ev);
      map.set(iso, list);
    };

    for (const job of jobs) {
      if (job.status === 'Hủy') continue;
      if (job.onsetDate) add(job.onsetDate, { job, kind: 'Onset' });
      if (job.deadline && job.deadline !== job.onsetDate) {
        add(job.deadline, { job, kind: 'Deadline' });
      }
      if (!job.onsetDate && !job.deadline && job.quoteDate) {
        add(job.quoteDate, { job, kind: 'Chốt giá' });
      }
    }
    return map;
  }, [jobs]);

  const selectedEvents = eventsByDate.get(selectedISO) ?? [];

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    'vi-VN',
    { month: 'long', year: 'numeric' }
  );

  const goPrev = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNext = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const t = new Date();
    setViewYear(t.getFullYear());
    setViewMonth(t.getMonth());
    setSelectedISO(getTodayISO());
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 border-b border-white/60 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 capitalize dark:text-[#E2EEF5]">
            {monthLabel}
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-[#E2EEF5]/70">
            Lịch Ngày Onset (quay/chụp) và Deadline trả sản phẩm
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Tháng trước"
            className="glass-btn flex h-8.5 w-8.5 items-center justify-center rounded-xl text-slate-700 dark:text-[#E2EEF5]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={goToday}
            className="glass-btn h-8.5 rounded-xl px-3.5 text-xs font-semibold text-[#4A43A8] whitespace-nowrap dark:text-[#2CE6B8]"
          >
            Hôm nay
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Tháng sau"
            className="glass-btn flex h-8.5 w-8.5 items-center justify-center rounded-xl text-slate-700 dark:text-[#E2EEF5]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="glass-panel overflow-hidden rounded-3xl lg:col-span-8">
          <div className="grid grid-cols-7 border-b border-white/55 bg-white/35 text-center text-xs font-bold text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-[#6EB6C7]">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-2.5">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-white/45 dark:divide-white/8">
            {cells.map((cell) => {
              const evs = eventsByDate.get(cell.iso) ?? [];
              const isSelected = cell.iso === selectedISO;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedISO(cell.iso)}
                  className={`flex min-h-[88px] flex-col p-2 text-left transition-colors ${
                    isSelected
                      ? 'bg-[#3B62C4]/14 dark:bg-[#3B62C4]/25'
                      : 'hover:bg-white/45 dark:hover:bg-white/6'
                  } ${
                    !cell.isCurrentMonth
                      ? 'bg-white/15 text-slate-400 dark:bg-[#0B1026]/30 dark:text-[#E2EEF5]/35'
                      : ''
                  }`}
                >
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-lg font-mono text-xs tabular-nums ${
                      cell.isToday
                        ? 'bg-gradient-to-br from-[#4A43A8] to-[#3B62C4] font-bold text-white shadow-xs'
                        : isSelected
                        ? 'font-bold text-[#4A43A8] dark:text-[#2CE6B8]'
                        : ''
                    }`}
                  >
                    {cell.dayNumber}
                  </span>

                  <div className="mt-1.5 space-y-1">
                    {evs.slice(0, 2).map((ev, i) => (
                      <div
                        key={`${ev.job.id}-${ev.kind}-${i}`}
                        className={`truncate text-[11px] font-semibold ${
                          ev.kind === 'Onset'
                            ? 'text-[#3B62C4] dark:text-[#2CE6B8]'
                            : ev.kind === 'Deadline'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-slate-600 dark:text-[#6EB6C7]'
                        }`}
                      >
                        {ev.kind}: {ev.job.name}
                      </div>
                    ))}
                    {evs.length > 2 && (
                      <div className="font-mono text-[10px] text-slate-500 tabular-nums dark:text-[#E2EEF5]/50">
                        +{evs.length - 2} lịch khác
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Day Detail Panel */}
        <div className="glass-panel flex flex-col overflow-hidden rounded-3xl lg:col-span-4">
          <div className="flex items-center justify-between border-b border-white/55 bg-white/35 px-5 py-4 dark:border-white/10 dark:bg-white/5">
            <div>
              <div className="text-xs text-slate-600 dark:text-[#6EB6C7]">
                Lịch ngày chọn
              </div>
              <div className="mt-0.5 text-sm font-bold text-slate-900 capitalize dark:text-[#E2EEF5]">
                {formatFullDateVN(selectedISO)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenNewJobWithDate(selectedISO)}
              className="glass-btn-primary inline-flex h-8.5 items-center gap-1 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Đặt lịch</span>
            </button>
          </div>

          <div className="flex-1 p-4">
            {selectedEvents.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-[#E2EEF5]/60">
                Ngày này chưa có lịch Onset hay Deadline nào.
              </p>
            ) : (
              <ul className="divide-y divide-white/45 dark:divide-white/8">
                {selectedEvents.map((ev, i) => (
                  <li key={`${ev.job.id}-${ev.kind}-${i}`} className="py-3 first:pt-0">
                    <button
                      type="button"
                      onClick={() => onSelectJob(ev.job)}
                      className="block w-full text-left"
                    >
                      <div
                        className={`text-xs font-bold ${
                          ev.kind === 'Deadline'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-[#4A43A8] dark:text-[#2CE6B8]'
                        }`}
                      >
                        {ev.kind} · {ev.job.mediaType}
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-slate-900 hover:text-[#4A43A8] dark:text-[#E2EEF5] dark:hover:text-[#2CE6B8]">
                        {ev.job.name}
                      </div>
                      <div className="mt-1 text-xs text-slate-600 dark:text-[#E2EEF5]/65">
                        {ev.job.client || 'Khách lẻ'} · {ev.job.status} ·{' '}
                        <span className="font-mono tabular-nums">
                          {formatVND(ev.job.quoteAmount)}
                        </span>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
