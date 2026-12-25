import { Menu, Plus, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CostsAndPartnersView } from './components/crm/CostsAndPartnersView';
import { CrmDashboardView } from './components/crm/CrmDashboardView';
import { CrmSidebar } from './components/crm/CrmSidebar';
import { CsvSyncModal } from './components/crm/CsvSyncModal';
import {
  ClientsDirectoryView,
  DebtRecoveryView,
} from './components/crm/DebtAndClientsView';
import { JobBoardView } from './components/crm/JobBoardView';
import { JobDrawer } from './components/crm/JobDrawer';
import { JobsTableView } from './components/crm/JobsTableView';
import { MobileBottomNav } from './components/crm/MobileBottomNav';
import { ProductionNotesView } from './components/crm/ProductionNotesView';
import { ScheduleView } from './components/crm/ScheduleView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { useMediaCrm } from './hooks/useMediaCrm';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { CrmViewSection, MediaJob } from './types/crm';

function MediaCrmApp() {
  const isOnline = useOnlineStatus();
  const {
    jobs,
    notes,
    expenses,
    theme,
    user,
    syncState,
    syncError,
    toggleTheme,
    signInWithGoogle,
    signOutUser,
    createJob,
    updateJob,
    quickUpdateJobStatus,
    deleteJob,
    addExpense,
    updateExpense,
    renamePartner,
    toggleExpensePaid,
    settlePartnerExpenses,
    deleteExpense,
    importJobsBatch,
    restoreOriginalCsv,
    createNote,
    saveNote,
    deleteNote,
  } = useMediaCrm(isOnline);

  const [activeSection, setActiveSection] =
    useState<CrmViewSection>('dashboard');
  const [clientJumpFilter, setClientJumpFilter] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [drawerState, setDrawerState] = useState<{
    open: boolean;
    job: MediaJob | null;
    defaultOnsetDate?: string;
  }>({ open: false, job: null });

  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [activeSection]);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(id);
  }, [toast]);

  // macOS-native keyboard shortcuts: ⌘K or / to search jobs, Esc to close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (drawerState.open) setDrawerState({ open: false, job: null });
        else if (csvModalOpen) setCsvModalOpen(false);
        else if (mobileMenuOpen) setMobileMenuOpen(false);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveSection('jobs');
        window.setTimeout(() => searchInputRef.current?.focus(), 40);
        return;
      }

      if (!isTyping && e.key === '/') {
        e.preventDefault();
        setActiveSection('jobs');
        window.setTimeout(() => searchInputRef.current?.focus(), 40);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [csvModalOpen, drawerState.open, mobileMenuOpen]);

  const existingClients = useMemo(() => {
    const set = new Set<string>();
    jobs.forEach((j) => {
      if (j.client.trim()) set.add(j.client.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [jobs]);

  const existingPartners = useMemo(() => {
    const set = new Set<string>();
    expenses.forEach((e) => {
      if (e.partnerName.trim()) set.add(e.partnerName.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [expenses]);

  const hasDebt = useMemo(
    () => jobs.some((j) => j.debtAmount > 0),
    [jobs]
  );
  const hasUnpaidPayables = useMemo(
    () => expenses.some((e) => !e.paid && e.amount > 0),
    [expenses]
  );

  const breadcrumb = useMemo(() => {
    switch (activeSection) {
      case 'dashboard':
        return 'Media CRM / Tổng quan tài chính';
      case 'jobs':
        return 'Media CRM / Tất cả dự án';
      case 'board':
        return 'Media CRM / Bảng tiến độ';
      case 'debt':
        return 'Media CRM / Công nợ phải thu';
      case 'partners':
        return 'Media CRM / Chi phí & Đối tác';
      case 'clients':
        return 'Media CRM / Khách hàng & Agency';
      case 'schedule':
        return 'Media CRM / Lịch Onset & Deadline';
      case 'notes':
        return 'Media CRM / Ghi chú sản xuất';
    }
  }, [activeSection]);

  const handleSignIn = async () => {
    const ok = await signInWithGoogle();
    if (ok) {
      notify('Đã đăng nhập và đồng bộ dữ liệu CRM Media lên Firebase.');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    notify('Đã đăng xuất đồng bộ đám mây (dữ liệu vẫn lưu cục bộ trên máy).');
  };

  const handleJumpToClient = (clientName: string) => {
    setClientJumpFilter(clientName);
    setActiveSection('jobs');
  };

  return (
    <div className="min-h-dvh text-slate-900 dark:text-[#E2EEF5]">
      <CrmSidebar
        activeSection={activeSection}
        jobs={jobs}
        expenses={expenses}
        theme={theme}
        user={user}
        syncState={syncState}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          if (sec !== 'jobs') setClientJumpFilter('');
        }}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onOpenCsvModal={() => setCsvModalOpen(true)}
        onToggleTheme={toggleTheme}
      />

      {/* Main Content Column (Natural Document Scroll + Floating Top Header) */}
      <div className="flex min-h-dvh flex-col lg:pl-[17.5rem]">
        {/* Floating Liquid Glass Top Header */}
        <header className="sticky top-0 z-20 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-4 lg:px-8 lg:pt-3">
          <div className="glass-dock mx-auto flex h-13 max-w-[1400px] items-center justify-between gap-2.5 rounded-2xl px-3 sm:gap-4 sm:px-4 lg:h-14">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Mở thanh điều hướng"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#4A43A8] transition-colors hover:bg-white/60 lg:hidden dark:text-[#E2EEF5] dark:hover:bg-white/10"
              >
                <Menu className="h-5 w-5" />
              </button>
              <span className="truncate text-xs font-semibold tracking-tight text-slate-700 dark:text-[#E2EEF5]/85">
                {breadcrumb}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0 sm:gap-2.5">
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={() => setDrawerState({ open: true, job: null })}
                className="glass-btn-primary inline-flex h-8.5 items-center gap-1 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0 sm:gap-1.5 sm:px-3.5"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="sm:hidden">Thêm</span>
                <span className="hidden sm:inline">Thêm dự án</span>
              </button>
            </div>
          </div>
        </header>

        {syncError && (
          <div className="mx-auto mt-3 w-full max-w-[1400px] px-4 lg:px-8">
            <div className="rounded-2xl border border-red-300/80 bg-red-50/85 px-4 py-2.5 text-xs font-medium text-red-700 backdrop-blur-md dark:border-red-500/35 dark:bg-red-950/60 dark:text-red-300">
              {syncError}
            </div>
          </div>
        )}

        <main className="flex-1 pb-28 lg:pb-10">
          {activeSection === 'dashboard' && (
            <CrmDashboardView
              jobs={jobs}
              expenses={expenses}
              user={user}
              onOpenNewJob={() => setDrawerState({ open: true, job: null })}
              onSelectJob={(job) => setDrawerState({ open: true, job })}
              onQuickStatusChange={async (id, status) => {
                await quickUpdateJobStatus(id, status);
                notify(`Đã chuyển trạng thái sang "${status}".`);
              }}
              onGoToSection={(sec) => setActiveSection(sec)}
              onFilterByClient={handleJumpToClient}
              onSignIn={() => void handleSignIn()}
            />
          )}

          {activeSection === 'jobs' && (
            <JobsTableView
              jobs={jobs}
              initialClientFilter={clientJumpFilter}
              searchInputRef={searchInputRef}
              onClearInitialClient={() => setClientJumpFilter('')}
              onSelectJob={(job) => setDrawerState({ open: true, job })}
              onQuickStatusChange={async (id, status) => {
                await quickUpdateJobStatus(id, status);
                notify(`Đã cập nhật trạng thái sang "${status}".`);
              }}
              onOpenNewJob={() => setDrawerState({ open: true, job: null })}
            />
          )}

          {activeSection === 'board' && (
            <JobBoardView
              jobs={jobs}
              onSelectJob={(job) => setDrawerState({ open: true, job })}
              onQuickStatusChange={async (id, status) => {
                await quickUpdateJobStatus(id, status);
                notify(`Đã chuyển sang "${status}".`);
              }}
              onOpenNewJob={() => setDrawerState({ open: true, job: null })}
            />
          )}

          {activeSection === 'debt' && (
            <DebtRecoveryView
              jobs={jobs}
              onSelectJob={(job) => setDrawerState({ open: true, job })}
              onQuickStatusChange={async (id, status) => {
                await quickUpdateJobStatus(id, status);
                notify('Đã xác nhận thu tiền và cập nhật công nợ về 0 ₫.');
              }}
            />
          )}

          {activeSection === 'partners' && (
            <CostsAndPartnersView
              jobs={jobs}
              expenses={expenses}
              onSelectJob={(job) => setDrawerState({ open: true, job })}
              onAddExpense={async (input) => {
                await addExpense(input);
                notify(
                  `Đã thêm khoản chi cho "${input.partnerName}" và cập nhật chi phí dự án.`
                );
              }}
              onUpdateExpense={async (id, input) => {
                await updateExpense(id, input);
                notify(
                  `Đã cập nhật khoản chi "${input.partnerName}" và tính lại lợi nhuận dự án.`
                );
              }}
              onRenamePartner={async (oldName, newName) => {
                const count = await renamePartner(oldName, newName);
                if (count > 0) {
                  notify(
                    `Đã đổi tên đối tác "${oldName}" thành "${newName}" (${count} khoản chi).`
                  );
                }
                return count;
              }}
              onToggleExpensePaid={async (id, nextPaid) => {
                await toggleExpensePaid(id, nextPaid);
                notify(
                  nextPaid
                    ? 'Đã đánh dấu đã thanh toán cho đối tác.'
                    : 'Đã chuyển khoản chi về trạng thái chưa trả.'
                );
              }}
              onSettlePartner={async (partnerName) => {
                await settlePartnerExpenses(partnerName);
                notify(`Đã tất toán toàn bộ khoản chưa trả cho ${partnerName}.`);
              }}
              onDeleteExpense={async (id) => {
                await deleteExpense(id);
                notify('Đã xóa khoản chi và cập nhật lại lợi nhuận dự án.');
              }}
              onNotify={notify}
            />
          )}

          {activeSection === 'clients' && (
            <ClientsDirectoryView
              jobs={jobs}
              onFilterByClient={handleJumpToClient}
            />
          )}

          {activeSection === 'schedule' && (
            <ScheduleView
              jobs={jobs}
              onSelectJob={(job) => setDrawerState({ open: true, job })}
              onOpenNewJobWithDate={(iso) =>
                setDrawerState({ open: true, job: null, defaultOnsetDate: iso })
              }
            />
          )}

          {activeSection === 'notes' && (
            <ProductionNotesView
              notes={notes}
              jobs={jobs}
              onCreateNote={createNote}
              onSaveNote={saveNote}
              onDeleteNote={async (id) => {
                await deleteNote(id);
                notify('Đã xóa ghi chú.');
              }}
            />
          )}
        </main>
      </div>

      {/* Fixed Floating Apple Liquid Glass Bottom Dock (Mobile & Tablet) */}
      <MobileBottomNav
        activeSection={activeSection}
        hasDebt={hasDebt}
        hasUnpaidPayables={hasUnpaidPayables}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          if (sec !== 'jobs') setClientJumpFilter('');
        }}
        onOpenMenu={() => setMobileMenuOpen(true)}
      />

      {/* Create / Edit Job Drawer */}
      {drawerState.open && (
        <JobDrawer
          job={drawerState.job}
          jobExpenses={
            drawerState.job
              ? expenses.filter((e) => e.jobId === drawerState.job!.id)
              : []
          }
          defaultOnsetDate={drawerState.defaultOnsetDate}
          existingClients={existingClients}
          existingPartners={existingPartners}
          onClose={() => setDrawerState({ open: false, job: null })}
          onSave={async (input, nextJobExpenses) => {
            if (drawerState.job) {
              await updateJob(drawerState.job.id, input, nextJobExpenses);
              notify('Đã cập nhật thông tin dự án và chi phí đối tác.');
            } else {
              await createJob(input, nextJobExpenses);
              notify(`Đã thêm dự án "${input.name}".`);
            }
          }}
          onDelete={async (id) => {
            await deleteJob(id);
            notify('Đã xóa dự án.');
          }}
        />
      )}

      {/* CSV Import / Export Modal */}
      {csvModalOpen && (
        <CsvSyncModal
          jobs={jobs}
          isSignedIn={Boolean(user)}
          onClose={() => setCsvModalOpen(false)}
          onImportJobs={importJobsBatch}
          onRestoreOriginalCsv={restoreOriginalCsv}
          onNotify={notify}
        />
      )}

      {/* Offline PWA Banner */}
      <OfflineIndicator />

      {/* Ephemeral Liquid Glass Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="glass-dock fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-4 z-50 flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-900 sm:left-auto sm:right-5 lg:bottom-5 dark:text-[#E2EEF5]"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Đóng thông báo"
            className="opacity-70 transition-opacity hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MediaCrmApp />
    </ErrorBoundary>
  );
}
