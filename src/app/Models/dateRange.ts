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

/**
 * Khoảng ngược (từ sau tới). Backend trả 400 cho khoảng ngược, nên màn hình
 * chặn trước và nói rõ lý do thay vì để người dùng đọc một lỗi chung chung.
 * So chuỗi được vì cả hai cùng dạng 'yyyy-MM-dd'.
 */
export function isReversedRange(from: string, to: string): boolean {
  return !!from && !!to && from > to;
}
