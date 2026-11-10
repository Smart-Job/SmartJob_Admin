// Cách HIỆN ngày giờ trên mọi màn: luôn ngày/tháng/năm, bất kể ngôn ngữ của
// app hay locale của trình duyệt.
//
//   date      dd/MM/yyyy
//   datetime  dd/MM/yyyy HH:mm
//   seconds   dd/MM/yyyy HH:mm:ss
//   month     MM/yyyy
//
// Chỉ dùng để HIỆN. Giá trị gửi API giữ nguyên dạng của nó (Models/dateRange.ts,
// Models/dashboard.ts › queryOf); đừng đưa chuỗi đã định dạng ở đây đi đâu cả.
//
// Không dùng toLocaleDateString: 'en' cho ra MM/dd/yyyy, còn mỗi trình duyệt
// lại tự chọn một kiểu khác cho cùng một locale.

import {formatDate} from '@angular/common';

export type DateDisplay = 'date' | 'datetime' | 'seconds' | 'month';

export const DISPLAY_FORMATS: Record<DateDisplay, string> = {
  date: 'dd/MM/yyyy',
  datetime: 'dd/MM/yyyy HH:mm',
  seconds: 'dd/MM/yyyy HH:mm:ss',
  month: 'MM/yyyy'
};

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH = /^(\d{4})-(\d{2})$/;
const LOCAL_MINUTE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/**
 * Định dạng một giá trị ngày để hiện.
 *
 * Chuỗi lịch không có giờ ('yyyy-MM-dd', 'yyyy-MM', 'yyyy-MM-ddTHH:mm' của ô
 * chọn ngày) được cắt chuỗi thẳng, không đi qua Date — đi qua Date là dính múi
 * giờ và có thể lùi một ngày. Mốc thời gian đầy đủ (ISO có múi giờ, Date, số)
 * đổi sang giờ máy như pipe `date` của Angular.
 *
 * Giá trị rỗng hoặc hỏng trả '' để màn hình tự quyết hiện gì thay.
 */
export function displayDate(value: string | number | Date | null | undefined, kind: DateDisplay = 'date'): string {
  if (value === null || value === undefined || value === '') {
    return '';
  }
  if (typeof value === 'string') {
    const text = value.trim();
    let m = DAY.exec(text);
    if (m) {
      return kind === 'month' ? `${m[2]}/${m[1]}` : `${m[3]}/${m[2]}/${m[1]}`;
    }
    m = MONTH.exec(text);
    if (m) {
      return `${m[2]}/${m[1]}`;
    }
    m = LOCAL_MINUTE.exec(text);
    if (m) {
      const day = `${m[3]}/${m[2]}/${m[1]}`;
      if (kind === 'date') {
        return day;
      }
      if (kind === 'month') {
        return `${m[2]}/${m[1]}`;
      }
      return `${day} ${m[4]}:${m[5]}` + (kind === 'seconds' ? ':00' : '');
    }
  }
  try {
    // 'en-US' luôn có sẵn trong Angular; định dạng toàn số nên locale không đổi gì.
    return formatDate(value, DISPLAY_FORMATS[kind], 'en-US');
  } catch {
    return '';
  }
}
