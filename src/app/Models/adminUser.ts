// Người dùng ở góc nhìn quản trị.
//
// Backend chỉ còn đúng năm endpoint cho khu này (kiểm chứng bằng lệnh gọi thật
// 30/10/2026):
//
//   GET   admin/users                          tra cứu, lọc
//   GET   admin/users/{userId}                 chi tiết
//   GET   admin/users/{userId}/overview        tổng quan hoạt động
//   GET   admin/users/{userId}/status-histories lịch sử khoá/mở
//   PATCH admin/users/{userId}/status          khoá/mở
//
// Khu vai trò/quyền đã bị bỏ hẳn (deploy 29/10/2026) nên không còn gì ở đây
// dính tới phân quyền.

/** Loại tài khoản, do backend phân. Cũng là giá trị hợp lệ của bộ lọc `role`. */
export type UserKind = 'ADMIN' | 'EMPLOYER' | 'JOB_SEEKER';

export const USER_KINDS: UserKind[] = ['ADMIN', 'EMPLOYER', 'JOB_SEEKER'];

/**
 * Trạng thái tài khoản — CHỈ để hiển thị, KHÔNG dùng lọc được.
 *
 * `GET admin/users?status=...` trả về nguyên 56 dòng với mọi giá trị, kể cả
 * `status=KHONG_TON_TAI`: backend bỏ qua tham số lạ chứ không báo lỗi. Muốn lọc
 * theo trạng thái thì dùng `active` và `emailVerified` — hai tham số đó có
 * trong spec và đã kiểm chứng là lọc thật (18/38 và 13/43 trên 56 dòng).
 *
 * Trường này là SUY RA từ `active` và `emailVerified`, không phải một cột độc
 * lập: đếm 56 dòng thật thì chỉ có ba cặp, không dòng nào lệch.
 *
 *   active=false + emailVerified bất kỳ -> INACTIVE              (38 dòng)
 *   active=true  + emailVerified=true   -> ACTIVE                (13 dòng)
 *   active=true  + emailVerified=false  -> PENDING_VERIFICATION   (5 dòng)
 */
export type AccountStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING_VERIFICATION';

/** Một dòng của `GET admin/users` (AdminUserSummaryResponse). */
export interface AdminUser {
  id: number;
  /** Số cho khoá lạc quan, gửi lại trong expectedVersion khi khoá/mở. */
  version: number;
  email: string;
  fullName: string;
  /** Loại tài khoản (UserKind), không phải danh sách vai trò phân quyền. */
  role: string;
  status: string;
  active: boolean;
  emailVerified: boolean;
  lastLoginAt: string | null;
  companyId: number | null;
  /** CÓ THỂ NULL dù companyId có giá trị — doanh nghiệp chưa điền hồ sơ. */
  companyName: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * `GET admin/users/{userId}` — giống dòng danh sách, thêm `roles`.
 *
 * `roles` LUÔN là mảng rỗng kể từ khi khu phân quyền bị bỏ; giữ lại để không
 * phải đoán khi backend trả về gì, nhưng đừng dựng màn hình dựa vào nó.
 */
export interface AdminUserDetail extends AdminUser {
  roles: unknown[];
}

/**
 * `GET admin/users/{userId}/overview` — tổng quan.
 *
 * Nội dung NGHIÊNG VỀ DOANH NGHIỆP: với ADMIN và JOB_SEEKER thì `companyId`,
 * `companyName`, `companyVerificationStatus` đều null và `employerPostCount`
 * luôn 0 — không phải lỗi, chỉ là endpoint không có gì để nói về hai loại đó.
 */
export interface UserOverview {
  userId: number;
  companyId: number | null;
  companyName: string | null;
  companyVerificationStatus: string | null;
  employerPostCount: number;
  postsByStatus: Record<string, number> | null;
  generatedAt: string;
  /**
   * Backend tự chỉ đường sang các endpoint liên quan, kèm cả quyền cần có.
   * Màn hình không đọc tới; ghi lại để biết nó tồn tại.
   */
  relatedResources?: Record<string, { method: string; path: string; permission: string }>;
}

/** Thứ tự cột của postsByStatus, cố định để con số không nhảy chỗ giữa hai lần tải. */
export const POST_STATUS_ORDER: string[] = ['DRAFT', 'ACTIVE', 'CLOSED', 'EXPIRED'];

/* ---------- Khoá và mở khoá ---------- */

/** Bảy lý do backend nhận (enum của AdminUpdateUserStatusRequest). */
export type StatusReasonCode =
  | 'POLICY_VIOLATION'
  | 'SECURITY_INCIDENT'
  | 'USER_REQUEST'
  | 'APPEAL_ACCEPTED'
  | 'ACCOUNT_RECOVERED'
  | 'EMAIL_OWNERSHIP_CONFIRMED'
  | 'EMAIL_COMPROMISED';

/**
 * Chia bảy lý do thành hai nhóm theo chiều thao tác.
 *
 * ĐÂY LÀ CÁCH CHIA CỦA FRONTEND, backend không ràng buộc: nó nhận bất kỳ mã
 * nào trong bảy mã cho cả khoá lẫn mở. Chia ra để người duyệt chọn trong bốn
 * dòng đúng nghĩa thay vì bảy dòng lẫn lộn. Dữ liệu thật cũng đi theo lối này:
 * hai lần mở khoá đã ghi đều dùng APPEAL_ACCEPTED và ACCOUNT_RECOVERED.
 */
export const LOCK_REASONS: StatusReasonCode[] = [
  'POLICY_VIOLATION',
  'SECURITY_INCIDENT',
  'EMAIL_COMPROMISED',
  'USER_REQUEST'
];

export const UNLOCK_REASONS: StatusReasonCode[] = [
  'APPEAL_ACCEPTED',
  'ACCOUNT_RECOVERED',
  'EMAIL_OWNERSHIP_CONFIRMED',
  'USER_REQUEST'
];

/** Body của `PATCH admin/users/{userId}/status`. Cả ba trường đều BẮT BUỘC. */
export interface StatusChange {
  /** Trạng thái MUỐN CÓ, không phải thao tác: khoá là `false`. */
  active: boolean;
  expectedVersion: number;
  reasonCode: StatusReasonCode;
}

/* ---------- Lịch sử khoá/mở ---------- */

/** Ảnh chụp tài khoản trước và sau một lần đổi. Mọi trường đều có thể thiếu. */
export interface UserStateSnapshot {
  active?: boolean;
  version?: number;
  fullName?: string;
  accountType?: string;
  emailVerified?: boolean;
  reasonCode?: string;
  roleIds?: number[];
}

/**
 * Một dòng của `GET admin/users/{userId}/status-histories`.
 *
 * Là bản ghi kiểm toán (AdminAuditEvent), không phải bản ghi riêng của việc
 * khoá/mở: nên nó không có sẵn trường "khoá hay mở", phải so `beforeState.active`
 * với `afterState.active` mà suy ra. Lý do cũng nằm trong `afterState.reasonCode`
 * chứ không nằm ở `reason` — trường `reason` ngoài cùng là null trong cả hai
 * dòng dữ liệu thật.
 */
export interface UserStatusEvent {
  id: number;
  actorId: number | null;
  action: string;
  targetType: string;
  targetId: number;
  outcome: string;
  occurredAt: string;
  requestId: string | null;
  reason: string | null;
  beforeState: UserStateSnapshot | null;
  afterState: UserStateSnapshot | null;
}

/**
 * Query của `GET admin/users`.
 *
 * `active` và `emailVerified` dùng null cho "không lọc": `false` là một giá trị
 * lọc thật (38 tài khoản đã khoá), nên không thể lấy chuỗi rỗng hay falsy làm
 * dấu hiệu bỏ qua.
 */
export interface UserSearch {
  keyword: string;
  role: UserKind | '';
  active: boolean | null;
  emailVerified: boolean | null;
  /** Mốc ISO-8601 (xem Models/dateRange.ts). Bỏ trống thì không gửi. */
  createdFrom?: string;
  /** LOẠI TRỪ: backend so `createdAt < createdTo`. */
  createdTo?: string;
  lastLoginFrom?: string;
  /** LOẠI TRỪ: backend so `lastLoginAt < lastLoginTo`. */
  lastLoginTo?: string;
  sortBy?: UserSortField;
  sortDirection?: SortDirection;
  page: number;
  size: number;
}

export type SortDirection = 'asc' | 'desc';

/**
 * Trường sắp xếp backend chấp nhận (`normalizeSortBy` của
 * AdminUserManagementController). Chỉ bày những trường có nghĩa với người
 * tra cứu; `id`, `role`, `active`, `emailVerified` đã có bộ lọc riêng nên sắp
 * theo chúng không giúp được gì thêm.
 */
export type UserSortField = 'createdAt' | 'lastLoginAt' | 'fullName' | 'email';

/**
 * Các cách sắp xếp bày trong ô chọn, mỗi cách là một cặp trường + chiều.
 * Ghép sẵn thành cặp vì "lâu chưa đăng nhập" là một câu hỏi thật (tài khoản
 * bỏ hoang), còn bắt chọn trường rồi chọn chiều ở hai ô là bắt người dùng tự
 * ghép nghĩa. Cách đầu tiên trùng mặc định của backend nên không gửi.
 */
export const USER_SORTS: {key: string; sortBy: UserSortField; sortDirection: SortDirection}[] = [
  {key: 'createdAt-desc', sortBy: 'createdAt', sortDirection: 'desc'},
  {key: 'createdAt-asc', sortBy: 'createdAt', sortDirection: 'asc'},
  {key: 'lastLoginAt-desc', sortBy: 'lastLoginAt', sortDirection: 'desc'},
  {key: 'lastLoginAt-asc', sortBy: 'lastLoginAt', sortDirection: 'asc'},
  {key: 'fullName-asc', sortBy: 'fullName', sortDirection: 'asc'},
  {key: 'email-asc', sortBy: 'email', sortDirection: 'asc'}
];

export const USER_PAGE_SIZE = 20;
export const USER_HISTORY_PAGE_SIZE = 10;

/**
 * Đổi trạng thái tài khoản sang mã màu của chấm (bảng $s-* trong _tokens.scss).
 *
 * Đọc `active` trước `status`: một tài khoản PENDING_VERIFICATION vẫn đăng nhập
 * được nếu `active` là true, nên cái quyết định quyền vào cổng là `active`.
 */
export function accountTone(user: { active: boolean; status: string }): 'wait' | 'done' | 'deny' | 'off' {
  if (!user.active) {
    return 'deny';
  }
  return user.status === 'ACTIVE' ? 'done' : 'wait';
}

/** Lần đổi này là khoá, mở, hay chuyện khác (đổi tên, xác thực email...). */
export function eventKind(event: UserStatusEvent): 'lock' | 'unlock' | 'other' {
  const before = event.beforeState?.active;
  const after = event.afterState?.active;
  if (before === true && after === false) {
    return 'lock';
  }
  if (before === false && after === true) {
    return 'unlock';
  }
  return 'other';
}
