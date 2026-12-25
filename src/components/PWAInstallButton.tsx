import {
  Check,
  Copy,
  Download,
  Laptop,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

type GuideTab = 'iphone' | 'macos';

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isMacOS,
    isSafari,
    isIOSNonSafari,
    install,
  } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [guideTab, setGuideTab] = useState<GuideTab>('iphone');
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    setGuideTab(isIOS ? 'iphone' : 'macos');
  }, [isIOS]);

  useEffect(() => {
    if (!showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuide]);

  if (isInstalled) {
    return null;
  }

  const appUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  const handleClick = async () => {
    if (isInstallable && !isIOS) {
      await install();
    } else {
      setGuideTab(isIOS ? 'iphone' : 'macos');
      setShowGuide(true);
    }
  };

  const handleCopyUrl = async () => {
    if (!appUrl) return;
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      // Clipboard may be blocked in restricted contexts; user can still select the URL manually.
    }
  };

  const fullLabel = isIOS
    ? 'Cài lên iPhone'
    : isInstallable
    ? 'Cài app (Mac & iPhone)'
    : isMacOS
    ? 'Cài lên Mac & iPhone'
    : 'Cài đặt ứng dụng';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'glass-btn inline-flex h-8.5 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[#4A43A8] focus-visible:outline-2 focus-visible:outline-[#3B62C4] whitespace-nowrap shrink-0 sm:px-3 dark:text-[#E2EEF5]'
            : 'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#4A43A8] transition-colors hover:bg-white/60 focus-visible:outline-2 focus-visible:outline-[#3B62C4] whitespace-nowrap dark:text-[#2CE6B8] dark:hover:bg-white/10'
        }
      >
        {isIOS ? (
          <Smartphone className="h-4 w-4 shrink-0" />
        ) : isMacOS ? (
          <Laptop className="h-4 w-4 shrink-0" />
        ) : (
          <Download className="h-4 w-4 shrink-0" />
        )}
        {compact ? (
          <>
            <span className="sm:hidden">Cài app</span>
            <span className="hidden sm:inline">{fullLabel}</span>
          </>
        ) : (
          <span>{fullLabel}</span>
        )}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Hướng dẫn cài đặt ứng dụng Media CRM"
        >
          <div
            className="fixed inset-0 bg-[#0B1026]/50 backdrop-blur-xs"
            onClick={() => setShowGuide(false)}
            aria-hidden="true"
          />
          <div className="glass-modal relative z-10 max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl p-5 pb-safe sm:max-w-md sm:rounded-3xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-[#E2EEF5]">
                  Cài Media CRM lên thiết bị
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-[#E2EEF5]/70">
                  Chạy độc lập toàn màn hình, hỗ trợ ngoại tuyến và tự động đồng bộ dữ liệu giữa Mac &amp; iPhone qua tài khoản Google.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Đóng hướng dẫn"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-white/60 dark:text-[#E2EEF5]/70 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Platform Switcher Tabs */}
            <div
              role="tablist"
              aria-label="Chọn nền tảng cài đặt"
              className="glass-segmented mt-4 grid grid-cols-2 rounded-2xl p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={guideTab === 'iphone'}
                onClick={() => setGuideTab('iphone')}
                className={`flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                  guideTab === 'iphone'
                    ? 'bg-gradient-to-r from-[#4A43A8] to-[#3B62C4] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#E2EEF5]/70 dark:hover:text-[#E2EEF5]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>iPhone / iPad</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={guideTab === 'macos'}
                onClick={() => setGuideTab('macos')}
                className={`flex min-h-9 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                  guideTab === 'macos'
                    ? 'bg-gradient-to-r from-[#4A43A8] to-[#3B62C4] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#E2EEF5]/70 dark:hover:text-[#E2EEF5]'
                }`}
              >
                <Laptop className="h-3.5 w-3.5" />
                <span>macOS (Dock)</span>
              </button>
            </div>

            {guideTab === 'iphone' ? (
              <div className="mt-4 space-y-3.5">
                {isIOSNonSafari && (
                  <div className="rounded-2xl border border-red-300/70 bg-red-50/80 p-3 text-xs leading-relaxed text-red-800 dark:border-red-500/35 dark:bg-red-950/50 dark:text-red-200">
                    Bạn đang mở bằng trình duyệt ngoài Safari (Chrome, Zalo hoặc trình duyệt trong app). Hãy sao chép link bên dưới và mở bằng <strong>Safari</strong> trên iPhone để cài lên Màn hình chính.
                  </div>
                )}

                {appUrl && (
                  <div className="glass-panel rounded-2xl p-3">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-[#6EB6C7]">
                      Đường link mở trên Safari iPhone
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <code className="flex-1 truncate font-mono text-xs text-slate-800 dark:text-[#E2EEF5]">
                        {appUrl}
                      </code>
                      <button
                        type="button"
                        onClick={() => void handleCopyUrl()}
                        className="glass-btn inline-flex h-8 shrink-0 items-center gap-1 rounded-xl px-2.5 text-xs font-medium text-slate-700 dark:text-[#E2EEF5]"
                      >
                        {copiedUrl ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-[#2CE6B8]" />
                            <span>Đã chép</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Sao chép</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <ol className="space-y-3 text-xs leading-relaxed text-slate-700 dark:text-[#E2EEF5]/85">
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-bold text-[#4A43A8] dark:text-[#2CE6B8]">
                      01.
                    </span>
                    <span>
                      Mở đường link ứng dụng bằng trình duyệt <strong>Safari</strong> trên iPhone (gửi nhanh từ Mac sang iPhone qua AirDrop hoặc iMessage).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-bold text-[#4A43A8] dark:text-[#2CE6B8]">
                      02.
                    </span>
                    <span>
                      Bấm biểu tượng{' '}
                      <Share className="mx-0.5 inline h-3.5 w-3.5 text-[#3B62C4] dark:text-[#2CE6B8]" />{' '}
                      <strong>Chia sẻ</strong> ở giữa thanh công cụ dưới cùng của Safari.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-bold text-[#4A43A8] dark:text-[#2CE6B8]">
                      03.
                    </span>
                    <span>
                      Cuộn xuống chọn{' '}
                      <PlusSquare className="mx-0.5 inline h-3.5 w-3.5 text-slate-700 dark:text-[#E2EEF5]" />{' '}
                      <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong> → bấm{' '}
                      <strong>Thêm</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-bold text-[#4A43A8] dark:text-[#2CE6B8]">
                      04.
                    </span>
                    <span>
                      Mở biểu tượng <strong>Media CRM</strong> từ Màn hình chính và bấm{' '}
                      <strong>Đồng bộ với Google</strong> cùng tài khoản để dữ liệu tự khớp với máy Mac.
                    </span>
                  </li>
                </ol>
              </div>
            ) : (
              <div className="mt-4 space-y-3.5">
                <div className="glass-panel rounded-2xl p-3.5">
                  <div className="text-xs font-semibold text-slate-900 dark:text-[#E2EEF5]">
                    Cách 1: Dùng Safari trên macOS Sonoma / Sequoia{' '}
                    {isSafari && isMacOS ? '(Đang dùng)' : ''}
                  </div>
                  <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-[#E2EEF5]/75">
                    <li>
                      1. Trên thanh menu góc trên bên trái màn hình Mac, chọn{' '}
                      <strong>Tệp (File)</strong> →{' '}
                      <strong>Thêm vào Dock (Add to Dock...)</strong>.
                    </li>
                    <li>
                      2. Đặt tên <strong>Media CRM</strong> và nhấn{' '}
                      <strong>Thêm</strong>. Biểu tượng app sẽ xuất hiện ngay trên thanh Dock và thư mục Ứng dụng.
                    </li>
                  </ol>
                </div>

                <div className="glass-panel rounded-2xl p-3.5">
                  <div className="text-xs font-semibold text-slate-900 dark:text-[#E2EEF5]">
                    Cách 2: Dùng Google Chrome / Arc / Edge trên macOS
                  </div>
                  <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-[#E2EEF5]/75">
                    <li>
                      1. Nhấn biểu tượng cài đặt ở cuối thanh địa chỉ URL, hoặc vào menu{' '}
                      <strong>⋮ → Lưu và chia sẻ → Cài đặt Media CRM</strong>.
                    </li>
                    <li>
                      2. Nhấn <strong>Cài đặt</strong> — ứng dụng sẽ được tạo trong thư mục{' '}
                      <span className="font-mono">~/Applications/Chrome Apps</span> và ghim trực tiếp lên Dock.
                    </li>
                  </ol>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="glass-btn-primary mt-5 min-h-11 w-full rounded-xl py-2.5 text-xs font-semibold"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}
    </>
  );
}
