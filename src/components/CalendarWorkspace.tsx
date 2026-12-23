import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  Calendar as CalendarIcon,
  StickyNote,
  Sparkles,
} from 'lucide-react';
import { CustomEvent, DailyNote, ScheduledTask, TaskCategory } from '../types/app';
import { resolveEventsForYear } from '../utils/eventsCatalog';
import { formatDateKey, getDayAlmanac, parseDateKey } from '../utils/lunarCalendar';
import { getDayOfWeekLabel } from '../utils/attendanceUtils';

interface CalendarWorkspaceProps {
  selectedDateKey: string;
  onSelectDateKey: (key: string) => void;
  notesMap: Record<string, DailyNote>;
  onSaveNote: (dateKey: string, content: string, category: TaskCategory) => void;
  tasks: ScheduledTask[];
  onAddTask: (task: Omit<ScheduledTask, 'id' | 'createdAt' | 'completed'>) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  customEvents: CustomEvent[];
  attendanceTimes: Record<string, { checkIn: string | null; checkOut: string | null }>;
  onOpenEventsTab: () => void;
}

const WEEKDAYS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN'];

export const CalendarWorkspace: React.FC<CalendarWorkspaceProps> = ({
  selectedDateKey,
  onSelectDateKey,
  notesMap,
  onSaveNote,
  tasks,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  customEvents,
  attendanceTimes,
  onOpenEventsTab,
}) => {
  const selectedDate = useMemo(() => parseDateKey(selectedDateKey), [selectedDateKey]);
  const [viewYear, setViewYear] = useState(selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(selectedDate.getMonth()); // 0..11

  // Form state cho công việc hẹn giờ
  const [taskTime, setTaskTime] = useState('09:00');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCategory, setTaskCategory] = useState<TaskCategory>('work');
  const [taskRemindBefore, setTaskRemindBefore] = useState(5);

  const todayKey = formatDateKey(new Date());

  const yearEvents = useMemo(
    () => resolveEventsForYear(viewYear, customEvents),
    [viewYear, customEvents]
  );

  const eventsByDate = useMemo(() => {
    const map = new Map<string, typeof yearEvents>();
    for (const ev of yearEvents) {
      const list = map.get(ev.dateKey) || [];
      list.push(ev);
      map.set(ev.dateKey, list);
    }
    return map;
  }, [yearEvents]);

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Chuyển Chủ Nhật (0) thành 6, Thứ 2 (1) thành 0
    const startOffset = (firstOfMonth.getDay() + 6) % 7;

    const cells: Array<{
      date: Date;
      dateKey: string;
      inCurrentMonth: boolean;
      almanac: ReturnType<typeof getDayAlmanac>;
    }> = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth, -i);
      cells.push({
        date: d,
        dateKey: formatDateKey(d),
        inCurrentMonth: false,
        almanac: getDayAlmanac(d),
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day);
      cells.push({
        date: d,
        dateKey: formatDateKey(d),
        inCurrentMonth: true,
        almanac: getDayAlmanac(d),
      });
    }

    const totalNeeded = cells.length <= 35 ? 35 : 42;
    let nextDay = 1;
    while (cells.length < totalNeeded) {
      const d = new Date(viewYear, viewMonth + 1, nextDay++);
      cells.push({
        date: d,
        dateKey: formatDateKey(d),
        inCurrentMonth: false,
        almanac: getDayAlmanac(d),
      });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const selectedAlmanac = useMemo(() => getDayAlmanac(selectedDate), [selectedDate]);
  const selectedDayEvents = useMemo(() => {
    const evs = resolveEventsForYear(selectedDate.getFullYear(), customEvents);
    return evs.filter((e) => e.dateKey === selectedDateKey);
  }, [selectedDate, selectedDateKey, customEvents]);

  const selectedDayTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.dateKey === selectedDateKey)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [tasks, selectedDateKey]
  );

  const selectedNote = notesMap[selectedDateKey] || {
    dateKey: selectedDateKey,
    content: '',
    category: 'work' as TaskCategory,
    updatedAt: '',
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    onSelectDateKey(formatDateKey(now));
  };

  const handleAddTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onAddTask({
      dateKey: selectedDateKey,
      time: taskTime,
      title: taskTitle.trim(),
      category: taskCategory,
      remindBeforeMinutes: taskRemindBefore,
    });
    setTaskTitle('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Cột trái: Lịch Tháng Âm Dương */}
      <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Tháng trước"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white px-2 tabular-nums whitespace-nowrap">
              Tháng {String(viewMonth + 1).padStart(2, '0')} / {viewYear}
            </h2>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Tháng sau"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
              HĐ: Hoàng đạo · Đỏ: Mùng 1 / Rằm / Lễ
            </span>
            <button
              type="button"
              onClick={handleGoToday}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              Hôm nay
            </button>
          </div>
        </div>

        {/* Tên các thứ trong tuần */}
        <div className="grid grid-cols-7 gap-1 pt-4 pb-2 text-center">
          {WEEKDAYS.map((day, idx) => (
            <div
              key={day}
              className={`text-xs font-semibold py-1 ${
                idx === 6
                  ? 'text-rose-700 dark:text-rose-400'
                  : idx === 5
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {day}
            </div>
          ))}
        </div>

        {/* Lưới ngày */}
        <div className="grid grid-cols-7 gap-1.5">
          {calendarCells.map(({ date, dateKey, inCurrentMonth, almanac }) => {
            const isSelected = dateKey === selectedDateKey;
            const isToday = dateKey === todayKey;
            const dayEvents = eventsByDate.get(dateKey) || [];
            const dayTaskCount = tasks.filter((t) => t.dateKey === dateKey).length;
            const hasNote = Boolean(notesMap[dateKey]?.content?.trim());
            const att = attendanceTimes[dateKey];
            const isSpecialLunar = almanac.lunar.day === 1 || almanac.lunar.day === 15;
            const isSunday = date.getDay() === 0;
            const hasOfficialHoliday = dayEvents.some((e) => e.isOfficialHoliday);

            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => {
                  onSelectDateKey(dateKey);
                  if (!inCurrentMonth) {
                    setViewYear(date.getFullYear());
                    setViewMonth(date.getMonth());
                  }
                }}
                className={`group relative flex flex-col justify-between rounded-lg border p-2 min-h-[82px] text-left transition-colors focus-visible:outline-2 focus-visible:outline-rose-600 ${
                  isSelected
                    ? 'border-rose-600 bg-rose-50/70 dark:bg-rose-950/30 dark:border-rose-500'
                    : isToday
                      ? 'border-slate-900 dark:border-slate-300 bg-slate-50 dark:bg-slate-800/70'
                      : 'border-slate-100 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
                } ${!inCurrentMonth ? 'opacity-45' : ''}`}
              >
                <div className="flex items-start justify-between w-full gap-1">
                  <span
                    className={`font-mono-tabular text-sm font-bold leading-none ${
                      hasOfficialHoliday || isSunday
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {date.getDate()}
                  </span>
                  <span
                    className={`text-[10px] font-medium leading-none ${
                      almanac.isHoangDao
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                    title={almanac.hoangDaoName}
                  >
                    {almanac.isHoangDao ? 'HĐ' : 'HĐ-'}
                  </span>
                </div>

                {/* Chấm công / công việc / sự kiện tóm tắt */}
                <div className="my-1 space-y-0.5 overflow-hidden w-full">
                  {dayEvents.length > 0 && (
                    <div className="truncate text-[10px] font-medium text-rose-700 dark:text-rose-400">
                      {dayEvents[0].title}
                    </div>
                  )}
                  {(dayTaskCount > 0 || hasNote) && (
                    <div className="truncate text-[10px] text-slate-600 dark:text-slate-300">
                      {dayTaskCount > 0 ? `${dayTaskCount} việc` : ''}
                      {dayTaskCount > 0 && hasNote ? ' · ' : ''}
                      {hasNote ? 'Ghi chú' : ''}
                    </div>
                  )}
                </div>

                <div className="flex items-end justify-between w-full pt-0.5">
                  <span className="font-mono-tabular text-[10px] text-slate-400 dark:text-slate-500">
                    {att?.checkIn ? att.checkIn : ''}
                  </span>
                  <span
                    className={`font-mono-tabular text-[11px] font-medium ${
                      isSpecialLunar
                        ? 'text-rose-700 dark:text-rose-400 font-semibold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {almanac.lunar.day === 1 || date.getDate() === 1
                      ? `${almanac.lunar.day}/${almanac.lunar.month}`
                      : almanac.lunar.day}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Cột phải: Chi tiết ngày, Hoàng Đạo, Hướng Xuất Hành, Hẹn giờ & Ghi chú */}
      <aside className="lg:col-span-5 space-y-5">
        {/* Khối Lịch Âm Dương & Phong thủy ngày */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {getDayOfWeekLabel(selectedDate)} · Dương lịch
              </div>
              <h3 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {String(selectedDate.getDate()).padStart(2, '0')} Tháng{' '}
                {String(selectedDate.getMonth() + 1).padStart(2, '0')}, {selectedDate.getFullYear()}
              </h3>
            </div>
            <div className="text-right">
              <div className="text-xs font-medium text-rose-700 dark:text-rose-400">Âm lịch</div>
              <div className="font-display text-xl font-bold text-rose-700 dark:text-rose-400 tabular-nums">
                {String(selectedAlmanac.lunar.day).padStart(2, '0')}/
                {String(selectedAlmanac.lunar.month).padStart(2, '0')}
                {selectedAlmanac.lunar.isLeap ? ' (N)' : ''}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Năm {selectedAlmanac.canChiYear}
              </div>
            </div>
          </div>

          {/* Thông tin Can Chi & Hoàng Đạo */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 py-4 text-xs border-b border-slate-200 dark:border-slate-800">
            <div>
              <span className="text-slate-500 dark:text-slate-400">Ngày / Tháng Can Chi</span>
              <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {selectedAlmanac.canChiDay} · Tháng {selectedAlmanac.canChiMonth}
              </p>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Trạng thái ngày</span>
              <p
                className={`font-semibold mt-0.5 flex items-center gap-1.5 ${
                  selectedAlmanac.isHoangDao
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                {selectedAlmanac.hoangDaoName}
              </p>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Tiết khí & Ngũ hành</span>
              <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {selectedAlmanac.tietKhi} · {selectedAlmanac.nguHanh}
              </p>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Trực & Tuổi xung</span>
              <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                Trực {selectedAlmanac.truc.name} ({selectedAlmanac.truc.rating}) · Xung{' '}
                {selectedAlmanac.tuoiXung.join(', ')}
              </p>
            </div>
          </div>

          {/* Hướng Xuất Hành */}
          <div className="py-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2.5">
              <Compass className="w-4 h-4 text-rose-700 dark:text-rose-400" />
              Hướng xuất hành tốt trong ngày
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-2.5">
                <div className="text-slate-500 dark:text-slate-400">Hỷ Thần (May mắn)</div>
                <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {selectedAlmanac.huongXuatHanh.hyThan}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-2.5">
                <div className="text-slate-500 dark:text-slate-400">Tài Thần (Tài lộc)</div>
                <div className="font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                  {selectedAlmanac.huongXuatHanh.taiThan}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-2.5">
                <div className="text-slate-500 dark:text-slate-400">Hạc Thần (Nên tránh)</div>
                <div className="font-semibold text-slate-700 dark:text-slate-300 mt-0.5">
                  {selectedAlmanac.huongXuatHanh.hacThan}
                </div>
              </div>
            </div>
          </div>

          {/* Giờ Hoàng Đạo */}
          <div className="pt-4">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Giờ Hoàng Đạo
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                {selectedAlmanac.truc.advice}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {selectedAlmanac.gioHoangDao.map((g) => (
                <div
                  key={g.chi}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs"
                >
                  <span className="font-semibold text-slate-900 dark:text-white">Giờ {g.chi}</span>
                  <div className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                    {g.range}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sự kiện trong ngày */}
        {selectedDayEvents.length > 0 && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/20 p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-800 dark:text-rose-300">
                <CalendarIcon className="w-4 h-4" />
                Sự kiện quan trọng trong ngày
              </div>
              <button
                type="button"
                onClick={onOpenEventsTab}
                className="text-xs font-medium text-rose-700 dark:text-rose-400 hover:underline"
              >
                Xem cả năm
              </button>
            </div>
            <ul className="space-y-1.5">
              {selectedDayEvents.map((ev) => (
                <li key={ev.id} className="text-sm">
                  <span className="font-semibold text-slate-900 dark:text-white">{ev.title}</span>
                  <span className="text-xs text-slate-600 dark:text-slate-400 ml-2">
                    ({ev.calendarType === 'lunar' ? 'Âm lịch' : 'Dương lịch'})
                  </span>
                  {ev.note && (
                    <p className="text-xs text-slate-600 dark:text-slate-400">{ev.note}</p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Hẹn giờ công việc trong ngày */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-3">
            <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-rose-700 dark:text-rose-400" />
              Hẹn giờ công việc ({selectedDayTasks.length})
            </h4>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {selectedDateKey.split('-').reverse().join('/')}
            </span>
          </div>

          <form onSubmit={handleAddTaskSubmit} className="space-y-2.5 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex gap-2">
              <input
                type="time"
                value={taskTime}
                onChange={(e) => setTaskTime(e.target.value)}
                required
                className="font-mono-tabular w-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-900 dark:text-white focus:border-rose-600 focus:outline-none"
              />
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Nhập công việc cần hẹn giờ..."
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-rose-600 focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <select
                  value={taskCategory}
                  onChange={(e) => setTaskCategory(e.target.value as TaskCategory)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  <option value="work">Công việc</option>
                  <option value="important">Quan trọng</option>
                  <option value="personal">Cá nhân</option>
                </select>
                <select
                  value={taskRemindBefore}
                  onChange={(e) => setTaskRemindBefore(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  <option value={0}>Nhắc đúng giờ</option>
                  <option value={5}>Nhắc trước 5 phút</option>
                  <option value={15}>Nhắc trước 15 phút</option>
                  <option value={30}>Nhắc trước 30 phút</option>
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm lịch hẹn
              </button>
            </div>
          </form>

          {selectedDayTasks.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              Chưa có công việc hẹn giờ trong ngày này. Thêm ở phía trên để nhận thông báo đúng giờ.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 pt-2">
              {selectedDayTasks.map((task) => (
                <li key={task.id} className="flex items-center justify-between gap-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                  >
                    {task.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono-tabular font-semibold text-rose-700 dark:text-rose-400">
                          {task.time}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {task.category === 'important'
                            ? 'Quan trọng'
                            : task.category === 'work'
                              ? 'Công việc'
                              : 'Cá nhân'}
                        </span>
                        {task.remindBeforeMinutes > 0 && (
                          <>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-500 dark:text-slate-400">
                              Báo trước {task.remindBeforeMinutes}p
                            </span>
                          </>
                        )}
                      </div>
                      <p
                        className={`text-sm mt-0.5 ${
                          task.completed
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100 font-medium'
                        }`}
                      >
                        {task.title}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label="Xóa công việc"
                    className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Ghi chú theo ngày */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-2.5">
            <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <StickyNote className="w-4 h-4 text-amber-600" />
              Ghi chú theo ngày
            </h4>
            <span className="text-[11px] text-slate-400">Tự động lưu</span>
          </div>
          <textarea
            rows={4}
            value={selectedNote.content}
            onChange={(e) => onSaveNote(selectedDateKey, e.target.value, selectedNote.category)}
            placeholder="Ghi lại nội dung cần nhớ, đầu việc hoặc nhật ký công việc trong ngày..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-rose-600 focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
          />
        </div>
      </aside>
    </div>
  );
};
