// Yêu cầu xác minh doanh nghiệp — khu duyệt của quản trị.

import {CompanyDetail, VerificationHistory} from './company';

/** Ba trạng thái backend nhận cho bộ lọc, và cũng là ba trạng thái của một yêu cầu. */
export type VerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export const VERIFICATION_STATUSES: VerificationStatus[] = ['PENDING', 'APPROVED', 'REJECTED'];

export interface VerificationRequest {
  id: number;
  /** Số cho khoá lạc quan, gửi lại trong expectedVersion khi duyệt hoặc từ chối. */
  version: number;
  companyName: string;
  taxCode: string;
  companyId: number;
  businessRegistrationDocumentFileId: number | null;
  /** Giấy phép kinh doanh. Đi qua toFileUrl trước khi mở. */
  businessRegistrationDocumentUrl: string | null;
  status: VerificationStatus;
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  reviewerUserId: number | null;
  reviewerName: string | null;
  note: string | null;
}

/**
 * `GET admin/company-verification-requests/{requestId}` — bộ hồ sơ của một lần
 * nộp: thông tin công ty, chính yêu cầu đó, và toàn bộ lịch sử xử lý.
 *
 * Nhờ có `histories` ở đây mà không cần gọi riêng `/{requestId}/histories`.
 *
 * TÊN TRƯỜNG: là `verificationRequest`, KHÔNG phải `request`.
 * Swagger khai `request` nhưng API thật trả `verificationRequest` — đã kiểm
 * chứng bằng lệnh gọi thật. Đọc theo Swagger thì trường này luôn undefined và
 * màn chi tiết trắng trơn mà không báo lỗi gì.
 */
export interface VerificationDossier {
  company: CompanyDetail;
  verificationRequest: VerificationRequest;
  histories: VerificationHistory[];
}

/** Query của GET admin/company-verification-requests. Backend mặc định status=PENDING. */
export interface VerificationSearch {
  status: VerificationStatus;
  keyword: string;
  page: number;
  size: number;
}

export const VERIFICATION_PAGE_SIZE = 20;

/**
 * Đổi trạng thái sang mã màu của chấm (xem bảng $s-* trong _tokens.scss).
 *
 * Màu kể một hành trình: đang chờ → đã duyệt, hoặc bị từ chối.
 */
export function statusTone(status: VerificationStatus | string): 'wait' | 'done' | 'deny' | 'off' {
  switch (status) {
    case 'PENDING':
      return 'wait';
    case 'APPROVED':
      return 'done';
    case 'REJECTED':
      return 'deny';
    default:
      return 'off';
  }
}
