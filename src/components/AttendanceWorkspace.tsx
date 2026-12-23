import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSpreadsheet,
  Plus,
  BellRing,
  CheckCircle2,
  Edit3,
  LogIn,
  LogOut,
} from 'lucide-react';
import { AttendanceRecord, DailyNote, ScheduledTask, WorkSettings } from '../types/app';
import {
  calculateWorkedHours,
  getDayOfWeekLabel,
  getNowHHMM,
  getStandardDailyHours,
  timeToMinutes,
} from '../utils/attendanceUtils';
import { exportMonthlyExcelReport } from '../utils/excelExport';
import { resolveEventsForYear } from '../utils/eventsCatalog';
import { formatDateKey, getDayAlmanac } from '../utils/lunarCalendar';

interface AttendanceWorkspaceProps {
  now: Date;
  attendanceMap: Record<string, AttendanceRecord>;
  notesMap: Record<string, DailyNote>;
  tasks: ScheduledTask[];
  settings: WorkSettings;
  onUpdateAttendance: (dateKey: string, record: AttendanceRecord) => void;
  onOpenOvertimeModal: (dateKey: string) => void;
  onTestShiftReminder: () => void;
  onNotifyToast: (msg: string) => void;
}

export const AttendanceWorkspace: React.FC<AttendanceWorkspaceProps> = ({
  now,
  attendanceMap,
  notesMap,
  tasks,
  settings,
  onUpdateAttendance,
  onOpenOvertimeModal,
  onTestShiftReminder,
  onNotifyToast,
}) => {
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth() + 1); // 1..12

  const todayKey = formatDateKey(now);
  const todayRecord = attendanceMap[todayKey];
  const todayWorked = calculateWorkedHours(todayRecord, settings, true, now);
  const stdDaily = getStandardDailyHours(settings);

  const yearHolidays = useMemo(() => {
    const map = new Map<string, string>();
    for (const ev of resolveEventsForYear(viewYear, [])) {
      if (ev.isOfficialHoliday) map.set(ev.dateKey, ev.title);
    }
    return map;
  }, [viewYear]);

  // Tính thời gian còn lại tới lúc hết ca hiện tại
  const shiftStatusText = useMemo(() => {
    const curMin = now.getHours() * 60 + now.getMinutes();
    const mStart = timeToMinutes(settings.morningStart);
    const mEnd = timeToMinutes(settings.morningEnd);
    const aStart = timeToMinutes(settings.afternoonStart);
    const aEnd = timeToMinutes(settings.afternoonEnd);

    if (curMin < mStart) return `Chưa vào ca sáng (bắt đầu ${settings.morningStart})`;
    if (curMin <= mEnd) {
      const rem = mEnd - curMin;
      return `Ca sáng · Còn ${Math.floor(rem / 60)}g ${rem % 60}p đến giờ nghỉ trưa (${settings.morningEnd})`;
    }
    if (curMin < aStart) return `Đang nghỉ trưa · Ca chiều bắt đầu lúc ${settings.afternoonStart}`;
    if (curMin <= aEnd) {
      const rem = aEnd - curMin;
      return `Ca chiều · Còn ${Math.floor(rem / 60)}g ${rem % 60}p đến hết giờ (${settings.afternoonEnd})`;
    }
    return `Đã hết giờ làm hành chính (${settings.afternoonEnd})`;
  }, [now, settings]);

  const monthRows = useMemo(() => {
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const rows: Array<{
      date: Date;
      dateKey: string;
      almanac: ReturnType<typeof getDayAlmanac>;
      record?: AttendanceRecord;
      worked: ReturnType<typeof calculateWorkedHours>;
      isWorkDay: boolean;
      holidayName?: string;
    }> = [];

    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(viewYear, viewMonth - 1, d);
      const dateKey = formatDateKey(date);
      const record = attendanceMap[dateKey];
      const worked = calculateWorkedHours(record, settings, dateKey === todayKey, now);
      const isWorkDay = settings.workDays.includes(date.getDay());
      const holidayName = yearHolidays.get(dateKey);
      rows.push({ date, dateKey, almanac: getDayAlmanac(date), record, worked, isWorkDay, holidayName });
    }
    return rows;
  }, [viewYear, viewMonth, attendanceMap, settings, todayKey, now, yearHolidays]);

  const monthTotals = useMemo(() => {
    let stdHours = 0;
    let otHours = 0;
    let weightedOt = 0;
    let workedDays = 0;
    let targetDays = 0;

    for (const r of monthRows) {
      if (r.isWorkDay && !r.holidayName) targetDays++;
      stdHours += r.worked.standardHours;
      otHours += r.worked.overtimeHours;
      weightedOt += r.worked.weightedOvertime;
      if (r.record?.checkIn || r.worked.overtimeHours > 0) workedDays++;
    }

    return {
      stdHours: Number(stdHours.toFixed(2)),
      otHours: Number(otHours.toFixed(2)),
      weightedOt: Number(weightedOt.toFixed(2)),
      workedDays,
      targetDays,
    };
  }, [monthRows]);

  const handleQuickCheckIn = () => {
    const current = getNowHHMM(now);
    onUpdateAttendance(todayKey, {
      dateKey: todayKey,
      checkIn: todayRecord?.checkIn || current,
      checkOut: todayRecord?.checkOut || null,
      autoRecorded: false,
      bootTimestamp: todayRecord?.bootTimestamp || now.toISOString(),
      overtimeEntries: todayRecord?.overtimeEntries || [],
      note: todayRecord?.note || '',
      statusOverride: todayRecord?.statusOverride || 'working',
    });
    onNotifyToast(`Đã ghi nhận giờ vào hôm nay lúc ${todayRecord?.checkIn || current}`);
  };

  const handleQuickCheckOut = () => {
    const current = getNowHHMM(now);
    onUpdateAttendance(todayKey, {
      dateKey: todayKey,
      checkIn: todayRecord?.checkIn || settings.morningStart,
      checkOut: current,
      autoRecorded: todayRecord?.autoRecorded ?? false,
      bootTimestamp: todayRecord?.bootTimestamp,
      overtimeEntries: todayRecord?.overtimeEntries || [],
      note: todayRecord?.note || '',
      statusOverride: todayRecord?.statusOverride || 'working',
    });
    onNotifyToast(`Đã chốt giờ ra hôm nay lúc ${current}`);
  };

  const handleExportExcel = () => {
    const filename = exportMonthlyExcelReport({
      year: viewYear,
      month: viewMonth,
      attendanceMap,
      notesMap,
      tasks,
      settings,
    });
    onNotifyToast(`Đã xuất file Excel: ${filename}`);
  };

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const progressPct = Math.min(100, Math.round((todayWorked.standardHours / Math.max(1, stdDaily)) * 100));

  return (
    <div className="space-y-6">
      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Chấm công tự động hôm nay
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
              {todayRecord?.checkIn || '--:--'}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              đến {todayRecord?.checkOut || 'Đang mở máy'}
            </span>
          </div>
          <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
            {todayRecord?.autoRecorded
              ? 'Tự động ghi nhận khi khởi chạy máy'
              : todayRecord?.checkIn
                ? 'Đã ghi nhận thủ công'
                : 'Chưa ghi nhận giờ vào'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Tiến độ giờ làm hôm nay</span>
            <span className="font-mono-tabular">{progressPct}%</span>
          </div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
            {todayWorked.standardHours} <span className="text-sm font-normal text-slate-500">/ {stdDaily} giờ</span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate" title={shiftStatusText}>
            {shiftStatusText}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tổng công tháng {String(viewMonth).padStart(2, '0')}/{viewYear}
          </div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
            {monthTotals.workedDays}{' '}
            <span className="text-sm font-normal text-slate-500">/ {monthTotals.targetDays} ngày</span>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 font-mono-tabular">
            {monthTotals.stdHours} giờ hành chính
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tăng ca bổ sung tháng {String(viewMonth).padStart(2, '0')}
          </div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-bold text-rose-700 dark:text-rose-400">
            +{monthTotals.otHours} <span className="text-sm font-normal text-slate-500">giờ thực</span>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 font-mono-tabular">
            Quy đổi theo hệ số: {monthTotals.weightedOt} giờ
          </p>
        </div>
      </section>

      {/* Thanh công cụ thao tác chấm công & xuất Excel */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 mr-2">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Tháng trước"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-display text-sm font-bold px-2 tabular-nums whitespace-nowrap">
              Tháng {String(viewMonth).padStart(2, '0')} / {viewYear}
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Tháng sau"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleQuickCheckIn}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <LogIn className="w-3.5 h-3.5 text-emerald-600" />
            Chấm vào ngay
          </button>

          <button
            type="button"
            onClick={handleQuickCheckOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5 text-amber-600" />
            Chốt giờ ra
          </button>

          <button
            type="button"
            onClick={() => onOpenOvertimeModal(todayKey)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-800 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/40 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Chấm bổ sung tăng ca
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onTestShiftReminder}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <BellRing className="w-3.5 h-3.5" />
            Thử nhắc hết giờ
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Xuất báo cáo Excel (.xlsx)
          </button>
        </div>
      </section>

      {/* Bảng chấm công chi tiết theo tháng */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Clock className="w-4 h-4 text-rose-700 dark:text-rose-400" />
            Bảng chấm công chi tiết tháng {String(viewMonth).padStart(2, '0')}/{viewYear}
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Ca chuẩn: Sáng {settings.morningStart}–{settings.morningEnd} · Chiều {settings.afternoonStart}–{settings.afternoonEnd}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300">
                <th className="py-2.5 px-4 font-semibold">Ngày (DL / ÂL)</th>
                <th className="py-2.5 px-3 font-semibold">Thứ</th>
                <th className="py-2.5 px-3 font-semibold">Giờ vào</th>
                <th className="py-2.5 px-3 font-semibold">Giờ ra</th>
                <th className="py-2.5 px-3 font-semibold text-right">Hành chính</th>
                <th className="py-2.5 px-3 font-semibold text-right">Tăng ca</th>
                <th className="py-2.5 px-3 font-semibold">Trạng thái &amp; Ghi chú</th>
                <th className="py-2.5 px-4 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {monthRows.map((row) => {
                const isToday = row.dateKey === todayKey;
                const dayTasks = tasks.filter((t) => t.dateKey === row.dateKey);
                const noteText = row.record?.note || notesMap[row.dateKey]?.content;
                const otCount = row.record?.overtimeEntries?.length || 0;

                return (
                  <tr
                    key={row.dateKey}
                    className={`transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                      isToday
                        ? 'bg-rose-50/50 dark:bg-rose-950/20'
                        : !row.isWorkDay
                          ? 'bg-slate-50/50 dark:bg-slate-900/40 text-slate-500'
                          : ''
                    }`}
                  >
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                        {String(row.date.getDate()).padStart(2, '0')}/{String(viewMonth).padStart(2, '0')}
                      </span>
                      <span className="font-mono-tabular text-slate-400 ml-2">
                        ({row.almanac.lunar.day}/{row.almanac.lunar.month} ÂL)
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {getDayOfWeekLabel(row.date)}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular whitespace-nowrap">
                      {row.record?.checkIn ? (
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {row.record.checkIn}
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular whitespace-nowrap">
                      {row.record?.checkOut ? (
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {row.record.checkOut}
                        </span>
                      ) : row.record?.checkIn && isToday ? (
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                          Đang bật máy
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular text-right font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {row.worked.standardHours > 0 ? `${row.worked.standardHours}h` : '-'}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular text-right whitespace-nowrap">
                      {row.worked.overtimeHours > 0 ? (
                        <span className="font-semibold text-rose-700 dark:text-rose-400">
                          +{row.worked.overtimeHours}h ({otCount} ca)
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 max-w-xs">
                      <div className="flex items-center gap-1.5 truncate">
                        {row.holidayName ? (
                          <span className="text-rose-700 dark:text-rose-400 font-medium">
                            Nghỉ lễ: {row.holidayName}
                          </span>
                        ) : row.record?.statusOverride === 'leave' ? (
                          <span className="text-amber-700 dark:text-amber-400 font-medium">
                            Nghỉ phép
                          </span>
                        ) : row.worked.standardHours >= stdDaily - 0.15 ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            Đủ công
                          </span>
                        ) : row.record?.checkIn ? (
                          <span className="text-slate-700 dark:text-slate-300">Đang ghi nhận</span>
                        ) : (
                          <span className="text-slate-400">
                            {row.isWorkDay ? 'Chưa chấm' : 'Cuối tuần'}
                          </span>
                        )}
                        {(noteText || dayTasks.length > 0) && (
                          <span className="text-slate-400 truncate">
                            · {[noteText, dayTasks.length > 0 ? `${dayTasks.length} việc` : ''].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenOvertimeModal(row.dateKey)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:underline"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Chấm / Tăng ca
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
