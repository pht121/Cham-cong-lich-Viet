import React, { useEffect, useState } from 'react';
import {
  Bell,
  Clock,
  Laptop,
  Moon,
  Sun,
  RotateCcw,
  Download,
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react';
import { WorkSettings } from '../types/app';
import { DEFAULT_WORK_SETTINGS } from '../utils/attendanceUtils';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsWorkspaceProps {
  settings: WorkSettings;
  onUpdateSettings: (next: WorkSettings) => void;
  onRequestNotificationPermission: () => Promise<void>;
  onTestShiftReminder: () => void;
  onNotifyToast: (msg: string) => void;
}

const WEEKDAY_OPTIONS = [
  { value: 1, label: 'T2' },
  { value: 2, label: 'T3' },
  { value: 3, label: 'T4' },
  { value: 4, label: 'T5' },
  { value: 5, label: 'T6' },
  { value: 6, label: 'T7' },
  { value: 0, label: 'CN' },
];

export const SettingsWorkspace: React.FC<SettingsWorkspaceProps> = ({
  settings,
  onUpdateSettings,
  onRequestNotificationPermission,
  onTestShiftReminder,
  onNotifyToast,
}) => {
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [updateFeedUrl, setUpdateFeedUrl] = useState('');
  const [appVersion, setAppVersion] = useState('1.0.0');
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);

  useEffect(() => {
    const bridge = (
      window as unknown as {
        desktopBridge?: {
          getUpdateConfig?: () => Promise<{ feedUrl: string; appVersion: string }>;
        };
      }
    ).desktopBridge;
    if (bridge?.getUpdateConfig) {
      bridge
        .getUpdateConfig()
        .then((cfg) => {
          setUpdateFeedUrl(cfg.feedUrl || '');
          setAppVersion(cfg.appVersion || '1.0.0');
        })
        .catch(() => {});
    }
  }, []);

  const handleCheckUpdate = async () => {
    const bridge = (
      window as unknown as {
        desktopBridge?: {
          setUpdateUrl?: (url: string) => Promise<{ feedUrl: string }>;
          checkForUpdates?: () => Promise<{ ok: boolean; reason?: string }>;
        };
      }
    ).desktopBridge;

    if (!bridge?.checkForUpdates) {
      onNotifyToast('Tính năng tự cập nhật hoạt động trên bản phần mềm .exe đã cài đặt.');
      return;
    }
    setIsCheckingUpdate(true);
    try {
      if (bridge.setUpdateUrl) {
        await bridge.setUpdateUrl(updateFeedUrl);
      }
      const res = await bridge.checkForUpdates();
      if (!res.ok && res.reason) {
        onNotifyToast(res.reason);
      }
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  const toggleWorkDay = (dayVal: number) => {
    const exists = settings.workDays.includes(dayVal);
    const nextDays = exists
      ? settings.workDays.filter((d) => d !== dayVal)
      : [...settings.workDays, dayVal].sort((a, b) => a - b);
    onUpdateSettings({ ...settings, workDays: nextDays });
  };

  const handleResetDefaults = () => {
    onUpdateSettings({ ...DEFAULT_WORK_SETTINGS, darkMode: settings.darkMode });
    onNotifyToast('Đã khôi phục khung giờ làm việc mặc định (07:30–11:30 & 13:00–17:00)');
  };

  const handleCopyBuildCmd = async () => {
    const cmd =
      'npm install --legacy-peer-deps && npm run build && cd desktop && npm install --legacy-peer-deps && npm run build:win';
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(true);
      onNotifyToast('Đã sao chép lệnh đóng gói Windows .exe');
      setTimeout(() => setCopiedCmd(false), 2000);
    } catch {
      onNotifyToast(cmd);
    }
  };

  const handleDownloadWindowsScript = () => {
    const batLines = [
      '@echo off',
      'chcp 65001 >nul',
      'cd /d "%~dp0"',
      'if exist "desktop\\package.json" goto RUN_BUILD',
      'if exist "..\\package.json" cd ..',
      '',
      ':RUN_BUILD',
      'echo === Dang dong goi ung dung Lich Viet Cham Cong cho Windows ===',
      'echo Thu muc hien tai: %cd%',
      'echo.',
      '',
      'echo "%cd%" | findstr /C:"&" >nul',
      'if not errorlevel 1 goto PATH_ERROR',
      '',
      'echo [1/4] Cai dat thu vien Web...',
      'call npm install --legacy-peer-deps --foreground-scripts',
      'if errorlevel 1 goto ERR_WEB_INSTALL',
      '',
      'echo.',
      'echo [2/4] Bien dich giao dien Web...',
      'call node node_modules\\vite\\bin\\vite.js build',
      'if errorlevel 1 goto ERR_WEB_BUILD',
      '',
      'echo.',
      'echo [3/4] Cai dat thu vien dong goi Windows Desktop...',
      'cd desktop',
      'call npm install --legacy-peer-deps --foreground-scripts',
      'if errorlevel 1 goto ERR_ELECTRON_INSTALL',
      '',
      'echo.',
      'echo [4/4] Tao file cai dat .exe...',
      'call npm run build:win',
      'if errorlevel 1 goto ERR_EXE_BUILD',
      '',
      'echo.',
      'echo === HOAN TAT! Da tao file .exe trong thu muc desktop\\release ===',
      'explorer "%cd%\\release"',
      'pause',
      'exit /b 0',
      '',
      ':PATH_ERROR',
      'echo [CANH BAO] Duong dan thu muc dang chua ky tu dac biet.',
      'echo Vui long doi ten thu muc thanh ten khong dau va khong co ky tu va. Vi du: D:\\LichViet',
      'pause',
      'exit /b 1',
      '',
      ':ERR_WEB_INSTALL',
      'echo [LOI] Cai dat thu vien Web that bai. Hay kiem tra Node.js hoac ket noi mang.',
      'pause',
      'exit /b 1',
      '',
      ':ERR_WEB_BUILD',
      'echo [LOI] Bien dich Web that bai. Neu dung Node v26+, hay chay: npm install-scripts approve esbuild',
      'pause',
      'exit /b 1',
      '',
      ':ERR_ELECTRON_INSTALL',
      'echo [LOI] Cai dat Electron that bai. Hay kiem tra ket noi mang hoac thu Node.js LTS v20/v22.',
      'pause',
      'exit /b 1',
      '',
      ':ERR_EXE_BUILD',
      'echo [LOI] Dong goi .exe that bai. Thu mo CMD voi quyen Administrator roi chay lai.',
      'pause',
      'exit /b 1',
    ];
    const batContent = batLines.join('\r\n') + '\r\n';
    const blob = new Blob([batContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Dong_Goi_Lich_Viet_Windows.bat';
    a.click();
    URL.revokeObjectURL(url);
    onNotifyToast('Đã tải file script Dong_Goi_Lich_Viet_Windows.bat');
  };

  const notificationSupported = typeof window !== 'undefined' && 'Notification' in window;
  const notificationPermission = notificationSupported ? Notification.permission : 'denied';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Cài đặt thời gian làm việc & nhắc nhở */}
      <section className="lg:col-span-7 space-y-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-rose-700 dark:text-rose-400" />
                Cấu hình giờ làm việc &amp; Chấm công tự động
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Mặc định Sáng 07:30–11:30 · Chiều 13:00–17:00. Tự động chấm giờ vào khi bật máy.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Mặc định
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Họ tên nhân sự (hiện trên báo cáo Excel)
              </label>
              <input
                type="text"
                value={settings.employeeName}
                onChange={(e) => onUpdateSettings({ ...settings, employeeName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Phòng ban / Đơn vị
              </label>
              <input
                type="text"
                value={settings.department}
                onChange={(e) => onUpdateSettings({ ...settings, department: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Bắt đầu sáng
              </label>
              <input
                type="time"
                value={settings.morningStart}
                onChange={(e) => onUpdateSettings({ ...settings, morningStart: e.target.value })}
                className="font-mono-tabular w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Kết thúc sáng
              </label>
              <input
                type="time"
                value={settings.morningEnd}
                onChange={(e) => onUpdateSettings({ ...settings, morningEnd: e.target.value })}
                className="font-mono-tabular w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Bắt đầu chiều
              </label>
              <input
                type="time"
                value={settings.afternoonStart}
                onChange={(e) => onUpdateSettings({ ...settings, afternoonStart: e.target.value })}
                className="font-mono-tabular w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Kết thúc chiều
              </label>
              <input
                type="time"
                value={settings.afternoonEnd}
                onChange={(e) => onUpdateSettings({ ...settings, afternoonEnd: e.target.value })}
                className="font-mono-tabular w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">
              Ngày làm việc trong tuần
            </span>
            <div className="flex flex-wrap gap-2">
              {WEEKDAY_OPTIONS.map((opt) => {
                const active = settings.workDays.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleWorkDay(opt.value)}
                    className={`h-9 w-11 rounded-lg text-xs font-semibold border transition-colors ${
                      active
                        ? 'border-rose-700 bg-rose-700 text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  Tự động chấm công khi bật máy tính / mở ứng dụng
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Tự động ghi nhận giờ vào lần đầu mở máy trong ngày làm việc
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.autoCheckInOnLaunch}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, autoCheckInOnLaunch: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-rose-700 focus:ring-rose-600"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  Tự động chốt giờ ra khi tắt máy / đóng ứng dụng
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Tự động lưu giờ ra khi tắt Windows hoặc thoát ứng dụng (kèm lưu dự phòng mỗi 30 giây)
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.autoCheckOutOnShutdown}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, autoCheckOutOnShutdown: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-rose-700 focus:ring-rose-600"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  Tự động nhắc nhở khi hết giờ làm việc (Sáng &amp; Chiều)
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Phát thông báo nổi và chuông nhắc khi đến giờ nghỉ trưa hoặc hết ca chiều
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.remindEndOfShift}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, remindEndOfShift: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-rose-700 focus:ring-rose-600"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  Nhắc trước khi hết ca
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Thông báo sớm để chủ động thu xếp công việc
                </div>
              </div>
              <select
                value={settings.remindBeforeShiftMinutes}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    remindBeforeShiftMinutes: Number(e.target.value),
                  })
                }
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-white"
              >
                <option value={0}>Đúng giờ hết ca (0 phút)</option>
                <option value={5}>Trước 5 phút</option>
                <option value={10}>Trước 10 phút</option>
                <option value={15}>Trước 15 phút</option>
              </select>
            </div>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  Âm thanh chuông nhắc nhở
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Phát tiếng chuông nhẹ khi đến giờ hẹn công việc hoặc hết ca
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.enableSoundAlerts}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, enableSoundAlerts: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-rose-700 focus:ring-rose-600"
              />
            </label>
          </div>
        </div>

        {/* Giao diện & Quyền thông báo */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Bell className="w-5 h-5 text-rose-700 dark:text-rose-400" />
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Thông báo Desktop &amp; Giao diện
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Trạng thái quyền thông báo:{' '}
                <span className="font-semibold">
                  {notificationPermission === 'granted'
                    ? 'Đã cấp phép'
                    : notificationPermission === 'denied'
                      ? 'Đang bị chặn trên trình duyệt'
                      : 'Chưa cấp phép'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {notificationPermission !== 'granted' && (
              <button
                type="button"
                onClick={onRequestNotificationPermission}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Bật thông báo Desktop
              </button>
            )}
            <button
              type="button"
              onClick={onTestShiftReminder}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Thử chuông &amp; thông báo
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, darkMode: !settings.darkMode })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-2 text-xs font-semibold text-white dark:text-slate-900"
            >
              {settings.darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {settings.darkMode ? 'Chế độ Sáng' : 'Chế độ Tối'}
            </button>
          </div>
        </div>
      </section>

      {/* Cài đặt trên máy tính Windows & Khởi chạy cùng Windows */}
      <aside className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex items-start gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <Laptop className="w-5 h-5 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Cài đặt trên Windows &amp; Khởi chạy cùng máy
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              2 cách chạy ứng dụng độc lập trên Windows với khay hệ thống (System Tray) và tự động chấm công khi bật máy.
            </p>
          </div>
        </div>

        {/* Cách 1: PWA Desktop */}
        <div className="space-y-2.5 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="text-xs font-bold text-slate-900 dark:text-white">
            Cách 1: Cài đặt trực tiếp thành Ứng dụng Desktop (PWA)
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Cài đặt trực tiếp từ Chrome / Microsoft Edge lên màn hình Desktop. Để tự khởi động cùng Windows: nhấn{' '}
            <code className="font-mono-tabular bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
              Win + R
            </code>{' '}
            gõ <code className="font-mono-tabular bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">shell:startup</code> và dán shortcut ứng dụng vào thư mục đó (hoặc bật mục &ldquo;Khởi động khi đăng nhập Windows&rdquo; trong <code className="font-mono-tabular">edge://apps</code>).
          </p>
          <div className="pt-1">
            <PWAInstallButton />
          </div>
        </div>

        {/* Cách 2: Native Windows Electron Tray (.exe) */}
        <div className="space-y-3">
          <div className="text-xs font-bold text-slate-900 dark:text-white">
            Cách 2: Đóng gói thành file cài đặt .exe gửi cho mọi người
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Bạn chỉ cần đóng gói 1 lần (hoặc dùng GitHub Actions tích hợp sẵn trong{' '}
            <code className="font-mono-tabular bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded">
              .github/workflows/build-windows.yml
            </code>
            ) để xuất ra 2 file trong{' '}
            <code className="font-mono-tabular bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded">
              desktop/release/
            </code>
            : file <strong>Setup .exe</strong> (Next → Install) và file <strong>Portable .exe</strong> (chạy ngay không cần cài). Người nhận không cần cài Node.js.
          </p>

          <div className="rounded-lg bg-slate-950 text-slate-100 p-3 font-mono-tabular text-[11px] overflow-x-auto">
            npm install --legacy-peer-deps &amp;&amp; npm run build &amp;&amp; cd desktop &amp;&amp; npm install --legacy-peer-deps &amp;&amp; npm run build:win
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyBuildCmd}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {copiedCmd ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCmd ? 'Đã sao chép' : 'Sao chép lệnh build'}
            </button>
            <button
              type="button"
              onClick={handleDownloadWindowsScript}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90"
            >
              <Download className="w-3.5 h-3.5" />
              Tải script .BAT mới (đã sửa lỗi)
            </button>
          </div>
        </div>

        {/* Cập nhật phần mềm tự động từ xa */}
        <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 dark:text-white">
              Cập nhật phần mềm tự động cho máy đã cài
            </span>
            <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
              Phiên bản hiện tại: v{appVersion}
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Nhập link thư mục chứa file{' '}
            <code className="font-mono-tabular bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded">
              latest.yml
            </code>{' '}
            và bộ cài mới (trên GitHub Releases, hosting hoặc server mạng LAN công ty). Khi tăng số phiên bản và đưa bản mới lên, các máy đã cài sẽ tự nhận thông báo cập nhật.
          </p>
          <div className="flex gap-2">
            <input
              type="url"
              value={updateFeedUrl}
              onChange={(e) => setUpdateFeedUrl(e.target.value)}
              placeholder="https://ten-mien-cua-ban/lich-viet-updates/"
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:border-rose-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCheckUpdate}
              disabled={isCheckingUpdate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCheckingUpdate ? 'animate-spin' : ''}`} />
              Kiểm tra
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
};
