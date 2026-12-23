import * as XLSX from 'xlsx';
import { AttendanceRecord, DailyNote, ScheduledTask, WorkSettings } from '../types/app';
import { calculateWorkedHours, getDayOfWeekLabel, getStandardDailyHours } from './attendanceUtils';
import { resolveEventsForYear } from './eventsCatalog';
import { formatDateKey, getDayAlmanac } from './lunarCalendar';

export function exportMonthlyExcelReport(params: {
  year: number;
  month: number; // 1..12
  attendanceMap: Record<string, AttendanceRecord>;
  notesMap: Record<string, DailyNote>;
  tasks: ScheduledTask[];
  settings: WorkSettings;
}) {
  const { year, month, attendanceMap, notesMap, tasks, settings } = params;
  const daysInMonth = new Date(year, month, 0).getDate();
  const standardPerDay = getStandardDailyHours(settings);
  const yearEvents = resolveEventsForYear(year, []);
  const holidaySet = new Map<string, string>();
  for (const ev of yearEvents) {
    if (ev.isOfficialHoliday) {
      holidaySet.set(ev.dateKey, ev.title);
    }
  }

  const todayKey = formatDateKey(new Date());

  // Sheet 1: Bảng Chấm Công Chi Tiết
  const attendanceRows: Array<Record<string, string | number>> = [];
  let totalStdHours = 0;
  let totalOtHours = 0;
  let totalWeightedOt = 0;
  let totalWorkedDays = 0;
  let targetWorkDays = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month - 1, day);
    const dateKey = formatDateKey(date);
    const dow = date.getDay();
    const isScheduledWorkDay = settings.workDays.includes(dow);
    const officialHoliday = holidaySet.get(dateKey);
    if (isScheduledWorkDay && !officialHoliday) targetWorkDays++;

    const almanac = getDayAlmanac(date);
    const rec = attendanceMap[dateKey];
    const calc = calculateWorkedHours(rec, settings, dateKey === todayKey);

    totalStdHours += calc.standardHours;
    totalOtHours += calc.overtimeHours;
    totalWeightedOt += calc.weightedOvertime;
    if (rec?.checkIn || calc.overtimeHours > 0) totalWorkedDays++;

    const dayTasks = tasks.filter((t) => t.dateKey === dateKey);
    const doneTasks = dayTasks.filter((t) => t.completed).length;
    const noteText = notesMap[dateKey]?.content || '';

    let statusLabel = 'Ngày nghỉ';
    if (rec?.statusOverride === 'leave') statusLabel = 'Nghỉ phép';
    else if (rec?.statusOverride === 'remote') statusLabel = 'Làm từ xa';
    else if (officialHoliday) statusLabel = `Nghỉ lễ (${officialHoliday})`;
    else if (rec?.checkIn) {
      if (calc.standardHours >= standardPerDay - 0.15) {
        statusLabel = calc.overtimeHours > 0 ? 'Đủ công + Tăng ca' : 'Đủ công';
      } else {
        statusLabel = 'Chưa đủ giờ chuẩn';
      }
    } else if (isScheduledWorkDay && dateKey <= todayKey) {
      statusLabel = 'Chưa chấm công';
    } else if (isScheduledWorkDay) {
      statusLabel = 'Ngày làm việc';
    }

    const otDetails = (rec?.overtimeEntries || [])
      .map((e) => `${e.startTime}-${e.endTime} (${e.hours}h x${e.multiplier}: ${e.reason})`)
      .join('; ');

    attendanceRows.push({
      'Ngày Dương lịch': `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`,
      'Ngày Âm lịch': `${almanac.lunar.day}/${almanac.lunar.month}${almanac.lunar.isLeap ? ' (Nhuận)' : ''}`,
      'Thứ': getDayOfWeekLabel(date),
      'Giờ vào': rec?.checkIn || '-',
      'Giờ ra': rec?.checkOut || (rec?.checkIn && dateKey === todayKey ? 'Đang làm' : '-'),
      'Giờ hành chính': calc.standardHours,
      'Giờ tăng ca': calc.overtimeHours,
      'Giờ tăng ca quy đổi': calc.weightedOvertime,
      'Tổng giờ': calc.totalHours,
      'Trạng thái': statusLabel,
      'Chi tiết tăng ca': otDetails || '-',
      'Công việc trong ngày': dayTasks.length > 0 ? `${doneTasks}/${dayTasks.length} hoàn thành` : '-',
      'Ghi chú': [rec?.note, noteText].filter(Boolean).join(' | ') || '-',
    });
  }

  attendanceRows.push({
    'Ngày Dương lịch': 'TỔNG CỘNG THÁNG',
    'Ngày Âm lịch': '',
    'Thứ': '',
    'Giờ vào': '',
    'Giờ ra': `${totalWorkedDays} ngày có mặt`,
    'Giờ hành chính': Number(totalStdHours.toFixed(2)),
    'Giờ tăng ca': Number(totalOtHours.toFixed(2)),
    'Giờ tăng ca quy đổi': Number(totalWeightedOt.toFixed(2)),
    'Tổng giờ': Number((totalStdHours + totalOtHours).toFixed(2)),
    'Trạng thái': `Chuẩn: ${targetWorkDays} ngày`,
    'Chi tiết tăng ca': '',
    'Công việc trong ngày': '',
    'Ghi chú': '',
  });

  // Sheet 2: Công việc & Ghi chú trong tháng
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
  const monthTasks = tasks
    .filter((t) => t.dateKey.startsWith(monthPrefix))
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.time.localeCompare(b.time));

  const taskRows = monthTasks.map((t) => ({
    'Ngày': t.dateKey.split('-').reverse().join('/'),
    'Giờ hẹn': t.time,
    'Nội dung công việc': t.title,
    'Chi tiết': t.description || '-',
    'Phân loại': t.category === 'important' ? 'Quan trọng' : t.category === 'work' ? 'Công việc' : 'Cá nhân',
    'Trạng thái': t.completed ? 'Đã hoàn thành' : 'Chưa xong',
  }));

  if (taskRows.length === 0) {
    taskRows.push({
      'Ngày': '-',
      'Giờ hẹn': '-',
      'Nội dung công việc': 'Không có công việc hẹn giờ trong tháng này',
      'Chi tiết': '-',
      'Phân loại': '-',
      'Trạng thái': '-',
    });
  }

  // Sheet 3: Tổng Hợp Báo Cáo
  const completedCount = monthTasks.filter((t) => t.completed).length;
  const summaryRows = [
    { 'Chỉ tiêu báo cáo': 'Họ và tên', 'Giá trị': settings.employeeName },
    { 'Chỉ tiêu báo cáo': 'Phòng ban / Bộ phận', 'Giá trị': settings.department },
    { 'Chỉ tiêu báo cáo': 'Kỳ báo cáo', 'Giá trị': `Tháng ${String(month).padStart(2, '0')}/${year}` },
    {
      'Chỉ tiêu báo cáo': 'Khung giờ làm việc cấu hình',
      'Giá trị': `Sáng ${settings.morningStart}-${settings.morningEnd} | Chiều ${settings.afternoonStart}-${settings.afternoonEnd}`,
    },
    { 'Chỉ tiêu báo cáo': 'Số ngày công chuẩn trong tháng', 'Giá trị': `${targetWorkDays} ngày (${Number((targetWorkDays * standardPerDay).toFixed(1))} giờ)` },
    { 'Chỉ tiêu báo cáo': 'Số ngày đã chấm công / làm việc', 'Giá trị': `${totalWorkedDays} ngày` },
    { 'Chỉ tiêu báo cáo': 'Tổng giờ làm hành chính', 'Giá trị': `${Number(totalStdHours.toFixed(2))} giờ` },
    { 'Chỉ tiêu báo cáo': 'Tổng giờ tăng ca thực tế', 'Giá trị': `${Number(totalOtHours.toFixed(2))} giờ` },
    { 'Chỉ tiêu báo cáo': 'Tổng giờ tăng ca quy đổi theo hệ số', 'Giá trị': `${Number(totalWeightedOt.toFixed(2))} giờ` },
    { 'Chỉ tiêu báo cáo': 'Tổng công việc hẹn giờ đã hoàn thành', 'Giá trị': `${completedCount}/${monthTasks.length} việc` },
    { 'Chỉ tiêu báo cáo': 'Ngày xuất báo cáo', 'Giá trị': new Date().toLocaleString('vi-VN') },
  ];

  const wb = XLSX.utils.book_new();

  const ws1 = XLSX.utils.json_to_sheet(attendanceRows);
  ws1['!cols'] = [
    { wch: 16 },
    { wch: 15 },
    { wch: 12 },
    { wch: 10 },
    { wch: 12 },
    { wch: 14 },
    { wch: 12 },
    { wch: 18 },
    { wch: 11 },
    { wch: 24 },
    { wch: 32 },
    { wch: 20 },
    { wch: 32 },
  ];
  XLSX.utils.book_append_sheet(wb, ws1, 'Bang Cham Cong');

  const ws2 = XLSX.utils.json_to_sheet(taskRows);
  ws2['!cols'] = [{ wch: 14 }, { wch: 10 }, { wch: 36 }, { wch: 30 }, { wch: 14 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, ws2, 'Cong Viec Hang Ngay');

  const ws3 = XLSX.utils.json_to_sheet(summaryRows);
  ws3['!cols'] = [{ wch: 38 }, { wch: 48 }];
  XLSX.utils.book_append_sheet(wb, ws3, 'Tong Hop Thang');

  const filename = `Bao_Cao_Cham_Cong_Thang_${String(month).padStart(2, '0')}_${year}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}
