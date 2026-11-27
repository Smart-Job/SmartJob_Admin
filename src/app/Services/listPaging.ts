// Phép tính dùng chung của các màn danh sách quản trị: lật trang và đọc ô
// nhập mã. Hàm thuần, không giữ trạng thái — mỗi màn vẫn tự giữ page của mình.

/**
 * Trang đích khi bấm lùi/tiến `step` trang, hay null nếu vượt ra ngoài.
 *
 * totalPages bằng 0 (chưa tải xong, hoặc backend không trả) thì chỉ chặn phía
 * dưới, để nút "tiếp" vẫn bấm được thay vì kẹt cứng.
 */
export function nextPage(page: number, step: number, totalPages: number): number | null {
  const next = page + step;
  if (next < 0 || (totalPages && next >= totalPages)) {
    return null;
  }
  return next;
}

/** Mã số nguyên dương gõ tay trong ô lọc, hay null nếu ô trống hoặc gõ sai. */
export function positiveIdOf(text: string): number | null {
  const value = Number(text.trim());
  return text.trim() !== '' && Number.isInteger(value) && value > 0
    ? value : null;
}
