import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="glass-dock fixed right-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-3 z-50 flex items-center gap-2 rounded-2xl border-red-400/50 px-3.5 py-2.5 text-xs font-medium text-red-700 sm:right-auto sm:left-4 lg:bottom-4 dark:border-red-500/40 dark:text-red-300"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Chế độ ngoại tuyến — Dữ liệu đang lưu trên thiết bị và sẽ tự đồng bộ khi có mạng.</span>
    </div>
  );
}
