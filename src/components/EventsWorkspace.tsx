import React, { useMemo, useState } from 'react';
import { CalendarDays, Plus, Search, Trash2, ArrowUpRight } from 'lucide-react';
import { CustomEvent } from '../types/app';
import { resolveEventsForYear } from '../utils/eventsCatalog';
import { formatDateKey } from '../utils/lunarCalendar';

interface EventsWorkspaceProps {
  now: Date;
  customEvents: CustomEvent[];
  onAddCustomEvent: (ev: Omit<CustomEvent, 'id'>) => void;
  onDeleteCustomEvent: (id: string) => void;
  onJumpToDate: (dateKey: string) => void;
}

export const EventsWorkspace: React.FC<EventsWorkspaceProps> = ({
  now,
  customEvents,
  onAddCustomEvent,
  onDeleteCustomEvent,
  onJumpToDate,
}) => {
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [filterType, setFilterType] = useState<'all' | 'solar' | 'lunar' | 'holiday' | 'custom'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Form thêm sự kiện cá nhân (Âm hoặc Dương)
  const [title, setTitle] = useState('');
  const [calendarType, setCalendarType] = useState<'lunar' | 'solar'>('lunar');
  const [day, setDay] = useState(15);
  const [month, setMonth] = useState(8);
  const [category, setCategory] = useState<CustomEvent['category']>('family');
  const [repeatYearly, setRepeatYearly] = useState(true);
  const [note, setNote] = useState('');

  const resolvedEvents = useMemo(
    () => resolveEventsForYear(selectedYear, customEvents),
    [selectedYear, customEvents]
  );

  const customIds = useMemo(() => new Set(customEvents.map((c) => c.id)), [customEvents]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return resolvedEvents.filter((ev) => {
      const isCustom = customEvents.some((c) => ev.id.startsWith(`${c.id}-`));
      if (filterType === 'solar' && ev.calendarType !== 'solar') return false;
      if (filterType === 'lunar' && ev.calendarType !== 'lunar') return false;
      if (filterType === 'holiday' && !ev.isOfficialHoliday) return false;
      if (filterType === 'custom' && !isCustom) return false;
      if (q && !ev.title.toLowerCase().includes(q) && !(ev.note || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [resolvedEvents, filterType, searchQuery, customEvents]);

  const todayKey = formatDateKey(now);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddCustomEvent({
      title: title.trim(),
      calendarType,
      day: Math.max(1, Math.min(31, day)),
      month: Math.max(1, Math.min(12, month)),
      year: repeatYearly ? undefined : selectedYear,
      repeatYearly,
      category,
      note: note.trim(),
    });
    setTitle('');
    setNote('');
  };

  const getCountdownLabel = (dateKey: string) => {
    const target = new Date(`${dateKey}T00:00:00`);
    const today = new Date(`${todayKey}T00:00:00`);
    const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Hôm nay';
    if (diffDays > 0) return `Còn ${diffDays} ngày`;
    return `Đã qua ${Math.abs(diffDays)} ngày`;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Danh sách sự kiện trong năm */}
      <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-rose-700 dark:text-rose-400" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Sự kiện quan trọng năm {selectedYear} (Âm &amp; Dương lịch)
              </h2>
            </div>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="font-mono-tabular rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm font-semibold text-slate-900 dark:text-white"
            >
              {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1, now.getFullYear() + 2].map(
                (y) => (
                  <option key={y} value={y}>
                    Năm {y}
                  </option>
                )
              )}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(
                [
                  ['all', 'Tất cả'],
                  ['lunar', 'Âm lịch'],
                  ['solar', 'Dương lịch'],
                  ['holiday', 'Nghỉ lễ QG'],
                  ['custom', 'Cá nhân'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilterType(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filterType === key
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên sự kiện..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-white focus:border-rose-600 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {filteredEvents.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Không tìm thấy sự kiện phù hợp với bộ lọc hiện tại.
            </p>
          ) : (
            filteredEvents.map((ev) => {
              const matchedCustom = customEvents.find((c) => ev.id.startsWith(`${c.id}-`));
              const isPast = ev.dateKey < todayKey;
              return (
                <div
                  key={ev.id}
                  className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                    isPast ? 'opacity-70' : ''
                  }`}
                >
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    <div className="w-24 shrink-0">
                      <div className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                        {String(ev.solarDay).padStart(2, '0')}/{String(ev.solarMonth).padStart(2, '0')}/{ev.solarYear}
                      </div>
                      <div className="font-mono-tabular text-xs text-rose-700 dark:text-rose-400">
                        {ev.lunarLabel}
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{ev.calendarType === 'lunar' ? 'Theo Âm lịch' : 'Theo Dương lịch'}</span>
                        {ev.isOfficialHoliday && (
                          <>
                            <span>·</span>
                            <span className="text-rose-700 dark:text-rose-400 font-semibold">
                              Nghỉ lễ chính thức
                            </span>
                          </>
                        )}
                        <span>·</span>
                        <span>{getCountdownLabel(ev.dateKey)}</span>
                      </div>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                        {ev.title}
                      </h4>
                      {ev.note && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{ev.note}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {matchedCustom && customIds.has(matchedCustom.id) && (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomEvent(matchedCustom.id)}
                        aria-label="Xóa sự kiện"
                        className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onJumpToDate(ev.dateKey)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Xem lịch
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Form thêm sự kiện cá nhân (Âm hoặc Dương) */}
      <aside className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
          Thêm sự kiện riêng (Âm / Dương)
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Lưu ngày giỗ, sinh nhật theo Âm lịch hoặc kỷ niệm quan trọng để hệ thống tự quy đổi sang Dương lịch mỗi năm.
        </p>

        <form onSubmit={handleAddSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Tên sự kiện
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="Ví dụ: Giỗ Ông Nội, Sinh nhật mẹ..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-rose-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Loại lịch
              </label>
              <select
                value={calendarType}
                onChange={(e) => setCalendarType(e.target.value as 'lunar' | 'solar')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                <option value="lunar">Âm lịch</option>
                <option value="solar">Dương lịch</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Phân loại
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CustomEvent['category'])}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              >
                <option value="family">Gia đình</option>
                <option value="memorial">Ngày giỗ / Kỷ niệm</option>
                <option value="work">Công việc</option>
                <option value="holiday">Ngày lễ</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Ngày ({calendarType === 'lunar' ? 'ÂL' : 'DL'})
              </label>
              <input
                type="number"
                min={1}
                max={calendarType === 'lunar' ? 30 : 31}
                value={day}
                onChange={(e) => setDay(Number(e.target.value))}
                className="font-mono-tabular w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Tháng ({calendarType === 'lunar' ? 'ÂL' : 'DL'})
              </label>
              <input
                type="number"
                min={1}
                max={12}
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="font-mono-tabular w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={repeatYearly}
              onChange={(e) => setRepeatYearly(e.target.checked)}
              className="rounded border-slate-300 text-rose-700 focus:ring-rose-600"
            />
            Lặp lại tự động hàng năm
          </label>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Ghi chú (tùy chọn)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú chuẩn bị..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-rose-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-800 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Lưu sự kiện vào lịch năm
          </button>
        </form>
      </aside>
    </div>
  );
};
