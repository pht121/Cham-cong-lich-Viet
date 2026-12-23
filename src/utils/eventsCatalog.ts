import { CustomEvent } from '../types/app';
import { convertLunar2Solar, formatDateKey, getDayAlmanac } from './lunarCalendar';

export interface ResolvedEvent {
  id: string;
  title: string;
  dateKey: string;
  solarDay: number;
  solarMonth: number;
  solarYear: number;
  lunarLabel: string;
  calendarType: 'solar' | 'lunar';
  category: 'holiday' | 'family' | 'work' | 'memorial';
  isOfficialHoliday?: boolean;
  note?: string;
}

interface BuiltinHoliday {
  id: string;
  title: string;
  calendarType: 'solar' | 'lunar';
  day: number;
  month: number;
  category: 'holiday' | 'memorial';
  isOfficialHoliday?: boolean;
  note: string;
}

export const BUILTIN_VIETNAM_EVENTS: BuiltinHoliday[] = [
  // Dương lịch
  { id: 'sol-1-1', title: 'Tết Dương lịch', calendarType: 'solar', day: 1, month: 1, category: 'holiday', isOfficialHoliday: true, note: 'Ngày nghỉ lễ đầu năm mới Dương lịch' },
  { id: 'sol-3-2', title: 'Ngày thành lập Đảng CSVN', calendarType: 'solar', day: 3, month: 2, category: 'memorial', note: 'Kỷ niệm ngày thành lập Đảng 03/02/1930' },
  { id: 'sol-14-2', title: 'Lễ Tình nhân (Valentine)', calendarType: 'solar', day: 14, month: 2, category: 'memorial', note: 'Ngày lễ tình nhân' },
  { id: 'sol-27-2', title: 'Ngày Thầy thuốc Việt Nam', calendarType: 'solar', day: 27, month: 2, category: 'memorial', note: 'Tri ân đội ngũ y bác sĩ' },
  { id: 'sol-8-3', title: 'Quốc tế Phụ nữ 8/3', calendarType: 'solar', day: 8, month: 3, category: 'holiday', note: 'Ngày Quốc tế Phụ nữ' },
  { id: 'sol-26-3', title: 'Ngày thành lập Đoàn TNCS HCM', calendarType: 'solar', day: 26, month: 3, category: 'memorial', note: 'Ngày truyền thống thanh niên' },
  { id: 'sol-30-4', title: 'Giải phóng miền Nam, Thống nhất đất nước', calendarType: 'solar', day: 30, month: 4, category: 'holiday', isOfficialHoliday: true, note: 'Nghỉ lễ Quốc gia 30/4' },
  { id: 'sol-1-5', title: 'Quốc tế Lao động 1/5', calendarType: 'solar', day: 1, month: 5, category: 'holiday', isOfficialHoliday: true, note: 'Nghỉ lễ Quốc gia 1/5' },
  { id: 'sol-7-5', title: 'Chiến thắng Điện Biên Phủ', calendarType: 'solar', day: 7, month: 5, category: 'memorial', note: 'Kỷ niệm chiến thắng Điện Biên Phủ 1954' },
  { id: 'sol-19-5', title: 'Ngày sinh Chủ tịch Hồ Chí Minh', calendarType: 'solar', day: 19, month: 5, category: 'memorial', note: 'Kỷ niệm ngày sinh Bác Hồ (19/05/1890)' },
  { id: 'sol-1-6', title: 'Quốc tế Thiếu nhi 1/6', calendarType: 'solar', day: 1, month: 6, category: 'holiday', note: 'Ngày Tết thiếu nhi' },
  { id: 'sol-28-6', title: 'Ngày Gia đình Việt Nam', calendarType: 'solar', day: 28, month: 6, category: 'memorial', note: 'Tôn vinh mái ấm gia đình Việt' },
  { id: 'sol-27-7', title: 'Ngày Thương binh - Liệt sĩ', calendarType: 'solar', day: 27, month: 7, category: 'memorial', note: 'Uống nước nhớ nguồn, tri ân anh hùng liệt sĩ' },
  { id: 'sol-19-8', title: 'Cách mạng Tháng Tám thành công', calendarType: 'solar', day: 19, month: 8, category: 'memorial', note: 'Kỷ niệm Cách mạng Tháng Tám 1945' },
  { id: 'sol-2-9', title: 'Quốc khánh nước CHXHCN Việt Nam', calendarType: 'solar', day: 2, month: 9, category: 'holiday', isOfficialHoliday: true, note: 'Nghỉ lễ Quốc khánh 2/9' },
  { id: 'sol-10-10', title: 'Ngày Giải phóng Thủ đô', calendarType: 'solar', day: 10, month: 10, category: 'memorial', note: 'Kỷ niệm giải phóng Thủ đô Hà Nội 1954' },
  { id: 'sol-13-10', title: 'Ngày Doanh nhân Việt Nam', calendarType: 'solar', day: 13, month: 10, category: 'memorial', note: 'Chúc mừng doanh nhân Việt Nam' },
  { id: 'sol-20-10', title: 'Ngày Phụ nữ Việt Nam 20/10', calendarType: 'solar', day: 20, month: 10, category: 'holiday', note: 'Ngày Phụ nữ Việt Nam' },
  { id: 'sol-20-11', title: 'Ngày Nhà giáo Việt Nam 20/11', calendarType: 'solar', day: 20, month: 11, category: 'holiday', note: 'Tri ân thầy cô giáo' },
  { id: 'sol-22-12', title: 'Ngày thành lập QĐND Việt Nam', calendarType: 'solar', day: 22, month: 12, category: 'memorial', note: 'Ngày hội Quốc phòng toàn dân' },
  { id: 'sol-25-12', title: 'Lễ Giáng sinh (Noel)', calendarType: 'solar', day: 25, month: 12, category: 'holiday', note: 'Lễ Giáng sinh' },

  // Âm lịch
  { id: 'lun-1-1', title: 'Mùng 1 Tết Nguyên Đán', calendarType: 'lunar', day: 1, month: 1, category: 'holiday', isOfficialHoliday: true, note: 'Tết Cổ truyền dân tộc Việt Nam' },
  { id: 'lun-2-1', title: 'Mùng 2 Tết Nguyên Đán', calendarType: 'lunar', day: 2, month: 1, category: 'holiday', isOfficialHoliday: true, note: 'Nghỉ Tết Nguyên Đán' },
  { id: 'lun-3-1', title: 'Mùng 3 Tết Nguyên Đán', calendarType: 'lunar', day: 3, month: 1, category: 'holiday', isOfficialHoliday: true, note: 'Nghỉ Tết Nguyên Đán' },
  { id: 'lun-15-1', title: 'Tết Nguyên Tiêu (Rằm tháng Giêng)', calendarType: 'lunar', day: 15, month: 1, category: 'holiday', note: 'Lễ cầu an đầu năm' },
  { id: 'lun-3-3', title: 'Tết Hàn Thực (Bánh trôi bánh chay)', calendarType: 'lunar', day: 3, month: 3, category: 'memorial', note: 'Ngày lễ truyền thống 3/3 Âm lịch' },
  { id: 'lun-10-3', title: 'Giỗ Tổ Hùng Vương (10/3 Âm lịch)', calendarType: 'lunar', day: 10, month: 3, category: 'holiday', isOfficialHoliday: true, note: 'Nghỉ lễ Giỗ Tổ Hùng Vương' },
  { id: 'lun-15-4', title: 'Đại lễ Phật Đản', calendarType: 'lunar', day: 15, month: 4, category: 'holiday', note: 'Rằm tháng Tư Âm lịch' },
  { id: 'lun-5-5', title: 'Tết Đoan Ngọ (5/5 Âm lịch)', calendarType: 'lunar', day: 5, month: 5, category: 'holiday', note: 'Tết giết sâu bọ, giữa năm' },
  { id: 'lun-15-7', title: 'Lễ Vu Lan báo hiếu', calendarType: 'lunar', day: 15, month: 7, category: 'holiday', note: 'Rằm tháng Bảy — Mùa Vu Lan báo hiếu' },
  { id: 'lun-15-8', title: 'Tết Trung Thu', calendarType: 'lunar', day: 15, month: 8, category: 'holiday', note: 'Tết Thiếu nhi và Đoàn viên' },
  { id: 'lun-9-9', title: 'Tết Trùng Cửu', calendarType: 'lunar', day: 9, month: 9, category: 'memorial', note: 'Ngày 9/9 Âm lịch' },
  { id: 'lun-15-10', title: 'Tết Hạ Nguyên (Lễ Cơm Mới)', calendarType: 'lunar', day: 15, month: 10, category: 'memorial', note: 'Rằm tháng Mười Âm lịch' },
  { id: 'lun-23-12', title: 'Tiễn Ông Công Ông Táo về trời', calendarType: 'lunar', day: 23, month: 12, category: 'holiday', note: 'Chuẩn bị đón Tết Nguyên Đán' },
  { id: 'lun-30-12', title: 'Tất Niên / Giao Thừa', calendarType: 'lunar', day: 29, month: 12, category: 'holiday', note: 'Ngày cuối năm Âm lịch (29 hoặc 30 tháng Chạp)' },
];

export function resolveEventsForYear(year: number, customEvents: CustomEvent[]): ResolvedEvent[] {
  const results: ResolvedEvent[] = [];

  for (const ev of BUILTIN_VIETNAM_EVENTS) {
    if (ev.calendarType === 'solar') {
      const date = new Date(year, ev.month - 1, ev.day);
      const almanac = getDayAlmanac(date);
      results.push({
        id: `${ev.id}-${year}`,
        title: ev.title,
        dateKey: formatDateKey(date),
        solarDay: ev.day,
        solarMonth: ev.month,
        solarYear: year,
        lunarLabel: `${almanac.lunar.day}/${almanac.lunar.month} ÂL`,
        calendarType: 'solar',
        category: ev.category,
        isOfficialHoliday: ev.isOfficialHoliday,
        note: ev.note,
      });
    } else {
      // Nếu là Tất Niên tháng Chạp: tìm ngày cuối cùng của tháng 12 Âm lịch
      let targetDay = ev.day;
      let targetLunarYear = year;
      if (ev.id === 'lun-30-12') {
        const [d30, m30, y30] = convertLunar2Solar(30, 12, year - 1);
        const [d29, m29, y29] = convertLunar2Solar(29, 12, year - 1);
        // Nếu tháng Chạp năm âm lịch trước có ngày 30 thì lấy 30, không thì 29 — kiểm tra cả năm hiện tại
        const checkYear30 = convertLunar2Solar(30, 12, year);
        const checkYear29 = convertLunar2Solar(29, 12, year);
        const finalY = checkYear30[2] === year || checkYear30[2] === year + 1 ? checkYear30 : checkYear29;
        // Cả 2 đều hợp lệ, ưu tiên Giao thừa của năm âm lịch tương ứng
        if (finalY[0] > 0) {
          const check29 = convertLunar2Solar(29, 12, year);
          const dNext = new Date(checkYear30[2], checkYear30[1] - 1, checkYear30[0]);
          const lunarOf30 = getDayAlmanac(dNext).lunar;
          const useSolar = lunarOf30.month === 12 && lunarOf30.day === 30 ? checkYear30 : check29;
          const date = new Date(useSolar[2], useSolar[1] - 1, useSolar[0]);
          if (date.getFullYear() === year) {
            results.push({
              id: `${ev.id}-${year}`,
              title: ev.title,
              dateKey: formatDateKey(date),
              solarDay: useSolar[0],
              solarMonth: useSolar[1],
              solarYear: useSolar[2],
              lunarLabel: `${lunarOf30.month === 12 && lunarOf30.day === 30 ? 30 : 29}/12 ÂL`,
              calendarType: 'lunar',
              category: ev.category,
              note: ev.note,
            });
          }
        }
        void d30; void m30; void y30; void d29; void m29; void y29;
        continue;
      }

      // Kiểm tra năm âm lịch `year` và `year - 1` (vì tháng 11, 12 ÂL thường rơi vào tháng 1 dương lịch năm sau hoặc tháng 12 năm nay)
      for (const lYear of [year - 1, year]) {
        const [sd, sm, sy] = convertLunar2Solar(targetDay, ev.month, lYear, false);
        if (sd > 0 && sy === year) {
          const date = new Date(sy, sm - 1, sd);
          results.push({
            id: `${ev.id}-${sy}`,
            title: ev.title,
            dateKey: formatDateKey(date),
            solarDay: sd,
            solarMonth: sm,
            solarYear: sy,
            lunarLabel: `${targetDay}/${ev.month} ÂL`,
            calendarType: 'lunar',
            category: ev.category,
            isOfficialHoliday: ev.isOfficialHoliday,
            note: ev.note,
          });
        }
      }
      void targetLunarYear;
    }
  }

  // Custom events
  for (const cev of customEvents) {
    if (!cev.repeatYearly && cev.year && cev.year !== year) continue;
    if (cev.calendarType === 'solar') {
      const date = new Date(year, cev.month - 1, cev.day);
      const almanac = getDayAlmanac(date);
      results.push({
        id: `${cev.id}-${year}`,
        title: cev.title,
        dateKey: formatDateKey(date),
        solarDay: cev.day,
        solarMonth: cev.month,
        solarYear: year,
        lunarLabel: `${almanac.lunar.day}/${almanac.lunar.month} ÂL`,
        calendarType: 'solar',
        category: cev.category,
        note: cev.note,
      });
    } else {
      for (const lYear of [year - 1, year]) {
        const [sd, sm, sy] = convertLunar2Solar(cev.day, cev.month, lYear, false);
        if (sd > 0 && sy === year) {
          const date = new Date(sy, sm - 1, sd);
          results.push({
            id: `${cev.id}-${sy}`,
            title: cev.title,
            dateKey: formatDateKey(date),
            solarDay: sd,
            solarMonth: sm,
            solarYear: sy,
            lunarLabel: `${cev.day}/${cev.month} ÂL`,
            calendarType: 'lunar',
            category: cev.category,
            note: cev.note,
          });
        }
      }
    }
  }

  return results.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
}
