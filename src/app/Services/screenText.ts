// Câu chữ dùng chung của các màn quản trị: báo lỗi tải, địa chỉ, nhãn dịch.

import {HttpErrorResponse} from '@angular/common/http';
import {TranslateService} from '@ngx-translate/core';

/**
 * Lỗi tải danh sách: thiếu quyền, mất mạng, còn lại thì lời backend hoặc câu
 * chung của màn. `message` là lời đi kèm phản hồi success: false.
 */
export function listLoadError(translate: TranslateService, message: string | undefined,
                              httpError: HttpErrorResponse | undefined,
                              noPermissionKey: string, fallbackKey: string): string {
  if (httpError?.status === 403) {
    return translate.instant(noPermissionKey);
  }
  if (httpError?.status === 0) {
    return translate.instant('common.networkError');
  }
  return message || translate.instant(fallbackKey);
}

/** Khoá dịch riêng của từng màn chi tiết cho hai lỗi 403 và 404. */
export interface DetailErrorKeys {
  noPermission: string;
  notFound: string;
}

/**
 * Lỗi tải hay thao tác ở màn chi tiết: 403, 404, mất mạng; còn lại giữ lời
 * backend, không có thì dùng `fallbackKey`.
 */
export function detailLoadError(translate: TranslateService, error: HttpErrorResponse,
                                keys: DetailErrorKeys, fallbackKey: string): string {
  if (error.status === 403) {
    return translate.instant(keys.noPermission);
  }
  if (error.status === 404) {
    return translate.instant(keys.notFound);
  }
  if (error.status === 0) {
    return translate.instant('common.networkError');
  }
  return error.error?.message ?? translate.instant(fallbackKey);
}

/** Phần địa chỉ mà cả hồ sơ công ty lẫn tin tuyển dụng đều có. */
export interface PlaceParts {
  detailAddress: string | null;
  ward: {name: string} | null;
  province: {name: string} | null;
}

/** "Số nhà, phường, tỉnh", bỏ phần trống. Không có địa chỉ thì chuỗi rỗng. */
export function joinPlace(place: PlaceParts | null | undefined): string {
  if (!place) {
    return '';
  }
  return [place.detailAddress, place.ward?.name, place.province?.name]
    .filter(part => !!part && part.trim() !== '')
    .join(', ');
}

/** Nhãn dịch của `group.key`; khoá chưa có bản dịch thì hiện nguyên `key`. */
export function labelOf(translate: TranslateService, group: string, key: string): string {
  const full = group + '.' + key;
  const text = translate.instant(full);
  return text === full ? key : text;
}
