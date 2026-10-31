// Đọc lỗi HTTP của khu bán gói thành một câu cho người dùng.
//
// Tách ra dùng chung vì bảy màn của khu này gặp ĐÚNG MỘT cảnh: cả 16 endpoint
// đòi quyền `payment_admin_read` và tài khoản quản trị hiện có không có quyền
// đó, nên 403 là câu trả lời thường gặp nhất, không phải trường hợp hiếm. Viết
// lại bảy lần thì bảy lần có cơ hội diễn đạt khác nhau cho cùng một chuyện.

import {HttpErrorResponse} from '@angular/common/http';
import {TranslateService} from '@ngx-translate/core';

/**
 * @param fallbackKey khoá dịch dùng khi backend không nói gì hiểu được.
 */
export function readPayError(error: HttpErrorResponse | undefined,
                             translate: TranslateService,
                             fallbackKey: string): string {
  if (!error) {
    return translate.instant(fallbackKey);
  }
  if (error.status === 403) {
    // Nói rõ THIẾU QUYỀN GÌ. Câu "bạn không có quyền" của backend đúng nhưng
    // không giúp ai sửa được; tên quyền thì sửa được.
    return translate.instant('pay.noPermission');
  }
  if (error.status === 401) {
    return translate.instant('pay.needLogin');
  }
  if (error.status === 404) {
    return translate.instant('pay.notFound');
  }
  if (error.status === 409) {
    return error.error?.message || translate.instant('pay.conflict');
  }
  if (error.status === 400) {
    // 400 của backend thường nói đúng trường nào sai, giữ nguyên lời nó.
    return error.error?.message || translate.instant('pay.badRequest');
  }
  if (error.status === 0) {
    return translate.instant('common.networkError');
  }
  return error.error?.message ?? translate.instant(fallbackKey);
}
