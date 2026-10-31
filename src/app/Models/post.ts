// Tin tuyển dụng và việc kiểm duyệt nội dung tin.

/** Trạng thái kiểm duyệt NỘI DUNG tin. */
export type ModerationStatus = 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'HIDDEN';

export const MODERATION_STATUSES: ModerationStatus[] =
  ['PENDING', 'APPROVED', 'REJECTED', 'HIDDEN', 'NOT_SUBMITTED'];

/** Trạng thái VÒNG ĐỜI của tin, do doanh nghiệp điều khiển — khác kiểm duyệt. */
export type PostStatus = 'DRAFT' | 'ACTIVE' | 'CLOSED' | 'EXPIRED';

export const POST_STATUSES: PostStatus[] = ['DRAFT', 'ACTIVE', 'CLOSED', 'EXPIRED'];

/**
 * Một dòng trong hàng đợi kiểm duyệt.
 *
 * Ba số revision nói nội dung tin đang ở đâu:
 * - `contentRevision`  — bản nội dung hiện tại của tin
 * - `submittedRevision` — bản đã gửi đi xét
 * - `approvedRevision`  — bản đã được duyệt
 *
 * Cổng này chỉ ĐỌC ba số đó. Chúng từng là tham số của approve và reject
 * (`expectedContentRevision`), nhưng hai hành động ấy đã bỏ khỏi phạm vi, nên
 * giờ không lệnh ghi nào gửi revision đi — hide và restore chỉ cần `version`.
 */
export interface PostModerationItem {
  id: number;
  companyId: number;
  title: string;
  /** Cho khoá lạc quan. */
  version: number;
  contentRevision: number;
  submittedRevision: number | null;
  approvedRevision: number | null;
  status: string;
  moderationStatus: string;
  moderationReason: string | null;
  reviewSubmittedAt: string | null;
  lastReviewedAt: string | null;
  /** Tin bị giữ không cho hiển thị, kể cả khi nội dung đã duyệt. */
  publicationHeld: boolean;
}

export interface Lookup {
  id: number;
  type: string | null;
  code: string;
  name: string;
  description: string | null;
  displayOrder: number | null;
  active: boolean;
}

export interface PostCompany {
  id: number;
  name: string;
  tradeName: string | null;
  logoUrl: string | null;
  verificationStatus: string | null;
}

export interface PostSalary {
  min: number | null;
  max: number | null;
  amount: number | null;
  currency: string | null;
  period: string | null;
  salaryMode: string | null;
  salaryTarget: string | null;
}

/**
 * Tin đầy đủ, trả về từ `GET admin/posts/{id}` và `POST admin/posts/search`.
 *
 * Spec còn nhiều trường nữa (mảng mã ngày làm việc, ca, ngôn ngữ, thiết bị...);
 * ở đây chỉ khai những trường màn kiểm duyệt thật sự đọc, để model không phình
 * thành bản sao của toàn bộ schema.
 *
 * CẢNH BÁO về dữ liệu rỗng — đếm trên 28 tin thật ngày 30/10/2026:
 * - `company` luôn có, nhưng `company.name` NULL ở 24/28 dòng (doanh nghiệp
 *   đăng ký rồi chưa điền hồ sơ). Nối thẳng vào màn hình là ra ô trống.
 * - `location` NULL ở 24/28 dòng.
 * - `moderationReason` NULL ở cả 28 dòng.
 */
export interface PostDetail extends Omit<PostModerationItem, 'companyId'> {
  /**
   * KHÔNG có ở `GET admin/posts/{id}` — kiểm chứng bằng lệnh gọi thật. Chỉ
   * hàng đợi trả `companyId` phẳng; bản đầy đủ trả cả khối `company`.
   * Lấy id doanh nghiệp qua `company.id`, đừng đọc trường này.
   */
  companyId?: number;
  employerId: number | null;
  company: PostCompany | null;
  location: {
    detailAddress: string | null;
    ward: {name: string} | null;
    province: {name: string} | null;
  } | null;
  workType: string | null;
  jobType: string | null;
  description: string | null;
  salary: PostSalary | null;
  positions: number | null;
  minExperience: number | null;
  maxExperience: number | null;
  experienceLevel: Lookup | null;
  skills: Lookup[] | null;
  benefits: Lookup[] | null;
  jobPosition: Lookup | null;
  industryCode: string | null;
  activeDate: string | null;
  expireDate: string | null;
  createdAt: string | null;
  lastModifiedAt: string | null;
  urgentHiring: boolean;
  featureJob: boolean;
  showContactInformation: boolean;
}

/** Một dòng lịch sử kiểm duyệt tin. */
export interface PostModerationHistory {
  id: number;
  postId: number;
  actorId: number | null;
  action: string;
  source: string | null;
  previousStatus: string | null;
  newStatus: string | null;
  contentRevision: number | null;
  postVersion: number | null;
  reason: string | null;
  occurredAt: string;
}

/**
 * Body của `POST admin/posts/search` (AdminPostFilterRequest).
 *
 * Tám trường, không trường nào bắt buộc. Đã kiểm từng cái trên dữ liệu thật:
 * cả sáu bộ lọc đều LỌC THẬT, không có cái nào bị bỏ qua lặng lẽ như
 * `status` của `GET admin/users`.
 *
 * KHÔNG CÓ sắp xếp. Gửi `sortBy` / `sortDirection` thì backend bỏ qua — thử
 * asc, desc và một tên cột bịa đều trả về đúng cùng một thứ tự. Thứ tự đó
 * cũng KHÔNG theo `createdAt`, nên màn hình đừng hứa "mới nhất trước".
 *
 * `size` bị chặn ở 100: gửi 200 thì response trả về `size: 100`.
 */
export interface PostFilter {
  page: number;
  size: number;
  keyword?: string;
  /** Trạng thái vòng đời. Giá trị lạ -> 400 "Body request không hợp lệ". */
  status?: PostStatus;
  /** Trạng thái kiểm duyệt. Giá trị lạ -> 400. */
  moderationStatus?: ModerationStatus;
  companyId?: number;
  /** Id TÀI KHOẢN người đăng, không phải id doanh nghiệp. */
  employerId?: number;
  publicationHeld?: boolean;
}

export const POST_PAGE_SIZE = 20;

/** Đổi trạng thái kiểm duyệt sang mã màu của chấm. */
export function moderationTone(status: string): 'wait' | 'done' | 'deny' | 'off' {
  switch (status) {
    case 'PENDING':
      return 'wait';
    case 'APPROVED':
      return 'done';
    case 'REJECTED':
    case 'HIDDEN':
      return 'deny';
    default:
      // NOT_SUBMITTED: doanh nghiệp chưa gửi xét, không phải lỗi.
      return 'off';
  }
}

/**
 * Việc quản trị làm được với một tin, theo trạng thái kiểm duyệt hiện tại.
 *
 * - đã duyệt  -> ẩn (nếu phát hiện vi phạm sau khi đã cho hiển thị)
 * - đang ẩn   -> gỡ ẩn
 * - mọi trạng thái còn lại -> không làm gì
 *
 * ĐANG CHỜ KHÔNG CÒN HÀNH ĐỘNG NÀO. Trước đây nó mở duyệt và từ chối, nhưng
 * `POST /{id}/approve` và `POST /{id}/reject` đã bỏ khỏi phạm vi cổng này. Chừng
 * nào chưa có tin nào ở trạng thái đã duyệt hay đang ẩn thì KHÔNG tin nào có
 * hành động — đó là hệ quả đã biết, không phải lỗi.
 */
export function allowedActions(status: string): ('hide' | 'restore')[] {
  switch (status) {
    case 'APPROVED':
      return ['hide'];
    case 'HIDDEN':
      return ['restore'];
    default:
      return [];
  }
}
