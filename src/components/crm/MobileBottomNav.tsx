import {
  Calendar,
  Kanban,
  LayoutGrid,
  Menu,
  Receipt,
  Table2,
  Wallet,
} from 'lucide-react';
import { CrmViewSection } from '../../types/crm';

interface MobileBottomNavProps {
  activeSection: CrmViewSection;
  hasDebt: boolean;
  hasUnpaidPayables: boolean;
  onSelectSection: (section: CrmViewSection) => void;
  onOpenMenu: () => void;
}

const MOBILE_SECONDARY_SECTIONS: CrmViewSection[] = [
  'board',
  'clients',
  'schedule',
  'notes',
];

const TABLET_SECONDARY_SECTIONS: CrmViewSection[] = ['clients', 'notes'];

export function MobileBottomNav({
  activeSection,
  hasDebt,
  hasUnpaidPayables,
  onSelectSection,
  onOpenMenu,
}: MobileBottomNavProps) {
  const isMobileSecondaryActive =
    MOBILE_SECONDARY_SECTIONS.includes(activeSection);
  const isTabletSecondaryActive =
    TABLET_SECONDARY_SECTIONS.includes(activeSection);

  const tabs: {
    id: CrmViewSection;
    label: string;
    icon: typeof LayoutGrid;
    alert?: boolean;
    tabletOnly?: boolean;
  }[] = [
    { id: 'dashboard', label: 'Tổng quan', icon: LayoutGrid },
    { id: 'jobs', label: 'Dự án', icon: Table2 },
    { id: 'board', label: 'Tiến độ', icon: Kanban, tabletOnly: true },
    {
      id: 'debt',
      label: 'Công nợ',
      icon: Wallet,
      alert: hasDebt,
    },
    {
      id: 'partners',
      label: 'Chi phí',
      icon: Receipt,
      alert: hasUnpaidPayables,
    },
    { id: 'schedule', label: 'Lịch', icon: Calendar, tabletOnly: true },
  ];

  return (
    <nav
      aria-label="Điều hướng nhanh trên điện thoại và máy tính bảng"
      className="glass-dock fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-2xl rounded-3xl px-1.5 py-1.5 lg:hidden"
    >
      <div className="grid grid-cols-5 gap-0.5 md:grid-cols-7 md:gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSection === tab.id;
          const stateClass = isActive
            ? tab.alert
              ? 'bg-gradient-to-br from-red-500/18 to-red-600/12 text-red-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:from-red-500/25 dark:to-red-600/15 dark:text-red-400 dark:shadow-[inset_0_1px_0_rgba(226,238,245,0.2)]'
              : 'bg-gradient-to-br from-[#4A43A8]/18 via-[#3B62C4]/14 to-[#2CE6B8]/16 text-[#4A43A8] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:from-[#3B62C4]/40 dark:to-[#2CE6B8]/22 dark:text-[#2CE6B8] dark:shadow-[inset_0_1px_0_rgba(226,238,245,0.22)]'
            : tab.alert
            ? 'text-red-600 hover:bg-white/50 dark:text-red-400 dark:hover:bg-white/8'
            : 'text-slate-600 hover:bg-white/50 hover:text-slate-900 dark:text-[#E2EEF5]/70 dark:hover:bg-white/8 dark:hover:text-[#E2EEF5]';

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectSection(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 transition-all md:min-h-13 md:gap-1 ${
                tab.tabletOnly ? 'hidden md:flex' : 'flex'
              } ${stateClass}`}
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              <span className="text-[10px] font-semibold leading-tight md:text-[11px]">
                {tab.label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Mở menu đầy đủ"
          className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 transition-all md:min-h-13 md:gap-1 ${
            isTabletSecondaryActive
              ? 'bg-gradient-to-br from-[#4A43A8]/18 via-[#3B62C4]/14 to-[#2CE6B8]/16 text-[#4A43A8] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:from-[#3B62C4]/40 dark:to-[#2CE6B8]/22 dark:text-[#2CE6B8]'
              : isMobileSecondaryActive
              ? 'bg-gradient-to-br from-[#4A43A8]/18 to-[#3B62C4]/14 text-[#4A43A8] md:bg-none md:text-slate-600 dark:from-[#3B62C4]/40 dark:to-[#2CE6B8]/22 dark:text-[#2CE6B8] dark:md:bg-none dark:md:text-[#E2EEF5]/70'
              : 'text-slate-600 hover:bg-white/50 hover:text-slate-900 dark:text-[#E2EEF5]/70 dark:hover:bg-white/8 dark:hover:text-[#E2EEF5]'
          }`}
        >
          <Menu className="h-4.5 w-4.5 shrink-0" />
          <span className="text-[10px] font-semibold leading-tight md:text-[11px]">
            Thêm
          </span>
        </button>
      </div>
    </nav>
  );
}
