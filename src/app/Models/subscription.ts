// Gói dịch vụ bán cho doanh nghiệp, và đăng ký gói của từng doanh nghiệp.
//
// ============================================================
// CHƯA KIỂM CHỨNG TRÊN DỮ LIỆU THẬT — đọc kỹ trước khi tin.
//
// Mọi hình trong file này lấy từ `/v3/api-docs` chứ KHÔNG phải từ lệnh gọi
// thật, vì cả 9 endpoint của nhóm này đều trả 403 với tài khoản
// `admin@smartjob.com`: chúng đòi quyền `payment_admin_read`, mà tài khoản đó
// có 34 quyền và KHÔNG có quyền nào thuộc nhóm thanh toán (kiểm ngày
// 31/10/2026). Ngay cả lệnh ĐỌC cũng bị chặn, nên không soát được một dòng nào.
//
// Dự án này đã có BA lần spec khai sai so với API thật (xem PRODUCT.md), nên
// khi nào có quyền thì việc đầu tiên là đối chiếu lại từng trường ở đây.
// Những chỗ dễ sai nhất đã ghi chú riêng bên dưới.
// ============================================================

/** Trạng thái một đăng ký gói của doanh nghiệp. */
export type SubscriptionStatus = 'ACTIVE' | 'EXPIRED' | 'REPLACED';

export const SUBSCRIPTION_STATUSES: SubscriptionStatus[] = ['ACTIVE', 'EXPIRED', 'REPLACED'];

/** Kiểu lần mua. */
export type PurchaseType = 'NEW' | 'RENEW' | 'UPGRADE';

/* ---------- Gói dịch vụ ---------- */

/** Một mức giá đã tính sẵn theo số tháng, backend trả kèm trong gói. */
export interface PlanPrice {
  months: number;
  discountPercent: number;
  listAmount: number;
  discountAmount: number;
  amount: number;
}

/**
 * `GET admin/subscriptions/plans` — trả MẢNG PHẲNG, không phân trang.
 *
 * SUẤT RỖNG NGHĨA LÀ KHÔNG GIỚI HẠN. Spec ghi rõ ở phần tạo gói: "Empty quota =
 * unlimited". Nên `postQuota`, `featuredQuota`, `interviewMinutes` null KHÔNG
 * phải thiếu dữ liệu — nó là "không giới hạn", và hiện số 0 ở đó là sai nghĩa
 * hoàn toàn. Dùng `quotaText()` để đổi sang chữ.
 */
export interface SubscriptionPlan {
  id: number;
  /** Mã gói. KHÔNG sửa được sau khi tạo — xem ghi chú ở PlanForm. */
  code: string;
  name: string;
  description: string | null;
  monthlyPrice: number;
  /** null = không giới hạn. */
  postQuota: number | null;
  /** null = không giới hạn. */
  featuredQuota: number | null;
  featuredDays: number;
  /** null = không giới hạn. */
  interviewMinutes: number | null;
  postVisibleDays: number;
  listingPriority: number;
  badgeLabel: string | null;
  free: boolean;
  sortOrder: number | null;
  active: boolean;
  /** Chỉ có nghĩa khi xem theo một doanh nghiệp: đây có phải gói đang dùng. */
  current: boolean | null;
  purchaseType: PurchaseType | null;
  prices: PlanPrice[] | null;
}

/**
 * Body của `POST` và `PUT admin/subscriptions/plans`.
 *
 * `code` NẰM TRONG BODY cả khi sửa, nhưng spec ghi "code cannot change" — nên
 * khi sửa phải gửi lại đúng mã cũ, và ô mã trên biểu mẫu phải khoá lại.
 *
 * Cũng theo spec: "Running subscriptions keep their snapshot" — sửa gói KHÔNG
 * đổi gì với đăng ký đang chạy, chúng giữ bản chụp lúc mua. Đây là điều phải
 * nói với người dùng ngay trên biểu mẫu, nếu không họ tưởng sửa giá là đổi
 * luôn tiền của khách đang dùng.
 */
export interface PlanForm {
  code: string;
  name: string;
  description: string;
  monthlyPrice: number;
  /** Để trống (null) nghĩa là không giới hạn. */
  postQuota: number | null;
  featuredQuota: number | null;
  featuredDays: number;
  interviewMinutes: number | null;
  postVisibleDays: number;
  listingPriority: number;
  badgeLabel: string;
  sortOrder: number | null;
  active: boolean;
}

/**
 * Luật giá — KIỂM CHỨNG bằng lệnh gọi thật 31/10/2026, spec KHÔNG ghi.
 *
 * Lệnh ghi của nhóm này chạy validate TRƯỚC khi kiểm quyền, nên dù tài khoản
 * bị 403 ở mọi lệnh đọc, gửi một body sai vẫn nhận lại nguyên văn luật:
 * "mã gói không đổi được; gói trả phí tối thiểu 10.000đ/tháng; gói Miễn phí
 * luôn 0đ và luôn bật". Tức là giá chỉ được là 0 hoặc từ 10.000 trở lên, và
 * gói miễn phí thì không sửa giá, không tắt được.
 */
export const MIN_PAID_PRICE = 10000;

/** Trường bắt buộc theo spec. Năm cái còn lại để trống được. */
export const PLAN_REQUIRED: (keyof PlanForm)[] =
  ['code', 'name', 'monthlyPrice', 'featuredDays', 'postVisibleDays', 'listingPriority'];

export function emptyPlanForm(): PlanForm {
  return {
    code: '', name: '', description: '', monthlyPrice: 0,
    postQuota: null, featuredQuota: null, featuredDays: 0,
    interviewMinutes: null, postVisibleDays: 0, listingPriority: 0,
    badgeLabel: '', sortOrder: null, active: true
  };
}

export function planToForm(plan: SubscriptionPlan): PlanForm {
  return {
    code: plan.code,
    name: plan.name,
    description: plan.description ?? '',
    monthlyPrice: plan.monthlyPrice,
    postQuota: plan.postQuota,
    featuredQuota: plan.featuredQuota,
    featuredDays: plan.featuredDays,
    interviewMinutes: plan.interviewMinutes,
    postVisibleDays: plan.postVisibleDays,
    listingPriority: plan.listingPriority,
    badgeLabel: plan.badgeLabel ?? '',
    sortOrder: plan.sortOrder,
    active: plan.active
  };
}

/* ---------- Kỳ mua ---------- */

/**
 * `GET admin/subscriptions/periods` — mảng phẳng. Một kỳ mua là cặp "số tháng
 * + phần trăm giảm", dùng để dựng bảng giá của mọi gói.
 *
 * Có `version` nên sửa là có khoá lạc quan; nhưng body `BillingPeriodRequest`
 * KHÔNG có `expectedVersion` (chỉ có months, discountPercent, active), nên
 * không gửi version đi được. Ghi lại để khỏi đi tìm.
 */
export interface BillingPeriod {
  id: number;
  months: number;
  discountPercent: number;
  active: boolean;
  version: number;
  createdAt: string;
  lastModifiedAt: string | null;
}

/** Body của `POST` và `PUT admin/subscriptions/periods`. Cả months và discountPercent bắt buộc. */
export interface PeriodForm {
  months: number;
  discountPercent: number;
  active: boolean;
}

/* ---------- Đăng ký gói của doanh nghiệp ---------- */

/** Query của `POST admin/subscriptions/search`. Trả vỏ PagedItems. */
export interface SubscriptionSearch {
  page: number;
  size: number;
  companyId?: number;
  planCode?: string;
  status?: SubscriptionStatus;
  /** Lọc những đăng ký sắp hết hạn trong N ngày. */
  expiringWithinDays?: number;
  /** Khoảng ngày tạo đăng ký: From bao gồm, To LOẠI TRỪ, ISO có múi giờ. */
  createdFrom?: string;
  createdTo?: string;
}

/** Một dòng đăng ký gói. */
export interface CompanySubscription {
  id: number;
  companyId: number;
  /** CÓ THỂ NULL — doanh nghiệp chưa điền hồ sơ, như mọi chỗ khác trong cổng này. */
  companyName: string | null;
  planCode: string;
  planName: string | null;
  postQuota: number | null;
  featuredQuota: number | null;
  interviewMinutes: number | null;
  postVisibleDays: number | null;
  listingPriority: number | null;
  badgeLabel: string | null;
  months: number;
  startsAt: string;
  endsAt: string;
  status: SubscriptionStatus;
  amountPaid: number;
  creditApplied: number;
  lastPaymentOrderId: number | null;
  /** Được tặng chứ không phải mua — tức là qua `POST /grant`. */
  granted: boolean;
  replacedById: number | null;
  note: string | null;
  createdAt: string;
}

/** Một hạn mức: giới hạn, đã dùng, còn lại, đang giữ. */
export interface Quota {
  /** null = không giới hạn. */
  limit: number | null;
  used: number;
  remaining: number | null;
  reserved: number;
}

/** Gói đang dùng của một doanh nghiệp, kèm ba hạn mức. */
export interface SubscriptionOverview {
  companyId: number;
  companyName: string | null;
  subscriptionId: number | null;
  planCode: string | null;
  planName: string | null;
  free: boolean;
  badgeLabel: string | null;
  listingPriority: number | null;
  postVisibleDays: number | null;
  featuredDays: number | null;
  startsAt: string | null;
  endsAt: string | null;
  cycleStart: string | null;
  cycleEnd: string | null;
  posts: Quota | null;
  featured: Quota | null;
  interviewMinutes: Quota | null;
}

/**
 * `GET admin/subscriptions/companies/{companyId}` — gói hiện tại và lịch sử.
 *
 * `current` có thể NULL khi doanh nghiệp chưa từng mua gói nào. Dựng màn hình
 * dựa vào `current` mà không kiểm null là màn trắng trơn với HTTP 200 — đúng
 * kiểu lỗi đã xảy ra ở hồ sơ doanh nghiệp.
 */
export interface CompanySubscriptionDetail {
  current: SubscriptionOverview | null;
  history: CompanySubscription[] | null;
}

/**
 * Body của `POST admin/subscriptions/grant` — tặng hoặc gia hạn gói.
 *
 * Cả bốn trường BẮT BUỘC, và `reason` được ghi vào nhật ký kiểm toán (spec:
 * "Free grant / extension / upgrade with a mandatory reason (audited)"). Đây là
 * lệnh cho không, không qua thanh toán, nên lý do là thứ duy nhất giải thích
 * được về sau tại sao một doanh nghiệp có gói mà chưa trả tiền.
 */
/**
 * Độ dài tối thiểu của lý do tặng gói — KIỂM CHỨNG bằng lệnh gọi thật, spec
 * KHÔNG ghi: gửi lý do ngắn thì backend trả "Tặng / gia hạn gói thủ công cần
 * lý do (ít nhất 10 ký tự)". Chỉ kiểm "không rỗng" là để lọt một lượt 400.
 */
export const GRANT_REASON_MIN = 10;

export interface GrantForm {
  companyId: number;
  planCode: string;
  months: number;
  reason: string;
}

export const SUBSCRIPTION_PAGE_SIZE = 20;

/** Đổi trạng thái đăng ký sang mã màu của chấm. */
export function subscriptionTone(status: string): 'wait' | 'done' | 'deny' | 'off' {
  switch (status) {
    case 'ACTIVE':
      return 'done';
    case 'EXPIRED':
      return 'deny';
    case 'REPLACED':
      return 'off';
    default:
      return 'off';
  }
}

/**
 * Hạn mức thành chữ. KHÔNG trả về "0" cho null.
 *
 * Trả về null khi không giới hạn, để màn hình tự chọn chữ cần dùng — trộn khoá
 * dịch vào model thì model phải biết i18n.
 */
export function quotaLimit(value: number | null | undefined): number | null {
  return value === null || value === undefined ? null : value;
}

/**
 * Một hạn mức đã dùng tới đâu, theo phần trăm, để vẽ thanh.
 *
 * Trả null khi không giới hạn: không có mẫu số thì không có phần trăm, và vẽ
 * thanh đầy hay rỗng đều là bịa.
 */
export function quotaPercent(quota: Quota | null | undefined): number | null {
  if (!quota || quota.limit === null || quota.limit === undefined || quota.limit <= 0) {
    return null;
  }
  return Math.min(100, Math.round((quota.used / quota.limit) * 100));
}
