import {
  Calendar,
  CheckCircle2,
  Cloud,
  CloudOff,
  FileSpreadsheet,
  FileText,
  Kanban,
  LayoutGrid,
  LogIn,
  LogOut,
  Moon,
  Receipt,
  RefreshCw,
  Sun,
  Table2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  ACTIVE_PRODUCTION_STATUSES,
  CrmViewSection,
  JobExpense,
  MediaJob,
  SyncState,
  ThemeMode,
} from '../../types/crm';
import { formatShortVND } from '../../utils/crmCsvParser';
import { PWAInstallButton } from '../PWAInstallButton';

interface CrmSidebarProps {
  activeSection: CrmViewSection;
  jobs: MediaJob[];
  expenses: JobExpense[];
  theme: ThemeMode;
  user: User | null;
  syncState: SyncState;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectSection: (section: CrmViewSection) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenCsvModal: () => void;
  onToggleTheme: () => void;
}

export function CrmSidebar({
  activeSection,
  jobs,
  expenses,
  theme,
  user,
  syncState,
  mobileOpen,
  onCloseMobile,
  onSelectSection,
  onSignIn,
  onSignOut,
  onOpenCsvModal,
  onToggleTheme,
}: CrmSidebarProps) {
  const runningCount = jobs.filter((j) =>
    ACTIVE_PRODUCTION_STATUSES.includes(j.status)
  ).length;
  const totalDebt = jobs.reduce((sum, j) => sum + j.debtAmount, 0);
  const debtJobCount = jobs.filter((j) => j.debtAmount > 0).length;
  const unpaidPayables = expenses
    .filter((e) => !e.paid)
    .reduce((sum, e) => sum + e.amount, 0);

  const navItems: {
    id: CrmViewSection;
    label: string;
    icon: typeof LayoutGrid;
    meta?: string;
    alert?: boolean;
  }[] = [
    { id: 'dashboard', label: 'Tổng quan', icon: LayoutGrid },
    {
      id: 'jobs',
      label: 'Tất cả dự án',
      icon: Table2,
      meta: String(jobs.length),
    },
    {
      id: 'board',
      label: 'Bảng tiến độ',
      icon: Kanban,
      meta: runningCount > 0 ? String(runningCount) : undefined,
    },
    {
      id: 'debt',
      label: 'Công nợ phải thu',
      icon: Wallet,
      meta: debtJobCount > 0 ? formatShortVND(totalDebt) : undefined,
      alert: totalDebt > 0,
    },
    {
      id: 'partners',
      label: 'Chi phí & Đối tác',
      icon: Receipt,
      meta: unpaidPayables > 0 ? formatShortVND(unpaidPayables) : undefined,
      alert: unpaidPayables > 0,
    },
    { id: 'clients', label: 'Khách hàng & Agency', icon: Users },
    { id: 'schedule', label: 'Lịch Onset & Deadline', icon: Calendar },
    { id: 'notes', label: 'Ghi chú sản xuất', icon: FileText },
  ];

  const syncLabel =
    syncState === 'synced'
      ? 'Đã đồng bộ Cloud'
      : syncState === 'syncing' || syncState === 'connecting'
      ? 'Đang đồng bộ...'
      : syncState === 'offline'
      ? 'Ngoại tuyến (Cục bộ)'
      : syncState === 'error'
      ? 'Lỗi đồng bộ'
      : 'Lưu cục bộ trên máy';

  const renderAside = (isMobileDrawer: boolean) => (
    <aside
      className={`flex h-full w-64 flex-col pt-safe pb-safe text-slate-900 dark:text-[#E2EEF5] ${
        isMobileDrawer
          ? 'glass-modal rounded-r-3xl'
          : 'glass-dock rounded-3xl'
      }`}
    >
      {/* Brand Header */}
      <div className="flex h-14 items-center justify-between border-b border-white/60 px-5 dark:border-white/10">
        <button
          type="button"
          onClick={() => {
            onSelectSection('dashboard');
            onCloseMobile();
          }}
          className="bg-gradient-to-r from-[#4A43A8] via-[#3B62C4] to-[#2CE6B8] bg-clip-text text-base font-extrabold tracking-tight text-transparent whitespace-nowrap shrink-0 dark:from-[#E2EEF5] dark:via-[#6EB6C7] dark:to-[#2CE6B8]"
        >
          Media CRM
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Đóng thanh điều hướng"
          className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-white/60 hover:text-slate-900 lg:hidden dark:text-[#E2EEF5]/70 dark:hover:bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <nav aria-label="Điều hướng CRM" className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  onCloseMobile();
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#3B62C4] ${
                  isActive
                    ? 'bg-gradient-to-r from-[#4A43A8] to-[#3B62C4] text-white shadow-md shadow-[#4A43A8]/28'
                    : 'text-slate-700 hover:bg-white/60 hover:text-[#4A43A8] dark:text-[#E2EEF5]/80 dark:hover:bg-white/10 dark:hover:text-[#E2EEF5]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.meta && (
                  <span
                    className={`shrink-0 font-mono text-xs tabular-nums ${
                      isActive
                        ? 'font-semibold text-[#E2EEF5]'
                        : item.alert
                        ? 'font-bold text-red-600 dark:text-red-400'
                        : 'text-slate-500 dark:text-[#6EB6C7]/80'
                    }`}
                  >
                    {item.meta}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Cloud Sync Glass Block */}
        <div className="glass-panel mt-5 rounded-2xl p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-[#E2EEF5]">
            {syncState === 'synced' ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-[#2CE6B8]" />
            ) : syncState === 'syncing' || syncState === 'connecting' ? (
              <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-[#3B62C4] dark:text-[#2CE6B8]" />
            ) : syncState === 'offline' ? (
              <CloudOff className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" />
            ) : (
              <Cloud className="h-3.5 w-3.5 shrink-0 text-[#4A43A8] dark:text-[#6EB6C7]" />
            )}
            <span className="truncate">{syncLabel}</span>
          </div>

          {user ? (
            <div className="mt-2 space-y-2.5">
              <div className="truncate text-[11px] text-slate-600 dark:text-[#E2EEF5]/70">
                {user.email}
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="glass-btn flex w-full items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap dark:text-[#E2EEF5]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Đăng xuất đồng bộ</span>
              </button>
            </div>
          ) : (
            <div className="mt-2 space-y-2.5">
              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-[#E2EEF5]/70">
                Đăng nhập Google để đồng bộ toàn bộ {jobs.length} dự án lên đám mây theo thời gian thực.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="glass-btn-primary flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Đồng bộ với Google</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Data & Theme Utilities */}
      <div className="border-t border-white/60 p-3 dark:border-white/10">
        <div className="space-y-1">
          <PWAInstallButton />

          <button
            type="button"
            onClick={() => {
              onOpenCsvModal();
              onCloseMobile();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-white/60 hover:text-[#4A43A8] whitespace-nowrap dark:text-[#E2EEF5]/80 dark:hover:bg-white/10 dark:hover:text-[#E2EEF5]"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0" />
            <span>Nhập / Xuất CSV & Sao lưu</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-white/60 hover:text-[#4A43A8] whitespace-nowrap dark:text-[#E2EEF5]/80 dark:hover:bg-white/10 dark:hover:text-[#E2EEF5]"
          >
            {theme === 'light' ? (
              <>
                <Moon className="h-4 w-4 shrink-0" />
                <span>Giao diện tối</span>
              </>
            ) : (
              <>
                <Sun className="h-4 w-4 shrink-0 text-[#2CE6B8]" />
                <span>Giao diện sáng</span>
              </>
            )}
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:fixed lg:inset-y-3 lg:left-3 lg:z-30 lg:block">
        {renderAside(false)}
      </div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0B1026]/45 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{renderAside(true)}</div>
        </div>
      )}
    </>
  );
}
