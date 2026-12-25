export function getTodayISO(): string {
  const now = new Date();
  return formatDateToISO(now);
}

export function formatDateToISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysISO(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  return formatDateToISO(date);
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function diffDaysFromToday(iso: string): number {
  const today = parseISODate(getTodayISO());
  const target = parseISODate(iso);
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((target.getTime() - today.getTime()) / msPerDay);
}

export function formatShortDateVN(iso: string | null): string {
  if (!iso) return 'Chưa đặt hạn';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  const currentYear = new Date().getFullYear().toString();
  return y === currentYear ? `${d}/${m}` : `${d}/${m}/${y}`;
}

export function formatFullDateVN(iso: string): string {
  const date = parseISODate(iso);
  return date.toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatRelativeDueLabel(
  iso: string | null,
  isDone: boolean
): { label: string; tone: 'overdue' | 'soon' | 'normal' | 'muted' } {
  if (!iso) {
    return { label: 'Không hạn', tone: 'muted' };
  }
  if (isDone) {
    return { label: formatShortDateVN(iso), tone: 'muted' };
  }

  const diff = diffDaysFromToday(iso);
  if (diff < 0) {
    return { label: `Quá hạn ${Math.abs(diff)} ngày`, tone: 'overdue' };
  }
  if (diff === 0) {
    return { label: 'Hôm nay', tone: 'soon' };
  }
  if (diff === 1) {
    return { label: 'Ngày mai', tone: 'soon' };
  }
  if (diff <= 3) {
    return { label: `Còn ${diff} ngày`, tone: 'soon' };
  }
  return { label: formatShortDateVN(iso), tone: 'normal' };
}

export function formatMinutesVN(minutes: number): string {
  if (minutes <= 0) return '0 phút';
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins} phút`;
  if (mins === 0) return `${hours} giờ`;
  return `${hours}g ${mins}p`;
}

export function formatTimerClock(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function formatRelativeTimestampVN(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export interface CalendarCell {
  iso: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
}

export function buildMonthCalendar(year: number, monthIndex: number): CalendarCell[] {
  const firstDay = new Date(year, monthIndex, 1);
  // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(year, monthIndex, 1 - startOffset);
  const todayISO = getTodayISO();

  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const current = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + i
    );
    const iso = formatDateToISO(current);
    cells.push({
      iso,
      dayNumber: current.getDate(),
      isCurrentMonth: current.getMonth() === monthIndex,
      isToday: iso === todayISO,
    });
  }
  return cells;
}
