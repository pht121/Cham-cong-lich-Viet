import { AttendanceRecord, WorkSettings } from '../types/app';

export const DEFAULT_WORK_SETTINGS: WorkSettings = {
  employeeName: 'Nhân viên văn phòng',
  department: 'Phòng Hành chính - Tổng hợp',
  morningStart: '07:30',
  morningEnd: '11:30',
  afternoonStart: '13:00',
  afternoonEnd: '17:00',
  workDays: [1, 2, 3, 4, 5],
  autoCheckInOnLaunch: true,
  autoCheckOutOnShutdown: true,
  remindEndOfShift: true,
  remindBeforeShiftMinutes: 0,
  enableSoundAlerts: true,
  enableDesktopNotifications: true,
  startWithWindowsPreference: true,
  darkMode: false,
};

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function minutesToTime(mins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(mins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getNowHHMM(date = new Date()): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function getStandardDailyHours(settings: WorkSettings): number {
  const m = Math.max(0, timeToMinutes(settings.morningEnd) - timeToMinutes(settings.morningStart));
  const a = Math.max(0, timeToMinutes(settings.afternoonEnd) - timeToMinutes(settings.afternoonStart));
  return Number(((m + a) / 60).toFixed(2));
}

function overlapMinutes(aStart: number, aEnd: number, bStart: number, bEnd: number): number {
  return Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart));
}

export function calculateWorkedHours(
  record: AttendanceRecord | undefined,
  settings: WorkSettings,
  isToday = false,
  now = new Date()
): { standardHours: number; overtimeHours: number; weightedOvertime: number; totalHours: number } {
  if (!record || !record.checkIn) {
    const ot = (record?.overtimeEntries || []).reduce((acc, e) => acc + e.hours, 0);
    const wot = (record?.overtimeEntries || []).reduce((acc, e) => acc + e.hours * e.multiplier, 0);
    return {
      standardHours: 0,
      overtimeHours: Number(ot.toFixed(2)),
      weightedOvertime: Number(wot.toFixed(2)),
      totalHours: Number(ot.toFixed(2)),
    };
  }

  const inMin = timeToMinutes(record.checkIn);
  const outMin = record.checkOut
    ? timeToMinutes(record.checkOut)
    : isToday
      ? Math.min(timeToMinutes(getNowHHMM(now)), timeToMinutes(settings.afternoonEnd))
      : timeToMinutes(settings.afternoonEnd);

  const effectiveOut = Math.max(inMin, outMin);
  const mOverlap = overlapMinutes(
    inMin,
    effectiveOut,
    timeToMinutes(settings.morningStart),
    timeToMinutes(settings.morningEnd)
  );
  const aOverlap = overlapMinutes(
    inMin,
    effectiveOut,
    timeToMinutes(settings.afternoonStart),
    timeToMinutes(settings.afternoonEnd)
  );

  const standardHours = Number(((mOverlap + aOverlap) / 60).toFixed(2));
  const overtimeHours = Number(
    (record.overtimeEntries || []).reduce((acc, e) => acc + e.hours, 0).toFixed(2)
  );
  const weightedOvertime = Number(
    (record.overtimeEntries || []).reduce((acc, e) => acc + e.hours * e.multiplier, 0).toFixed(2)
  );

  return {
    standardHours,
    overtimeHours,
    weightedOvertime,
    totalHours: Number((standardHours + overtimeHours).toFixed(2)),
  };
}

export function computeDurationHours(startHHMM: string, endHHMM: string): number {
  const s = timeToMinutes(startHHMM);
  const e = timeToMinutes(endHHMM);
  if (e <= s) return 0;
  return Number(((e - s) / 60).toFixed(2));
}

export function getDayOfWeekLabel(date: Date): string {
  const names = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  return names[date.getDay()];
}
