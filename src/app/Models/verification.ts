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
 * `GET admin/company-verification-requests/{requestId}` — hồ sơ của một lần nộp:
 * thông tin công ty và chính yêu cầu đó.
 *
 * TÊN TRƯỜNG: là `verificationRequest`, KHÔNG phải `request`.
 * Swagger từng khai `request` nhưng API thật trả `verificationRequest` — đã
 * kiểm chứng bằng lệnh gọi thật. Đọc theo Swagger thì trường này luôn
 * undefined và màn chi tiết trắng trơn mà không báo lỗi gì.
 *
 * KHÔNG CÒN `histories`: bản trước có kèm, lần deploy 29/10/2026 đã bỏ. Lịch
 * sử giờ phải gọi riêng `GET /{requestId}/histories`.
 */
export interface VerificationDossier {
  company: CompanyDetail;
  verificationRequest: VerificationRequest;
}

/** Query của GET admin/company-verification-requests. Backend mặc định status=PENDING. */
export interface VerificationSearch {
  status: VerificationStatus;
  keyword: string;
  page: number;
  size: number;
  /** Khoảng ngày NỘP hồ sơ (submittedAt): From bao gồm, To LOẠI TRỪ, ISO có múi giờ. */
  submittedFrom?: string;
  submittedTo?: string;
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
