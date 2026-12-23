import React from 'react';
import { Maximize2, Clock, Calendar, PlusCircle } from 'lucide-react';
import { AttendanceRecord, ScheduledTask, WorkSettings } from '../types/app';
import { calculateWorkedHours, getStandardDailyHours } from '../utils/attendanceUtils';
import { getDayAlmanac } from '../utils/lunarCalendar';

interface SystemTrayWidgetProps {
  now: Date;
  todayRecord?: AttendanceRecord;
  settings: WorkSettings;
  todayTasks: ScheduledTask[];
  onRestore: () => void;
  onOpenOvertime: () => void;
}

export const SystemTrayWidget: React.FC<SystemTrayWidgetProps> = ({
  now,
  todayRecord,
  settings,
  todayTasks,
  onRestore,
  onOpenOvertime,
}) => {
  const almanac = getDayAlmanac(now);
  const worked = calculateWorkedHours(todayRecord, settings, true, now);
  const stdDaily = getStandardDailyHours(settings);
  const pendingTasks = todayTasks.filter((t) => !t.completed);

  return (
    <div className="fixed bottom-5 right-5 z-50 w-80 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
      {/* Thanh tiêu đề khay hệ thống */}
      <div className="flex items-center justify-between bg-slate-900 dark:bg-slate-800 px-4 py-2.5 text-white">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-rose-400" />
          <span className="text-xs font-semibold">Khay hệ thống · Lịch Việt</span>
        </div>
        <button
          type="button"
          onClick={onRestore}
          className="inline-flex items-center gap-1 rounded-md bg-rose-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-600 transition-colors"
        >
          <Maximize2 className="w-3 h-3" />
          Mở lại
        </button>
      </div>

      {/* Nội dung tóm tắt nhanh */}
      <div className="p-4 space-y-3">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
              {now.toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {now.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
            </div>
          </div>
          <div className="text-right">
            <div className="font-mono-tabular text-sm font-bold text-rose-700 dark:text-rose-400">
              {almanac.lunar.day}/{almanac.lunar.month} ÂL
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {almanac.isHoangDao ? 'Ngày Hoàng Đạo' : 'Ngày Hắc Đạo'}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3 text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-emerald-600" />
              Chấm công tự động
            </span>
            <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
              Vào {todayRecord?.checkIn || '--:--'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400">Đã làm hôm nay</span>
            <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
              {worked.standardHours} / {stdDaily}h
              {worked.overtimeHours > 0 ? ` (+${worked.overtimeHours}h TC)` : ''}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
            Hết ca: Sáng {settings.morningEnd} · Chiều {settings.afternoonEnd}
          </div>
        </div>

        {pendingTasks.length > 0 && (
          <div className="text-xs text-slate-700 dark:text-slate-300">
            <span className="font-semibold">Việc sắp tới:</span>{' '}
            <span className="font-mono-tabular text-rose-700 dark:text-rose-400">
              {pendingTasks[0].time}
            </span>{' '}
            — {pendingTasks[0].title}
          </div>
        )}

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onOpenOvertime}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Chấm tăng ca
          </button>
          <button
            type="button"
            onClick={onRestore}
            className="flex-1 rounded-lg bg-slate-900 dark:bg-slate-100 py-1.5 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90"
          >
            Xem chi tiết
          </button>
        </div>
      </div>
    </div>
  );
};
