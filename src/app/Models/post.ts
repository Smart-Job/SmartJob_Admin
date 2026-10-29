// Tin tuyển dụng và việc kiểm duyệt nội dung tin.

/** Trạng thái kiểm duyệt NỘI DUNG tin. */
export type ModerationStatus = 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'HIDDEN';

export const MODERATION_STATUSES: ModerationStatus[] =
  ['PENDING', 'APPROVED', 'REJECTED', 'HIDDEN', 'NOT_SUBMITTED'];

/** Trạng thái VÒNG ĐỜI của tin, do doanh nghiệp điều khiển — khác kiểm duyệt. */
export type PostStatus = 'DRAFT' | 'ACTIVE' | 'CLOSED' | 'EXPIRED';

/**
 * Một dòng trong hàng đợi kiểm duyệt.
 *
 * Ba số revision là cốt lõi của luồng kiểm duyệt:
 * - `contentRevision`  — bản nội dung hiện tại của tin
 * - `submittedRevision` — bản đã gửi đi xét
 * - `approvedRevision`  — bản đã được duyệt
 *
 * Approve và reject đòi `expectedContentRevision`: nếu doanh nghiệp sửa tin
 * trong lúc quản trị đang xem, số này lệch và backend từ chối — tránh duyệt
 * nhầm một nội dung đã đổi.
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

/** Query của `GET admin/posts/moderation-queue`. */
export interface PostQueueSearch {
  status: ModerationStatus;
  keyword: string;
  page: number;
  size: number;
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
 * - đang chờ  -> duyệt hoặc từ chối
 * - đã duyệt  -> ẩn (nếu phát hiện vi phạm sau khi đã cho hiển thị)
 * - đang ẩn   -> gỡ ẩn
 * - bị từ chối / chưa gửi -> không làm gì, chờ doanh nghiệp gửi lại
 */
export function allowedActions(status: string): ('approve' | 'reject' | 'hide' | 'restore')[] {
  switch (status) {
    case 'PENDING':
      return ['approve', 'reject'];
    case 'APPROVED':
      return ['hide'];
    case 'HIDDEN':
      return ['restore'];
    default:
      return [];
  }
}
