import {
  AlertCircle,
  CheckCircle2,
  Download,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { MediaJob } from '../../types/crm';
import {
  exportJobsToCsv,
  formatVND,
  parseCrmCsvText,
} from '../../utils/crmCsvParser';
import { getTodayISO } from '../../utils/dateUtils';

interface CsvSyncModalProps {
  jobs: MediaJob[];
  isSignedIn: boolean;
  onClose: () => void;
  onImportJobs: (jobs: MediaJob[], mode: 'replace' | 'append') => Promise<void>;
  onRestoreOriginalCsv: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function CsvSyncModal({
  jobs,
  isSignedIn,
  onClose,
  onImportJobs,
  onRestoreOriginalCsv,
  onNotify,
}: CsvSyncModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [parsedPreview, setParsedPreview] = useState<MediaJob[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);

  const handleExportCsv = () => {
    const csv = exportJobsToCsv(jobs);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CRM-Media-Long-${getTodayISO()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify('Đã xuất tệp CSV tương thích Numbers / Excel / Google Sheets.');
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setParsedPreview(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseCrmCsvText(String(reader.result));
        if (parsed.length === 0) {
          setError(
            'Không tìm thấy dòng dự án hợp lệ trong tệp CSV. Đảm bảo tệp có cột "Tên Dự Án/Nhãn Hàng".'
          );
          return;
        }
        setParsedPreview(parsed);
      } catch {
        setError('Không thể phân tích tệp CSV. Vui lòng kiểm tra định dạng UTF-8.');
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleApplyImport = async (mode: 'replace' | 'append') => {
    if (!parsedPreview) return;
    setBusy(true);
    try {
      await onImportJobs(parsedPreview, mode);
      onNotify(
        mode === 'replace'
          ? `Đã thay thế và đồng bộ ${parsedPreview.length} dự án từ CSV.`
          : `Đã nối thêm ${parsedPreview.length} dự án từ CSV.`
      );
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async () => {
    setBusy(true);
    try {
      await onRestoreOriginalCsv();
      onNotify('Đã khôi phục nguyên bản 61 dự án từ tệp Job - Long.csv.');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const previewRevenue = parsedPreview
    ? parsedPreview
        .filter((j) => j.status !== 'Hủy')
        .reduce((s, j) => s + j.quoteAmount, 0)
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Nhập xuất CSV và đồng bộ dữ liệu"
    >
      <div
        className="fixed inset-0 bg-[#0B1026]/50 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="glass-modal relative z-10 w-full rounded-t-3xl pb-safe sm:max-w-lg sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-white/60 px-6 py-4 dark:border-white/10">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-[#E2EEF5]">
              Nhập / Xuất CSV &amp; Đồng bộ gốc
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-[#E2EEF5]/65">
              {isSignedIn
                ? 'Thay đổi từ CSV sẽ tự động đồng bộ lên Firebase Cloud'
                : 'Đăng nhập Google ở thanh bên để đồng bộ lên đám mây'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-500 hover:bg-white/60 dark:text-[#E2EEF5]/70 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          {/* Export CSV */}
          <div className="glass-panel flex items-center justify-between gap-4 rounded-2xl p-4">
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-[#E2EEF5]">
                Xuất toàn bộ {jobs.length} dự án ra tệp CSV
              </div>
              <div className="mt-0.5 text-xs text-slate-600 dark:text-[#E2EEF5]/65">
                Chuẩn UTF-8 tiếng Việt, mở trực tiếp bằng Apple Numbers, Excel hoặc Google Sheets trên macOS.
              </div>
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="glass-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Xuất CSV</span>
            </button>
          </div>

          {/* Import CSV */}
          <div className="glass-panel rounded-2xl p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-[#E2EEF5]">
                  Nhập thêm hoặc cập nhật từ tệp CSV
                </div>
                <div className="mt-0.5 text-xs text-slate-600 dark:text-[#E2EEF5]/65">
                  Hỗ trợ đúng cấu trúc bảng CRM Quản Lý Dự Án Media của bạn.
                </div>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFilePick}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="glass-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 dark:text-[#E2EEF5]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Chọn CSV</span>
              </button>
            </div>

            {error && (
              <div className="mt-3 flex items-start gap-2 text-xs font-medium text-red-600 dark:text-red-400">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {parsedPreview && (
              <div className="mt-3 border-t border-white/55 pt-3 dark:border-white/10">
                <div className="flex items-start gap-2 text-xs font-medium text-teal-700 dark:text-[#2CE6B8]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Đã đọc thành công {parsedPreview.length} dự án (Tổng doanh thu:{' '}
                    {formatVND(previewRevenue)}).
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleApplyImport('replace')}
                    className="glass-btn-primary rounded-xl px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                  >
                    Thay thế toàn bộ
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleApplyImport('append')}
                    className="glass-btn rounded-xl px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#E2EEF5]"
                  >
                    Nối thêm vào danh sách
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Restore original 61 CSV rows */}
          <div className="flex items-center justify-between border-t border-white/55 pt-4 dark:border-white/10">
            {confirmRestore ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-700 dark:text-[#E2EEF5]/85">
                  Khôi phục nguyên bản 61 dự án từ tệp gốc?
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRestore()}
                  className="glass-btn-primary rounded-xl px-3 py-1 text-xs font-semibold"
                >
                  Xác nhận
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRestore(false)}
                  className="glass-btn rounded-xl px-2.5 py-1 text-xs text-slate-700 dark:text-[#E2EEF5]"
                >
                  Hủy
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmRestore(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#4A43A8] dark:text-[#E2EEF5]/70 dark:hover:text-[#2CE6B8]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Nạp lại nguyên bản 61 dự án từ Job - Long.csv</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
