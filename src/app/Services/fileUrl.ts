import {API_URL} from '../app.constants';

/**
 * Đổi đường dẫn file do backend trả về thành URL mở được.
 *
 * Backend trả `thumbnailUrl`, `businessRegistrationDocumentUrl`... có khi là
 * URL đầy đủ, có khi là đường dẫn tương đối tính từ gốc máy chủ. Nối thẳng vào
 * API_URL là sai vì API_URL đã có hậu tố `/api/v1/`, nên phải cắt nó ra trước.
 *
 * Trả chuỗi rỗng khi không có gì để mở, để template chỉ cần kiểm tra giá trị.
 */
export function toFileUrl(url: string | null | undefined): string {
  const path = (url ?? '').trim();
  if (!path || /^(https?:)?\/\//i.test(path) || path.startsWith('data:')) {
    return path;
  }
  const origin = API_URL.replace(/\/api\/v1\/?$/, '');
  return origin + (path.startsWith('/') ? path : '/' + path);
}
