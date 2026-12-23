import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Minimize2, BellRing, X, WifiOff } from 'lucide-react';
import {
  ActiveTab,
  AttendanceRecord,
  CustomEvent,
  DailyNote,
  ScheduledTask,
  TaskCategory,
  WorkSettings,
} from './types/app';
import { usePersistentState } from './hooks/useAppStorage';
import {
  DEFAULT_WORK_SETTINGS,
  getNowHHMM,
  minutesToTime,
  timeToMinutes,
} from './utils/attendanceUtils';
import { formatDateKey, getDayAlmanac } from './utils/lunarCalendar';
import { playChime, sendDesktopNotification } from './utils/sound';
import { CalendarWorkspace } from './components/CalendarWorkspace';
import { AttendanceWorkspace } from './components/AttendanceWorkspace';
import { EventsWorkspace } from './components/EventsWorkspace';
import { SettingsWorkspace } from './components/SettingsWorkspace';
import { OvertimeModal } from './components/OvertimeModal';
import { SystemTrayWidget } from './components/SystemTrayWidget';
import { PWAInstallButton } from './components/PWAInstallButton';

interface UpdateStatusPayload {
  status: 'idle' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error';
  version?: string;
  percent?: number;
  message?: string;
}

interface DesktopBridge {
  isDesktopApp?: boolean;
  getBootInfo?: () => Promise<{ platform: string; appStartTimestamp: string; openAtLogin: boolean }>;
  hideToTray?: () => Promise<void>;
  showWindow?: () => Promise<void>;
  onSystemShutdown?: (callback: (isoTime: string) => void) => () => void;
  getUpdateConfig?: () => Promise<{ feedUrl: string; appVersion: string; isPackaged: boolean }>;
  setUpdateUrl?: (feedUrl: string) => Promise<{ feedUrl: string }>;
  checkForUpdates?: () => Promise<{ ok: boolean; reason?: string }>;
  downloadUpdate?: () => Promise<boolean>;
  installUpdate?: () => Promise<void>;
  onUpdateStatus?: (callback: (payload: UpdateStatusPayload) => void) => () => void;
}

declare global {
  interface Window {
    desktopBridge?: DesktopBridge;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('calendar');
  const [now, setNow] = useState<Date>(() => new Date());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => formatDateKey(new Date()));
  const [isMinimizedToTray, setIsMinimizedToTray] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Persistent state
  const [settings, setSettings] = usePersistentState<WorkSettings>(
    'lv_work_settings_v1',
    DEFAULT_WORK_SETTINGS
  );
  const [notesMap, setNotesMap] = usePersistentState<Record<string, DailyNote>>('lv_notes_v1', {});
  const [tasks, setTasks] = usePersistentState<ScheduledTask[]>('lv_tasks_v1', []);
  const [customEvents, setCustomEvents] = usePersistentState<CustomEvent[]>(
    'lv_custom_events_v1',
    []
  );
  const [attendanceMap, setAttendanceMap] = usePersistentState<Record<string, AttendanceRecord>>(
    'lv_attendance_v1',
    {}
  );
  const [shiftAlertLog, setShiftAlertLog] = usePersistentState<Record<string, boolean>>(
    'lv_shift_alert_log_v1',
    {}
  );

  // Modal & Alert Banner state
  const [overtimeModalDate, setOvertimeModalDate] = useState<string | null>(null);
  const [alertBanner, setAlertBanner] = useState<{ title: string; body: string } | null>(null);
  const [updateStatus, setUpdateStatus] = useState<UpdateStatusPayload>({ status: 'idle' });
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 4000);
  }, []);

  // Đồng bộ Dark Mode lên <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', Boolean(settings.darkMode));
  }, [settings.darkMode]);

  // Lắng nghe trạng thái cập nhật từ Desktop app
  useEffect(() => {
    const unsub = window.desktopBridge?.onUpdateStatus?.((payload) => {
      setUpdateStatus(payload);
      if (payload.status === 'not-available') {
        showToast(`Bạn đang dùng phiên bản mới nhất (v${payload.version || '1.0.0'}).`);
      } else if (payload.status === 'error' && payload.message) {
        showToast(`Lỗi cập nhật: ${payload.message}`);
      }
    });
    return () => {
      if (unsub) unsub();
    };
  }, [showToast]);

  // Theo dõi online/offline (PWA)
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Cập nhật đồng hồ thực mỗi giây
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Tự động chấm công giờ vào khi khởi chạy ứng dụng / bật máy
  useEffect(() => {
    if (!settings.autoCheckInOnLaunch) return;

    const recordBootAttendance = async () => {
      const current = new Date();
      const todayKey = formatDateKey(current);
      const isWorkDay = settings.workDays.includes(current.getDay());
      if (!isWorkDay) return;

      let bootTimeHHMM = getNowHHMM(current);
      let bootISO = current.toISOString();

      if (window.desktopBridge?.getBootInfo) {
        try {
          const info = await window.desktopBridge.getBootInfo();
          if (info?.appStartTimestamp) {
            const d = new Date(info.appStartTimestamp);
            if (!Number.isNaN(d.getTime()) && formatDateKey(d) === todayKey) {
              bootTimeHHMM = getNowHHMM(d);
              bootISO = info.appStartTimestamp;
            }
          }
        } catch {
          // Fallback to current launch time
        }
      }

      setAttendanceMap((prev) => {
        const next: Record<string, AttendanceRecord> = { ...prev };
        let changed = false;

        // Khôi phục giờ ra cho các ngày trước nếu máy bị tắt đột ngột bằng lastActiveTime
        if (settings.autoCheckOutOnShutdown) {
          for (const [k, rec] of Object.entries(next)) {
            if (k < todayKey && rec.checkIn && !rec.checkOut && rec.lastActiveTime) {
              next[k] = { ...rec, checkOut: rec.lastActiveTime };
              changed = true;
            }
          }
        }

        const existingToday = next[todayKey];
        if (!existingToday?.checkIn) {
          next[todayKey] = {
            dateKey: todayKey,
            checkIn: bootTimeHHMM,
            checkOut: null,
            autoRecorded: true,
            bootTimestamp: bootISO,
            lastActiveTime: bootTimeHHMM,
            overtimeEntries: existingToday?.overtimeEntries || [],
            note: existingToday?.note || '',
            statusOverride: existingToday?.statusOverride || 'working',
          };
          changed = true;
        } else if (settings.autoCheckOutOnShutdown && existingToday.checkOut) {
          // Nếu khởi động lại máy trong cùng ngày, tiếp tục theo dõi đến lần tắt máy cuối cùng
          next[todayKey] = {
            ...existingToday,
            checkOut: null,
            lastActiveTime: getNowHHMM(current),
          };
          changed = true;
        }

        return changed ? next : prev;
      });
    };

    recordBootAttendance();
  }, [settings.autoCheckInOnLaunch, settings.autoCheckOutOnShutdown, settings.workDays, setAttendanceMap]);

  // Cập nhật heartbeat mỗi 30 giây & tự động chốt giờ ra khi tắt máy / đóng ứng dụng
  useEffect(() => {
    const updateHeartbeat = () => {
      const current = new Date();
      const todayKey = formatDateKey(current);
      const hhmm = getNowHHMM(current);
      setAttendanceMap((prev) => {
        const cur = prev[todayKey];
        if (!cur?.checkIn || cur.lastActiveTime === hhmm) return prev;
        return {
          ...prev,
          [todayKey]: { ...cur, lastActiveTime: hhmm },
        };
      });
    };

    const heartbeatTimer = window.setInterval(updateHeartbeat, 30000);

    const recordShutdownCheckout = (isoTime?: string) => {
      if (!settings.autoCheckOutOnShutdown) return;
      const d = isoTime ? new Date(isoTime) : new Date();
      const todayKey = formatDateKey(d);
      const hhmm = getNowHHMM(d);
      try {
        const raw = localStorage.getItem('lv_attendance_v1');
        const map = raw ? (JSON.parse(raw) as Record<string, AttendanceRecord>) : {};
        const cur = map[todayKey];
        if (cur?.checkIn) {
          map[todayKey] = { ...cur, checkOut: hhmm, lastActiveTime: hhmm };
          localStorage.setItem('lv_attendance_v1', JSON.stringify(map));
        }
      } catch {
        // Ignore storage errors during unload
      }
    };

    const handleBeforeUnload = () => recordShutdownCheckout();
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleBeforeUnload);
    const unsubscribeElectron = window.desktopBridge?.onSystemShutdown?.((iso) =>
      recordShutdownCheckout(iso)
    );

    return () => {
      window.clearInterval(heartbeatTimer);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
      if (unsubscribeElectron) unsubscribeElectron();
    };
  }, [settings.autoCheckOutOnShutdown, setAttendanceMap]);

  // Bộ lập lịch nhắc hết giờ làm việc & nhắc việc hẹn giờ
  const triggerNotification = useCallback(
    (title: string, body: string, chimeType: 'task' | 'shiftEnd') => {
      setAlertBanner({ title, body });
      if (settings.enableSoundAlerts) {
        playChime(chimeType);
      }
      if (settings.enableDesktopNotifications) {
        sendDesktopNotification(title, body);
      }
    },
    [settings.enableDesktopNotifications, settings.enableSoundAlerts]
  );

  useEffect(() => {
    const checkReminders = () => {
      const current = new Date();
      const todayKey = formatDateKey(current);
      const curMin = current.getHours() * 60 + current.getMinutes();

      // 1. Nhắc hết giờ làm việc (nếu là ngày làm việc)
      if (settings.remindEndOfShift && settings.workDays.includes(current.getDay())) {
        const lead = settings.remindBeforeShiftMinutes || 0;
        const mRemindMin = timeToMinutes(settings.morningEnd) - lead;
        const aRemindMin = timeToMinutes(settings.afternoonEnd) - lead;

        const mLogKey = `${todayKey}-morning-${mRemindMin}`;
        if (curMin >= mRemindMin && curMin <= mRemindMin + 2 && !shiftAlertLog[mLogKey]) {
          setShiftAlertLog((prev) => ({ ...prev, [mLogKey]: true }));
          triggerNotification(
            `Sắp hết giờ làm ca sáng (${settings.morningEnd})`,
            lead > 0
              ? `Còn ${lead} phút nữa là hết ca sáng. Bạn hãy chủ động hoàn tất và lưu công việc.`
              : `Đã đến ${settings.morningEnd} — Hết giờ làm việc buổi sáng, chúc bạn nghỉ trưa ngon miệng!`,
            'shiftEnd'
          );
        }

        const aLogKey = `${todayKey}-afternoon-${aRemindMin}`;
        if (curMin >= aRemindMin && curMin <= aRemindMin + 2 && !shiftAlertLog[aLogKey]) {
          setShiftAlertLog((prev) => ({ ...prev, [aLogKey]: true }));
          triggerNotification(
            `Thông báo hết giờ làm việc (${settings.afternoonEnd})`,
            lead > 0
              ? `Còn ${lead} phút nữa là hết giờ hành chính. Nếu làm thêm, hãy vào mục Chấm bổ sung tăng ca.`
              : `Đã đến ${settings.afternoonEnd} — Hết giờ làm việc chiều! Nếu làm tiếp, hãy chấm bổ sung tăng ca nhé.`,
            'shiftEnd'
          );
        }
      }

      // 2. Nhắc công việc hẹn giờ trong ngày
      setTasks((prev) => {
        let changed = false;
        const next = prev.map((task) => {
          if (task.completed || task.remindedAt || task.dateKey !== todayKey) return task;
          const targetMin = timeToMinutes(task.time) - (task.remindBeforeMinutes || 0);
          if (curMin >= targetMin && curMin <= targetMin + 5) {
            changed = true;
            triggerNotification(
              `Nhắc việc lúc ${task.time}`,
              `${task.title}${task.remindBeforeMinutes > 0 ? ` (Nhắc trước ${task.remindBeforeMinutes} phút)` : ''}`,
              'task'
            );
            return { ...task, remindedAt: current.toISOString() };
          }
          return task;
        });
        return changed ? next : prev;
      });
    };

    checkReminders();
    const interval = window.setInterval(checkReminders, 10000);
    return () => window.clearInterval(interval);
  }, [settings, shiftAlertLog, setShiftAlertLog, setTasks, triggerNotification]);

  const handleSaveNote = (dateKey: string, content: string, category: TaskCategory) => {
    setNotesMap((prev) => ({
      ...prev,
      [dateKey]: {
        dateKey,
        content,
        category,
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const handleAddTask = (task: Omit<ScheduledTask, 'id' | 'createdAt' | 'completed'>) => {
    const newTask: ScheduledTask = {
      ...task,
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    setTasks((prev) => [...prev, newTask]);
    showToast(`Đã hẹn giờ công việc "${task.title}" lúc ${task.time}`);
  };

  const handleToggleTask = (id: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)));
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleAddCustomEvent = (ev: Omit<CustomEvent, 'id'>) => {
    const newEv: CustomEvent = {
      ...ev,
      id: `cev-${Date.now()}`,
    };
    setCustomEvents((prev) => [...prev, newEv]);
    showToast(`Đã thêm sự kiện "${ev.title}"`);
  };

  const handleDeleteCustomEvent = (id: string) => {
    setCustomEvents((prev) => prev.filter((c) => c.id !== id));
  };

  const handleUpdateAttendance = (dateKey: string, record: AttendanceRecord) => {
    setAttendanceMap((prev) => ({ ...prev, [dateKey]: record }));
    showToast(`Đã cập nhật chấm công ngày ${dateKey.split('-').reverse().join('/')}`);
  };

  const handleMinimizeToTray = async () => {
    if (window.desktopBridge?.hideToTray) {
      await window.desktopBridge.hideToTray();
    } else {
      setIsMinimizedToTray(true);
    }
  };

  const handleRequestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Trình duyệt hiện tại không hỗ trợ Web Notification.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      showToast('Đã bật thông báo Desktop thành công.');
    } else {
      showToast('Bạn chưa cấp quyền thông báo trên trình duyệt.');
    }
  };

  const handleTestShiftReminder = () => {
    triggerNotification(
      `Nhắc nhở hết giờ làm việc (${settings.afternoonEnd})`,
      `Đã đến ${settings.afternoonEnd} — Kết thúc ca làm việc chiều. Nếu bạn làm thêm, hãy bấm "Chấm bổ sung tăng ca".`,
      'shiftEnd'
    );
  };

  const todayKey = formatDateKey(now);
  const todayAlmanac = useMemo(() => getDayAlmanac(now), [now]);
  const todayTasks = useMemo(
    () => tasks.filter((t) => t.dateKey === todayKey).sort((a, b) => a.time.localeCompare(b.time)),
    [tasks, todayKey]
  );

  const attendanceTimes = useMemo(() => {
    const out: Record<string, { checkIn: string | null; checkOut: string | null }> = {};
    for (const [k, v] of Object.entries(attendanceMap)) {
      out[k] = { checkIn: v.checkIn, checkOut: v.checkOut };
    }
    return out;
  }, [attendanceMap]);

  // Nếu đang thu gọn xuống khay hệ thống
  if (isMinimizedToTray) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md text-center space-y-3">
          <p className="font-display text-lg font-bold text-slate-800 dark:text-slate-100">
            Ứng dụng đang ẩn dưới khay hệ thống
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Cửa sổ chính đã thu gọn. Bộ đếm chấm công và lịch nhắc việc vẫn chạy ngầm ở góc dưới bên phải màn hình.
          </p>
          <button
            type="button"
            onClick={() => setIsMinimizedToTray(false)}
            className="rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800"
          >
            Mở lại cửa sổ chính
          </button>
        </div>

        <SystemTrayWidget
          now={now}
          todayRecord={attendanceMap[todayKey]}
          settings={settings}
          todayTasks={todayTasks}
          onRestore={() => setIsMinimizedToTray(false)}
          onOpenOvertime={() => {
            setIsMinimizedToTray(false);
            setOvertimeModalDate(todayKey);
          }}
        />

        <OvertimeModal
          isOpen={Boolean(overtimeModalDate)}
          dateKey={overtimeModalDate || todayKey}
          record={overtimeModalDate ? attendanceMap[overtimeModalDate] : undefined}
          onClose={() => setOvertimeModalDate(null)}
          onSaveAttendance={handleUpdateAttendance}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Title (single text element) */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('calendar');
            }}
            className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Lịch Việt &amp; Chấm Công
          </a>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {(
              [
                ['calendar', 'Lịch Âm Dương'],
                ['attendance', 'Chấm Công'],
                ['events', 'Sự Kiện Năm'],
                ['settings', 'Cài Đặt'],
              ] as const
            ).map(([tabKey, label]) => (
              <button
                key={tabKey}
                type="button"
                onClick={() => setActiveTab(tabKey)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeTab === tabKey
                    ? 'border-rose-700 text-rose-700 dark:text-rose-400 font-semibold'
                    : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleMinimizeToTray}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              Thu gọn xuống khay
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        <div className="md:hidden border-t border-slate-200 dark:border-slate-800 px-4 py-2 flex items-center justify-between gap-2 overflow-x-auto">
          {(
            [
              ['calendar', 'Lịch Âm Dương'],
              ['attendance', 'Chấm Công'],
              ['events', 'Sự Kiện'],
              ['settings', 'Cài Đặt'],
            ] as const
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
                activeTab === tabKey
                  ? 'bg-rose-700 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Thanh thông tin nhanh hôm nay & Nút cài PWA (dưới header) */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-300">
            <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
              {now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {now.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-rose-700 dark:text-rose-400">
              {todayAlmanac.lunar.day}/{todayAlmanac.lunar.month} Âm lịch ({todayAlmanac.canChiDay})
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {todayAlmanac.isHoangDao ? 'Ngày Hoàng Đạo' : 'Ngày Hắc Đạo'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-slate-500 dark:text-slate-400 font-mono-tabular">
              Vào máy: {attendanceMap[todayKey]?.checkIn || 'Chưa chấm'} · Hết ca:{' '}
              {minutesToTime(timeToMinutes(settings.afternoonEnd))}
            </span>
            <PWAInstallButton compact />
          </div>
        </div>
      </div>

      {/* Banner có phiên bản phần mềm mới (Desktop Auto-Updater) */}
      {(updateStatus.status === 'available' ||
        updateStatus.status === 'downloading' ||
        updateStatus.status === 'downloaded') && (
        <div className="mx-auto max-w-[1380px] w-full px-4 sm:px-6 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm">
            <div>
              <div className="font-bold text-slate-900 dark:text-white">
                {updateStatus.status === 'downloaded'
                  ? `Bản cập nhật v${updateStatus.version || ''} đã tải xong`
                  : updateStatus.status === 'downloading'
                    ? `Đang tải bản cập nhật (${updateStatus.percent || 0}%)...`
                    : `Đã có phiên bản mới v${updateStatus.version || ''}`}
              </div>
              <div className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                {updateStatus.status === 'downloaded'
                  ? 'Bấm khởi động lại để áp dụng tính năng mới (dữ liệu chấm công và ghi chú được giữ nguyên).'
                  : 'Cập nhật trực tiếp không cần tải lại bộ cài từ bên ngoài.'}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {updateStatus.status === 'available' && (
                <button
                  type="button"
                  onClick={() => window.desktopBridge?.downloadUpdate?.()}
                  className="rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  Tải &amp; cập nhật ngay
                </button>
              )}
              {updateStatus.status === 'downloaded' && (
                <button
                  type="button"
                  onClick={() => window.desktopBridge?.installUpdate?.()}
                  className="rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  Khởi động lại để cài
                </button>
              )}
              <button
                type="button"
                onClick={() => setUpdateStatus({ status: 'idle' })}
                aria-label="Đóng thông báo cập nhật"
                className="p-1 text-slate-500 hover:text-slate-800 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Banner nhắc nhở công việc / hết giờ làm việc */}
      {alertBanner && (
        <div className="mx-auto max-w-[1380px] w-full px-4 sm:px-6 pt-4">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-4 py-3 text-sm">
            <div className="flex items-start gap-3">
              <BellRing className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-slate-900 dark:text-white">{alertBanner.title}</div>
                <div className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                  {alertBanner.body}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAlertBanner(null);
                  setOvertimeModalDate(todayKey);
                }}
                className="rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-900"
              >
                Chấm tăng ca
              </button>
              <button
                type="button"
                onClick={() => setAlertBanner(null)}
                aria-label="Đóng thông báo"
                className="p-1 text-slate-500 hover:text-slate-800 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-[1380px] px-4 sm:px-6 py-6">
        {activeTab === 'calendar' && (
          <CalendarWorkspace
            selectedDateKey={selectedDateKey}
            onSelectDateKey={setSelectedDateKey}
            notesMap={notesMap}
            onSaveNote={handleSaveNote}
            tasks={tasks}
            onAddTask={handleAddTask}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
            customEvents={customEvents}
            attendanceTimes={attendanceTimes}
            onOpenEventsTab={() => setActiveTab('events')}
          />
        )}

        {activeTab === 'attendance' && (
          <AttendanceWorkspace
            now={now}
            attendanceMap={attendanceMap}
            notesMap={notesMap}
            tasks={tasks}
            settings={settings}
            onUpdateAttendance={handleUpdateAttendance}
            onOpenOvertimeModal={(dk) => setOvertimeModalDate(dk)}
            onTestShiftReminder={handleTestShiftReminder}
            onNotifyToast={showToast}
          />
        )}

        {activeTab === 'events' && (
          <EventsWorkspace
            now={now}
            customEvents={customEvents}
            onAddCustomEvent={handleAddCustomEvent}
            onDeleteCustomEvent={handleDeleteCustomEvent}
            onJumpToDate={(dk) => {
              setSelectedDateKey(dk);
              setActiveTab('calendar');
            }}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsWorkspace
            settings={settings}
            onUpdateSettings={setSettings}
            onRequestNotificationPermission={handleRequestNotificationPermission}
            onTestShiftReminder={handleTestShiftReminder}
            onNotifyToast={showToast}
          />
        )}
      </main>

      {/* Modal Chấm công & Tăng ca */}
      <OvertimeModal
        isOpen={Boolean(overtimeModalDate)}
        dateKey={overtimeModalDate || todayKey}
        record={overtimeModalDate ? attendanceMap[overtimeModalDate] : undefined}
        onClose={() => setOvertimeModalDate(null)}
        onSaveAttendance={handleUpdateAttendance}
      />

      {/* Offline PWA Indicator */}
      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-lg">
          <WifiOff className="w-3.5 h-3.5" />
          Chế độ ngoại tuyến — Dữ liệu lưu cục bộ trên máy
        </div>
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2.5 text-xs font-semibold text-white dark:text-slate-900 shadow-xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
