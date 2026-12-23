// Thuật toán Lịch Âm Dương Việt Nam (UTC+7) theo Hồ Ngọc Đức
// Bao gồm Can Chi, Tiết Khí, Hoàng Đạo / Hắc Đạo, Giờ Hoàng Đạo, Hướng Xuất Hành, 12 Trực

const PI = Math.PI;
const TIMEZONE = 7.0; // UTC+7 (Việt Nam)

export const THIEN_CAN = [
  'Giáp',
  'Ất',
  'Bính',
  'Đinh',
  'Mậu',
  'Kỷ',
  'Canh',
  'Tân',
  'Nhâm',
  'Quý',
] as const;

export const DIA_CHI = [
  'Tý',
  'Sửu',
  'Dần',
  'Mão',
  'Thìn',
  'Tỵ',
  'Ngọ',
  'Mùi',
  'Thân',
  'Dậu',
  'Tuất',
  'Hợi',
] as const;

export const CON_GIAP = [
  'Tý (Chuột)',
  'Sửu (Trâu)',
  'Dần (Hổ)',
  'Mão (Mèo)',
  'Thìn (Rồng)',
  'Tỵ (Rắn)',
  'Ngọ (Ngựa)',
  'Mùi (Dê)',
  'Thân (Khỉ)',
  'Dậu (Gà)',
  'Tuất (Chó)',
  'Hợi (Lợn)',
] as const;

export const GIO_CHI_RANGES = [
  { chi: 'Tý', range: '23:00–01:00' },
  { chi: 'Sửu', range: '01:00–03:00' },
  { chi: 'Dần', range: '03:00–05:00' },
  { chi: 'Mão', range: '05:00–07:00' },
  { chi: 'Thìn', range: '07:00–09:00' },
  { chi: 'Tỵ', range: '09:00–11:00' },
  { chi: 'Ngọ', range: '11:00–13:00' },
  { chi: 'Mùi', range: '13:00–15:00' },
  { chi: 'Thân', range: '15:00–17:00' },
  { chi: 'Dậu', range: '17:00–19:00' },
  { chi: 'Tuất', range: '19:00–21:00' },
  { chi: 'Hợi', range: '21:00–23:00' },
];

export const TIET_KHI_NAMES = [
  'Xuân phân',
  'Thanh minh',
  'Cốc vũ',
  'Lập hạ',
  'Tiểu mãn',
  'Mang chủng',
  'Hạ chí',
  'Tiểu thử',
  'Đại thử',
  'Lập thu',
  'Xử thử',
  'Bạch lộ',
  'Thu phân',
  'Hàn lộ',
  'Sương giáng',
  'Lập đông',
  'Tiểu tuyết',
  'Đại tuyết',
  'Đông chí',
  'Tiểu hàn',
  'Đại hàn',
  'Lập xuân',
  'Vũ thủy',
  'Kinh trập',
];

const THAN_SAT_12 = [
  { name: 'Thanh Long', auspicious: true },
  { name: 'Minh Đường', auspicious: true },
  { name: 'Thiên Hình', auspicious: false },
  { name: 'Chu Tước', auspicious: false },
  { name: 'Kim Quỹ', auspicious: true },
  { name: 'Bảo Quang', auspicious: true },
  { name: 'Bạch Hổ', auspicious: false },
  { name: 'Ngọc Đường', auspicious: true },
  { name: 'Thiên Lao', auspicious: false },
  { name: 'Nguyên Vũ', auspicious: false },
  { name: 'Tư Mệnh', auspicious: true },
  { name: 'Câu Trần', auspicious: false },
];

const TRUC_12 = [
  { name: 'Kiến', rating: 'Trung bình', advice: 'Tốt cho xuất hành, nhậm chức; tránh động thổ lớn.' },
  { name: 'Trừ', rating: 'Tốt', advice: 'Hợp giải trừ bệnh tật, dọn dẹp, cầu an.' },
  { name: 'Mãn', rating: 'Tốt', advice: 'Hợp cầu tài, khai trương, giao dịch, ký kết.' },
  { name: 'Bình', rating: 'Trung bình', advice: 'Công việc bình ổn, hợp sửa sang nhà cửa.' },
  { name: 'Định', rating: 'Tốt', advice: 'Tốt cho hội họp, ký hợp đồng, đính hôn.' },
  { name: 'Chấp', rating: 'Trung bình', advice: 'Hợp xây dựng, tu sửa, tuyển dụng.' },
  { name: 'Phá', rating: 'Xấu', advice: 'Nên thận trọng việc lớn, chỉ hợp phá dỡ cũ.' },
  { name: 'Nguy', rating: 'Xấu', advice: 'Hạn chế đi xa, leo cao, đầu tư mạo hiểm.' },
  { name: 'Thành', rating: 'Rất tốt', advice: 'Đại cát: hợp khai trương, cưới hỏi, xuất hành, nhập trạch.' },
  { name: 'Thu', rating: 'Tốt', advice: 'Hợp thu hoạch, thu hồi công nợ, lưu trữ.' },
  { name: 'Khai', rating: 'Rất tốt', advice: 'Đại cát: mở hàng, khởi sự, cầu công danh.' },
  { name: 'Bế', rating: 'Xấu', advice: 'Nên nghỉ ngơi, lập kế hoạch; tránh mở mới.' },
];

function INT(d: number): number {
  return Math.floor(d);
}

export function jdFromDate(dd: number, mm: number, yy: number): number {
  const a = INT((14 - mm) / 12);
  const y = yy + 4800 - a;
  const m = mm + 12 * a - 3;
  let jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - INT(y / 100) + INT(y / 400) - 32045;
  if (jd < 2299161) {
    jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - 32083;
  }
  return jd;
}

export function jdToDate(jd: number): [number, number, number] {
  let a: number, b: number, c: number;
  if (jd > 2299160) {
    a = jd + 32044;
    b = INT((4 * a + 3) / 146097);
    c = a - INT((b * 146097) / 4);
  } else {
    b = 0;
    c = jd + 32082;
  }
  const d = INT((4 * c + 3) / 1461);
  const e = c - INT((1461 * d) / 4);
  const m = INT((5 * e + 2) / 153);
  const day = e - INT((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * INT(m / 10);
  const year = b * 100 + d - 4800 + INT(m / 10);
  return [day, month, year];
}

function NewMoon(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = PI / 180;
  let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  C1 -= 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
  C1 -= 0.0004 * Math.sin(dr * 3 * Mpr);
  C1 += 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
  C1 -= 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
  C1 -= 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
  C1 += 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
  const deltat =
    T < -11
      ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3
      : -0.000278 + 0.000265 * T + 0.000262 * T2;
  return Jd1 + C1 - deltat;
}

function SunLongitude(jdn: number): number {
  const T = (jdn - 2451545.0) / 36525;
  const T2 = T * T;
  const dr = PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL += (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = L0 + DL;
  L *= dr;
  L = L - PI * 2 * INT(L / (PI * 2));
  return L;
}

function getSunLongitudeIndex(dayNumber: number, timeZone = TIMEZONE): number {
  return INT((SunLongitude(dayNumber - 0.5 - timeZone / 24) / PI) * 6);
}

function getSolarTermIndex(dayNumber: number, timeZone = TIMEZONE): number {
  return INT((SunLongitude(dayNumber - 0.5 - timeZone / 24) / PI) * 12);
}

function getNewMoonDay(k: number, timeZone = TIMEZONE): number {
  return INT(NewMoon(k) + 0.5 + timeZone / 24);
}

function getLunarMonth11(yy: number, timeZone = TIMEZONE): number {
  const off = jdFromDate(31, 12, yy) - 2415021;
  const k = INT(off / 29.530588853);
  let nm = getNewMoonDay(k, timeZone);
  const sunLong = getSunLongitudeIndex(nm, timeZone);
  if (sunLong >= 9) {
    nm = getNewMoonDay(k - 1, timeZone);
  }
  return nm;
}

function getLeapMonthOffset(a11: number, timeZone = TIMEZONE): number {
  const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last = 0;
  let i = 1;
  let arc = getSunLongitudeIndex(getNewMoonDay(k + i, timeZone), timeZone);
  do {
    last = arc;
    i++;
    arc = getSunLongitudeIndex(getNewMoonDay(k + i, timeZone), timeZone);
  } while (arc !== last && i < 14);
  return i - 1;
}

export interface LunarDate {
  day: number;
  month: number;
  year: number;
  isLeap: boolean;
  jd: number;
}

export function convertSolar2Lunar(dd: number, mm: number, yy: number, timeZone = TIMEZONE): LunarDate {
  const dayNumber = jdFromDate(dd, mm, yy);
  const k = INT((dayNumber - 2415021.076998695) / 29.530588853);
  let monthStart = getNewMoonDay(k + 1, timeZone);
  if (monthStart > dayNumber) {
    monthStart = getNewMoonDay(k, timeZone);
  }
  let a11 = getLunarMonth11(yy, timeZone);
  let b11 = a11;
  let lunarYear: number;
  if (a11 >= monthStart) {
    lunarYear = yy;
    a11 = getLunarMonth11(yy - 1, timeZone);
  } else {
    lunarYear = yy + 1;
    b11 = getLunarMonth11(yy + 1, timeZone);
  }
  const lunarDay = dayNumber - monthStart + 1;
  const diff = INT((monthStart - a11) / 29);
  let lunarLeap = false;
  let lunarMonth = diff + 11;
  if (b11 - a11 > 365) {
    const leapMonthDiff = getLeapMonthOffset(a11, timeZone);
    if (diff >= leapMonthDiff) {
      lunarMonth = diff + 10;
      if (diff === leapMonthDiff) {
        lunarLeap = true;
      }
    }
  }
  if (lunarMonth > 12) {
    lunarMonth -= 12;
  }
  if (lunarMonth >= 11 && diff < 4) {
    lunarYear -= 1;
  }
  return {
    day: lunarDay,
    month: lunarMonth,
    year: lunarYear,
    isLeap: lunarLeap,
    jd: dayNumber,
  };
}

export function convertLunar2Solar(
  lunarDay: number,
  lunarMonth: number,
  lunarYear: number,
  lunarLeap = false,
  timeZone = TIMEZONE
): [number, number, number] {
  let a11: number, b11: number;
  if (lunarMonth < 11) {
    a11 = getLunarMonth11(lunarYear - 1, timeZone);
    b11 = getLunarMonth11(lunarYear, timeZone);
  } else {
    a11 = getLunarMonth11(lunarYear, timeZone);
    b11 = getLunarMonth11(lunarYear + 1, timeZone);
  }
  let off = lunarMonth - 11;
  if (off < 0) {
    off += 12;
  }
  if (b11 - a11 > 365) {
    const leapOff = getLeapMonthOffset(a11, timeZone);
    let leapMonth = leapOff - 2;
    if (leapMonth < 0) {
      leapMonth += 12;
    }
    if (lunarLeap && lunarMonth !== leapMonth) {
      return [0, 0, 0];
    } else if (lunarLeap || off >= leapOff) {
      off += 1;
    }
  }
  const k = INT(0.5 + (a11 - 2415021.076998695) / 29.530588853);
  const monthStart = getNewMoonDay(k + off, timeZone);
  return jdToDate(monthStart + lunarDay - 1);
}

export interface DayAlmanacInfo {
  solarDate: Date;
  dateKey: string;
  lunar: LunarDate;
  canChiYear: string;
  canChiMonth: string;
  canChiDay: string;
  dayCanIdx: number;
  dayChiIdx: number;
  isHoangDao: boolean;
  hoangDaoName: string;
  truc: { name: string; rating: string; advice: string };
  tietKhi: string;
  gioHoangDao: Array<{ chi: string; range: string }>;
  huongXuatHanh: {
    hyThan: string;
    taiThan: string;
    hacThan: string;
  };
  tuoiXung: string[];
  nguHanh: string;
}

const NGU_HANH_CAN_CHI: Record<string, string> = {
  'Giáp Tý': 'Hải Trung Kim', 'Ất Sửu': 'Hải Trung Kim',
  'Bính Dần': 'Lư Trung Hỏa', 'Đinh Mão': 'Lư Trung Hỏa',
  'Mậu Thìn': 'Đại Lâm Mộc', 'Kỷ Tỵ': 'Đại Lâm Mộc',
  'Canh Ngọ': 'Lộ Bàng Thổ', 'Tân Mùi': 'Lộ Bàng Thổ',
  'Nhâm Thân': 'Kiếm Phong Kim', 'Quý Dậu': 'Kiếm Phong Kim',
  'Giáp Tuất': 'Sơn Đầu Hỏa', 'Ất Hợi': 'Sơn Đầu Hỏa',
  'Bính Tý': 'Giản Hạ Thủy', 'Đinh Sửu': 'Giản Hạ Thủy',
  'Mậu Dần': 'Thành Đầu Thổ', 'Kỷ Mão': 'Thành Đầu Thổ',
  'Canh Thìn': 'Bạch Lạp Kim', 'Tân Tỵ': 'Bạch Lạp Kim',
  'Nhâm Ngọ': 'Dương Liễu Mộc', 'Quý Mùi': 'Dương Liễu Mộc',
  'Giáp Thân': 'Tuyền Trung Thủy', 'Ất Dậu': 'Tuyền Trung Thủy',
  'Bính Tuất': 'Ốc Thượng Thổ', 'Đinh Hợi': 'Ốc Thượng Thổ',
  'Mậu Tý': 'Tích Lịch Hỏa', 'Kỷ Sửu': 'Tích Lịch Hỏa',
  'Canh Dần': 'Tùng Bách Mộc', 'Tân Mão': 'Tùng Bách Mộc',
  'Nhâm Thìn': 'Trường Lưu Thủy', 'Quý Tỵ': 'Trường Lưu Thủy',
  'Giáp Ngọ': 'Sa Trung Kim', 'Ất Mùi': 'Sa Trung Kim',
  'Bính Thân': 'Sơn Hạ Hỏa', 'Đinh Dậu': 'Sơn Hạ Hỏa',
  'Mậu Tuất': 'Bình Địa Mộc', 'Kỷ Hợi': 'Bình Địa Mộc',
  'Canh Tý': 'Bích Thượng Thổ', 'Tân Sửu': 'Bích Thượng Thổ',
  'Nhâm Dần': 'Kim Bạch Kim', 'Quý Mão': 'Kim Bạch Kim',
  'Giáp Thìn': 'Phú Đăng Hỏa', 'Ất Tỵ': 'Phú Đăng Hỏa',
  'Bính Ngọ': 'Thiên Hà Thủy', 'Đinh Mùi': 'Thiên Hà Thủy',
  'Mậu Thân': 'Đại Dịch Thổ', 'Kỷ Dậu': 'Đại Dịch Thổ',
  'Canh Tuất': 'Thoa Xuyến Kim', 'Tân Hợi': 'Thoa Xuyến Kim',
  'Nhâm Tý': 'Tang Đố Mộc', 'Quý Sửu': 'Tang Đố Mộc',
  'Giáp Dần': 'Đại Khê Thủy', 'Ất Mão': 'Đại Khê Thủy',
  'Bính Thìn': 'Sa Trung Thổ', 'Đinh Tỵ': 'Sa Trung Thổ',
  'Mậu Ngọ': 'Thiên Thượng Hỏa', 'Kỷ Mùi': 'Thiên Thượng Hỏa',
  'Canh Thân': 'Thạch Lựu Mộc', 'Tân Dậu': 'Thạch Lựu Mộc',
  'Nhâm Tuất': 'Đại Hải Thủy', 'Quý Hợi': 'Đại Hải Thủy',
};

const HY_THAN_BY_CAN = [
  'Đông Bắc', // Giáp
  'Tây Bắc',  // Ất
  'Tây Nam',  // Bính
  'Chính Nam',// Đinh
  'Đông Nam', // Mậu
  'Đông Bắc', // Kỷ
  'Tây Bắc',  // Canh
  'Tây Nam',  // Tân
  'Chính Nam',// Nhâm
  'Đông Nam', // Quý
];

const TAI_THAN_BY_CAN = [
  'Đông Nam', // Giáp
  'Đông Nam', // Ất
  'Chính Đông',// Bính
  'Chính Đông',// Đinh
  'Chính Bắc',// Mậu
  'Chính Nam',// Kỷ
  'Tây Nam',  // Canh
  'Tây Nam',  // Tân
  'Chính Tây',// Nhâm
  'Tây Bắc',  // Quý
];

function getHacThanDirection(canChiDay: string): string {
  // Chu kỳ 60 Hoa Giáp cho hướng Hạc Thần
  const idx =
    THIEN_CAN.indexOf(canChiDay.split(' ')[0] as (typeof THIEN_CAN)[number]) >= 0
      ? (() => {
          const [can, chi] = canChiDay.split(' ');
          for (let i = 0; i < 60; i++) {
            if (THIEN_CAN[i % 10] === can && DIA_CHI[i % 12] === chi) return i;
          }
          return 0;
        })()
      : 0;
  if (idx >= 43 && idx <= 58) return 'Tại Thiên (Không có Hạc Thần cản trở)';
  if (idx <= 3 || idx >= 59) return 'Đông Bắc';
  if (idx <= 9) return 'Chính Đông';
  if (idx <= 14) return 'Đông Nam';
  if (idx <= 20) return 'Chính Nam';
  if (idx <= 26) return 'Tây Nam';
  if (idx <= 31) return 'Chính Tây';
  if (idx <= 37) return 'Tây Bắc';
  return 'Chính Bắc';
}

export function getGioHoangDaoByDayChi(dayChiIdx: number): Array<{ chi: string; range: string }> {
  const map: Record<number, number[]> = {
    0: [0, 1, 3, 6, 8, 9],   // Tý
    6: [0, 1, 3, 6, 8, 9],   // Ngọ
    1: [2, 3, 5, 8, 10, 11], // Sửu
    7: [2, 3, 5, 8, 10, 11], // Mùi
    2: [0, 1, 4, 5, 7, 10],  // Dần
    8: [0, 1, 4, 5, 7, 10],  // Thân
    3: [0, 2, 3, 6, 7, 9],   // Mão
    9: [0, 2, 3, 6, 7, 9],   // Dậu
    4: [2, 4, 5, 8, 9, 11],  // Thìn
    10: [2, 4, 5, 8, 9, 11], // Tuất
    5: [1, 4, 6, 7, 10, 11], // Tỵ
    11: [1, 4, 6, 7, 10, 11],// Hợi
  };
  return (map[dayChiIdx] || []).map((idx) => GIO_CHI_RANGES[idx]);
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getDayAlmanac(date: Date): DayAlmanacInfo {
  const dd = date.getDate();
  const mm = date.getMonth() + 1;
  const yy = date.getFullYear();
  const lunar = convertSolar2Lunar(dd, mm, yy);
  const jd = lunar.jd;

  const canChiYear = `${THIEN_CAN[(lunar.year + 6) % 10]} ${DIA_CHI[(lunar.year + 8) % 12]}`;
  const canChiMonth = `${THIEN_CAN[(lunar.year * 12 + lunar.month + 3) % 10]} ${DIA_CHI[(lunar.month + 1) % 12]}`;
  const dayCanIdx = (jd + 9) % 10;
  const dayChiIdx = (jd + 1) % 12;
  const canChiDay = `${THIEN_CAN[dayCanIdx]} ${DIA_CHI[dayChiIdx]}`;

  // Hoàng Đạo theo tháng âm lịch
  const monthStartChiMap: Record<number, number> = {
    1: 0, 7: 0,
    2: 2, 8: 2,
    3: 4, 9: 4,
    4: 6, 10: 6,
    5: 8, 11: 8,
    6: 10, 12: 10,
  };
  const startChi = monthStartChiMap[lunar.month] ?? 0;
  const thanSatIdx = (dayChiIdx - startChi + 12) % 12;
  const thanSat = THAN_SAT_12[thanSatIdx];

  // 12 Trực: khởi Kiến tại tháng Dần(1)->Dần(2), Mão(2)->Mão(3)...
  const thangChiIdx = (lunar.month + 1) % 12;
  const trucIdx = (dayChiIdx - thangChiIdx + 12) % 12;
  const truc = TRUC_12[trucIdx];

  // Tiết khí
  const tietIdx = getSolarTermIndex(jd + 1);
  const tietKhi = TIET_KHI_NAMES[tietIdx] || TIET_KHI_NAMES[0];

  // Tuổi xung (Lục xung + Can đối)
  const xungChiIdx = (dayChiIdx + 6) % 12;
  const xungCan1 = (dayCanIdx + 4) % 10;
  const xungCan2 = (dayCanIdx + 6) % 10;
  const tuoiXung = [
    `${THIEN_CAN[xungCan1]} ${DIA_CHI[xungChiIdx]}`,
    `${THIEN_CAN[xungCan2]} ${DIA_CHI[xungChiIdx]}`,
  ];

  return {
    solarDate: new Date(yy, mm - 1, dd),
    dateKey: formatDateKey(date),
    lunar,
    canChiYear,
    canChiMonth,
    canChiDay,
    dayCanIdx,
    dayChiIdx,
    isHoangDao: thanSat.auspicious,
    hoangDaoName: `${thanSat.name} (${thanSat.auspicious ? 'Hoàng Đạo' : 'Hắc Đạo'})`,
    truc,
    tietKhi,
    gioHoangDao: getGioHoangDaoByDayChi(dayChiIdx),
    huongXuatHanh: {
      hyThan: HY_THAN_BY_CAN[dayCanIdx],
      taiThan: TAI_THAN_BY_CAN[dayCanIdx],
      hacThan: getHacThanDirection(canChiDay),
    },
    tuoiXung,
    nguHanh: NGU_HANH_CAN_CHI[canChiDay] || 'Bình Hòa',
  };
}
