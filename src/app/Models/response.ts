// Kiểu trả về chuẩn của backend, giữ nguyên như dự án cũ.
export interface ResponseBackend<T = unknown> {
  data: T;
  statusCode: number;
  message: string;
  success: boolean;
}

/**
 * Vỏ phân trang của mọi API search trong nhóm admin: data.items kèm metadata.
 *
 * KHÁC vỏ Page của Spring mà post search dùng (content/totalElements/number) —
 * nhóm này trả items/totalItems/page. Đọc sai tên trường thì bảng rỗng mà
 * không có lỗi nào báo, nên bám đúng spec /v3/api-docs.
 *
 * Trang bắt đầu từ 0.
 */
export interface PagedItems<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

/**
 * Vỏ Page của Spring. CHỈ `POST admin/posts/search` dùng vỏ này; mọi endpoint
 * admin khác dùng PagedItems ở trên.
 *
 * Tên trường khác hoàn toàn: content thay items, totalElements thay totalItems,
 * number thay page. Spec còn trả thêm pageable/sort nhưng không dùng tới.
 */
export interface SpringPage<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

/** Đọc vỏ Spring Page về đúng bộ số mà màn hình cần, chịu được data rỗng. */
export function readSpringPage<T>(data: unknown): {items: T[]; page: number; totalPages: number; totalItems: number} {
  const p = (data ?? {}) as Partial<SpringPage<T>>;
  return {
    items: Array.isArray(p.content) ? p.content : [],
    page: p.number ?? 0,
    totalPages: p.totalPages ?? 0,
    totalItems: p.totalElements ?? 0
  };
}

/** Đọc vỏ PagedItems về cùng bộ số đó, để hai loại vỏ dùng chung một kiểu. */
export function readPagedItems<T>(data: unknown): {items: T[]; page: number; totalPages: number; totalItems: number} {
  const p = (data ?? {}) as Partial<PagedItems<T>>;
  return {
    items: Array.isArray(p.items) ? p.items : [],
    page: p.page ?? 0,
    totalPages: p.totalPages ?? 0,
    totalItems: p.totalItems ?? 0
  };
}
