// Giấy tờ do doanh nghiệp nộp.

/**
 * `GET /files/{fileId}` — thông tin một file, không kèm nội dung.
 *
 * Lưu ý `type` là NHÓM giấy tờ do backend đặt (ví dụ `business-registration`),
 * KHÔNG phải MIME type. MIME thật nằm ở header `Content-Type` của endpoint
 * download, nên muốn biết là PDF hay ảnh thì đọc `blob.type` sau khi tải.
 */
export interface FileInfo {
  id: number;
  /** Chính là URL download, backend trả sẵn đầy đủ. */
  filePath: string;
  type: string;
  fileName: string;
  /** Khoá lưu trữ, dạng `<type>/<fileName>`. Màn hình không dùng. */
  key: string;
}

/**
 * Bóc id file ra từ URL backend trả.
 *
 * Phải làm vậy vì hồ sơ công ty chỉ trả `tradeLicenseUrl`, KHÔNG có
 * `tradeLicenseFileId` — đã kiểm chứng trên dữ liệu thật. Mọi URL file đều
 * cùng một dạng `.../files/{id}/download`.
 */
export function fileIdFromUrl(url: string | null | undefined): number | null {
  const match = /\/files\/(\d+)(?:\/download)?(?:\?|$)/.exec(url ?? '');
  return match ? Number(match[1]) : null;
}
