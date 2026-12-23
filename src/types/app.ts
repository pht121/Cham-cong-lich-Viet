export type ActiveTab = 'calendar' | 'attendance' | 'events' | 'settings';

export type TaskCategory = 'work' | 'personal' | 'important';

export interface DailyNote {
  dateKey: string; // YYYY-MM-DD
  content: string;
  category: TaskCategory;
  updatedAt: string;
}

export interface ScheduledTask {
  id: string;
  dateKey: string; // YYYY-MM-DD
  time: string; // HH:mm
  title: string;
  description?: string;
  category: TaskCategory;
  remindBeforeMinutes: number; // 0, 5, 15, 30
  completed: boolean;
  remindedAt?: string;
  createdAt: string;
}

export interface CustomEvent {
  id: string;
  title: string;
  calendarType: 'solar' | 'lunar';
  day: number;
  month: number;
  year?: number; // nếu bỏ trống -> lặp lại hàng năm
  repeatYearly: boolean;
  category: 'holiday' | 'family' | 'work' | 'memorial';
  note?: string;
}

export interface OvertimeEntry {
  id: string;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  hours: number;
  multiplier: 1.5 | 2.0 | 3.0;
  reason: string;
}

export interface AttendanceRecord {
  dateKey: string; // YYYY-MM-DD
  checkIn: string | null; // HH:mm
  checkOut: string | null; // HH:mm
  autoRecorded: boolean;
  bootTimestamp?: string;
  lastActiveTime?: string; // HH:mm cập nhật định kỳ để dự phòng khi tắt máy đột ngột
  overtimeEntries: OvertimeEntry[];
  note: string;
  statusOverride?: 'working' | 'leave' | 'holiday' | 'remote';
}

export interface WorkSettings {
  employeeName: string;
  department: string;
  morningStart: string; // default "07:30"
  morningEnd: string; // default "11:30"
  afternoonStart: string; // default "13:00"
  afternoonEnd: string; // default "17:00"
  workDays: number[]; // 0=CN, 1=T2 ... 6=T7. Default [1,2,3,4,5]
  autoCheckInOnLaunch: boolean;
  autoCheckOutOnShutdown: boolean;
  remindEndOfShift: boolean;
  remindBeforeShiftMinutes: number; // 0, 5, 10, 15
  enableSoundAlerts: boolean;
  enableDesktopNotifications: boolean;
  startWithWindowsPreference: boolean;
  darkMode: boolean;
}
