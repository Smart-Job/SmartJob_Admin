// Đổi giá trị của ô ngày (`<input type="date">`, dạng 'yyyy-MM-dd') sang mốc
// ISO-8601 mà các bộ lọc khoảng thời gian của backend nhận.
//
// Tính theo NGÀY GIỜ ĐỊA PHƯƠNG của người dùng chứ không theo UTC: chọn "08/11"
// ở Việt Nam là muốn từ 00:00 giờ Việt Nam, còn nối cứng 'T00:00:00Z' sẽ lệch
// 7 tiếng và bỏ sót (hoặc kéo thừa) các bản ghi của buổi sáng.
//
// Mọi bộ lọc "tới" đang dùng ở backend so bằng `<` (lessThan): `createdTo`,
// `lastLoginTo` của tài khoản và `to` của đơn thanh toán. Nên muốn "tới hết
// ngày D" thì phải gửi 00:00 của ngày D+1 — gửi 23:59:59 là đánh rơi giây cuối.

/** Ngày trong ô nhập -> Date lúc 00:00 giờ địa phương. Chuỗi hỏng thì null. */
function parseDay(day: string | null | undefined): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((day ?? '').trim());
  if (!match) {
    return null;
  }
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return isNaN(date.getTime()) ? null : date;
}

/** Mốc bắt đầu: 00:00 giờ địa phương của ngày đó. Rỗng thì undefined để bỏ khỏi request. */
export function dayStartIso(day: string | null | undefined): string | undefined {
  return parseDay(day)?.toISOString();
}

/** Mốc kết thúc LOẠI TRỪ: 00:00 của ngày hôm sau, để phủ trọn ngày đã chọn. */
export function dayEndIso(day: string | null | undefined): string | undefined {
  const date = parseDay(day);
  if (!date) {
    return undefined;
  }
  date.setDate(date.getDate() + 1);
  return date.toISOString();
}

/* ---------- Khoảng thời gian kiểu mới (BaseFilter của backend) ---------- */
//
// Đợt backend thêm bộ lọc thời gian cho các danh sách còn lại (tin, doanh
// nghiệp, hồ sơ xác minh, đăng ký gói, phút gọi, mẫu CV) quy ước rõ: `*From`
// BAO GỒM, `*To` LOẠI TRỪ, và gửi ISO-8601 kèm múi giờ địa phương, kiểu
// '2026-11-01T00:00:00+07:00'. Về thời điểm thì giống hệt hai hàm trên (cùng
// một Instant), chỉ khác cách viết: giữ giờ địa phương để log/URL đọc ra đúng
// ngày người dùng đã chọn, thay vì '...T17:00:00.000Z' của hôm trước.
//
// Hai hàm cũ để nguyên cho người dùng/đơn thanh toán — các màn đó và spec của
// chúng đang so khớp đúng dạng UTC.
//
// LƯU Ý khi đi vào query string (GET): dấu '+' của múi giờ phải đi dưới dạng
// %2B, nếu không server đọc thành dấu cách và trả 400. HttpParams của Angular
// 17 giữ nguyên %2B (bảng un-escape của nó không có '+'), nên đừng tự ghép
// chuỗi query bằng tay hay đổi sang encoder "nới" hơn.

function pad(value: number): string {
  return String(Math.abs(value)).padStart(2, '0');
}

/** Date -> 'yyyy-MM-ddTHH:mm:ss+07:00' theo múi giờ của trình duyệt TẠI NGÀY ĐÓ (tính cả giờ mùa hè). */
export function toOffsetIso(date: Date): string {
  // getTimezoneOffset trả số phút UTC trừ giờ địa phương, nên dấu ngược lại.
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
    + 'T' + pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds())
    + sign + pad(Math.trunc(offset / 60)) + ':' + pad(offset % 60);
}

/** Mốc `*From` (bao gồm): 00:00 giờ địa phương của ngày đó. Rỗng/hỏng -> undefined để bỏ khỏi request. */
export function rangeFromIso(day: string | null | undefined): string | undefined {
  const date = parseDay(day);
  return date ? toOffsetIso(date) : undefined;
}

/**
 * Mốc `*To` LOẠI TRỪ: 00:00 của ngày SAU ngày đã chọn. Backend so `< To`, nên
 * gửi đúng ngày đã chọn là đánh rơi trọn ngày đó, còn 23:59:59 thì rơi giây cuối.
 */
export function rangeToExclusiveIso(day: string | null | undefined): string | undefined {
  const date = parseDay(day);
  if (!date) {
    return undefined;
  }
  date.setDate(date.getDate() + 1);
  return toOffsetIso(date);
}

/**
 * Khoảng ngược (từ sau tới). Backend trả 400 cho khoảng ngược, nên màn hình
 * chặn trước và nói rõ lý do thay vì để người dùng đọc một lỗi chung chung.
 * So chuỗi được vì cả hai cùng dạng 'yyyy-MM-dd'.
 */
export function isReversedRange(from: string, to: string): boolean {
  return !!from && !!to && from > to;
}
