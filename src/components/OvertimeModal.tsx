import React, { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { AttendanceRecord, OvertimeEntry } from '../types/app';
import { computeDurationHours } from '../utils/attendanceUtils';

interface OvertimeModalProps {
  isOpen: boolean;
  dateKey: string;
  record?: AttendanceRecord;
  onClose: () => void;
  onSaveAttendance: (dateKey: string, updated: AttendanceRecord) => void;
}

export const OvertimeModal: React.FC<OvertimeModalProps> = ({
  isOpen,
  dateKey,
  record,
  onClose,
  onSaveAttendance,
}) => {
  const [selectedDate, setSelectedDate] = useState(dateKey);
  const [checkIn, setCheckIn] = useState(record?.checkIn || '07:30');
  const [checkOut, setCheckOut] = useState(record?.checkOut || '17:00');
  const [statusOverride, setStatusOverride] = useState<AttendanceRecord['statusOverride']>(
    record?.statusOverride || 'working'
  );
  const [note, setNote] = useState(record?.note || '');
  const [entries, setEntries] = useState<OvertimeEntry[]>(record?.overtimeEntries || []);

  // Form thêm lượt tăng ca mới
  const [otStart, setOtStart] = useState('17:30');
  const [otEnd, setOtEnd] = useState('19:30');
  const [otMultiplier, setOtMultiplier] = useState<1.5 | 2.0 | 3.0>(1.5);
  const [otReason, setOtReason] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedDate(dateKey);
      setCheckIn(record?.checkIn || '');
      setCheckOut(record?.checkOut || '');
      setStatusOverride(record?.statusOverride || 'working');
      setNote(record?.note || '');
      setEntries(record?.overtimeEntries || []);
    }
  }, [isOpen, dateKey, record]);

  if (!isOpen) return null;

  const computedHours = computeDurationHours(otStart, otEnd);

  const handleAddOvertimeEntry = () => {
    if (computedHours <= 0) return;
    const newEntry: OvertimeEntry = {
      id: `ot-${Date.now()}`,
      startTime: otStart,
      endTime: otEnd,
      hours: computedHours,
      multiplier: otMultiplier,
      reason: otReason.trim() || 'Làm thêm giờ ngoài ca hành chính',
    };
    setEntries((prev) => [...prev, newEntry]);
    setOtReason('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveAttendance(selectedDate, {
      dateKey: selectedDate,
      checkIn: checkIn || null,
      checkOut: checkOut || null,
      autoRecorded: record?.autoRecorded ?? false,
      bootTimestamp: record?.bootTimestamp,
      overtimeEntries: entries,
      note: note.trim(),
      statusOverride,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className="w-full max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Chấm công &amp; Bổ sung tăng ca
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cập nhật giờ vào/ra hoặc khai báo giờ làm thêm ngoài ca hành chính
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Ngày chấm công
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                required
                className="font-mono-tabular w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-rose-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Trạng thái ngày
              </label>
              <select
                value={statusOverride}
                onChange={(e) =>
                  setStatusOverride(e.target.value as AttendanceRecord['statusOverride'])
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-rose-600 focus:outline-none"
              >
                <option value="working">Làm việc tại văn phòng</option>
                <option value="remote">Làm việc từ xa (WFH)</option>
                <option value="leave">Nghỉ phép</option>
                <option value="holiday">Nghỉ lễ</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Giờ vào (Check-in)
              </label>
              <input
                type="time"
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                className="font-mono-tabular w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-rose-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Giờ ra (Check-out)
              </label>
              <input
                type="time"
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="font-mono-tabular w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-rose-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Khu vực chấm bổ sung tăng ca */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Chấm bổ sung giờ tăng ca
              </span>
              <span className="font-mono-tabular text-xs font-semibold text-rose-700 dark:text-rose-400">
                +{computedHours} giờ
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Từ giờ</label>
                <input
                  type="time"
                  value={otStart}
                  onChange={(e) => setOtStart(e.target.value)}
                  className="font-mono-tabular w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Đến giờ</label>
                <input
                  type="time"
                  value={otEnd}
                  onChange={(e) => setOtEnd(e.target.value)}
                  className="font-mono-tabular w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Hệ số</label>
                <select
                  value={otMultiplier}
                  onChange={(e) => setOtMultiplier(Number(e.target.value) as 1.5 | 2.0 | 3.0)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs text-slate-900 dark:text-white"
                >
                  <option value={1.5}>1.5x (Ngày thường)</option>
                  <option value={2.0}>2.0x (Cuối tuần)</option>
                  <option value={3.0}>3.0x (Ngày lễ/Tết)</option>
                </select>
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={otReason}
                onChange={(e) => setOtReason(e.target.value)}
                placeholder="Nội dung công việc tăng ca (vd: Hoàn thiện báo cáo tháng)..."
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={handleAddOvertimeEntry}
                disabled={computedHours <= 0}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm ca
              </button>
            </div>

            {entries.length > 0 && (
              <ul className="divide-y divide-slate-200 dark:divide-slate-700 pt-1">
                {entries.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                    <div>
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                        {item.startTime}–{item.endTime} ({item.hours}h · x{item.multiplier})
                      </span>
                      <p className="text-slate-600 dark:text-slate-400">{item.reason}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEntries((prev) => prev.filter((x) => x.id !== item.id))}
                      className="text-slate-400 hover:text-rose-600 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Ghi chú chấm công
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú thêm (vd: Đi công tác, quên chấm vân tay)..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-rose-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="rounded-lg bg-rose-700 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-800 transition-colors"
            >
              Lưu chấm công
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
