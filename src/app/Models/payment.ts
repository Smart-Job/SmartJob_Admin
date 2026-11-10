// Đơn thanh toán, phút gọi, doanh thu và đối soát.
//
// ============================================================
// CHƯA KIỂM CHỨNG TRÊN DỮ LIỆU THẬT — xem ghi chú đầu Models/subscription.ts.
// Cả 7 endpoint của nhóm này cũng đòi `payment_admin_read` và cũng trả 403 với
// tài khoản đang có, kể cả lệnh đọc.
// ============================================================

import {SeriesPoint} from './dashboard';
import {PurchaseType} from './subscription';

/* ---------- Đơn thanh toán ---------- */

export type OrderStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'EXPIRED' | 'REVIEW_REQUIRED';

export const ORDER_STATUSES: OrderStatus[] =
  ['PENDING', 'SUCCESS', 'FAILED', 'EXPIRED', 'REVIEW_REQUIRED'];

export type Gateway = 'VNPAY' | 'MOCK';

export const GATEWAYS: Gateway[] = ['VNPAY', 'MOCK'];

/** Ai chốt đơn. `ADMIN` nghĩa là người trong cổng này tự chốt. */
export type CompletedBy = 'IPN' | 'QUERYDR' | 'RETURN' | 'MOCK' | 'ADMIN' | 'SYSTEM';

/**
 * Một lần cổng thanh toán nói chuyện với hệ thống, lưu thô.
 *
 * `payload` là chuỗi JSON THÔ, không phải object: hiện nguyên văn chứ đừng cố
 * bóc trường, vì mỗi `kind` một hình khác nhau.
 */
export interface GatewayLog {
  id: number;
  /** IPN | RETURN | QUERYDR | ... — spec không khai enum nên đừng khoá cứng. */
  kind: string | null;
  payload: string | null;
  signatureValid: boolean | null;
  resultCode: string | null;
  resultMessage: string | null;
  createdAt: string;
}

/** Query của `POST admin/payments/orders/search`. Trả vỏ PagedItems. */
export interface OrderSearch {
  page: number;
  size: number;
  status?: OrderStatus;
  gateway?: Gateway;
  code?: string;
  from?: string;
  to?: string;
  companyId?: number;
  /** Chỉ lấy đơn đang cần người xem lại. */
  reviewRequired?: boolean;
  /**
   * Hàng việc tồn của trang tổng quan, tính TẠI LÚC GỌI: đơn REVIEW_REQUIRED,
   * hoặc đơn SUCCESS mua gói mà chưa sinh `subscriptionId`. Rộng hơn
   * `reviewRequired` nên là một cờ riêng, không thay cho nó.
   */
  needsAttention?: boolean;
}

/**
 * Một đơn thanh toán. `GET admin/payments/orders/{code}` tra theo MÃ, không
 * phải id — đường dẫn nhận `code` dạng chuỗi.
 *
 * BỐN SỐ TIỀN, đừng lẫn: `listAmount` là giá niêm yết, `discountAmount` giảm
 * theo kỳ mua, `creditAmount` trừ từ phần chưa dùng của gói cũ, `amount` là số
 * khách thật sự phải trả. Chỉ `amount` mới là doanh thu.
 */
export interface PaymentOrder {
  id: number;
  code: string;
  companyId: number;
  /** CÓ THỂ NULL — doanh nghiệp chưa điền hồ sơ. */
  companyName: string | null;
  planCode: string | null;
  planName: string | null;
  months: number | null;
  purchaseType: PurchaseType | null;
  listAmount: number | null;
  discountAmount: number | null;
  creditAmount: number | null;
  /** Số phải trả. Đây mới là doanh thu. */
  amount: number;
  subscriptionId: number | null;
  gateway: Gateway | null;
  status: OrderStatus;
  /** Đường dẫn trả tiền. KHÔNG hiện cho quản trị bấm — đó là việc của khách. */
  paymentUrl: string | null;
  expiresAt: string | null;
  cancelRequestedAt: string | null;
  paidAt: string | null;
  finishedAt: string | null;
  bankCode: string | null;
  cardType: string | null;
  responseCode: string | null;
  transactionStatus: string | null;
  returnContext: Record<string, unknown> | null;
  createdAt: string;
  gatewayTxnNo: string | null;
  completedBy: CompletedBy | null;
  reviewRequiredAt: string | null;
  reviewReason: string | null;
  queryAttempts: number | null;
  lastQueriedAt: string | null;
  note: string | null;
  /** Chỉ `GET /{code}` trả về; danh sách thì không. */
  gatewayLogs: GatewayLog[] | null;
}

/* ---------- Phút gọi theo buổi phỏng vấn ---------- */

export type CallBillingStatus = 'RESERVED' | 'PENDING_SETTLEMENT' | 'SETTLED' | 'RELEASED';

export const CALL_BILLING_STATUSES: CallBillingStatus[] =
  ['RESERVED', 'PENDING_SETTLEMENT', 'SETTLED', 'RELEASED'];

/** Query của `POST admin/payments/call-billings/search`. Trả vỏ PagedItems. */
export interface CallBillingSearch {
  page: number;
  size: number;
  status?: CallBillingStatus;
  companyId?: number;
  /** Chỉ lấy buổi gọi quá hạn mức phút. */
  shortfallOnly?: boolean;
  /** Khoảng ngày tạo bản ghi phút gọi: From bao gồm, To LOẠI TRỪ, ISO có múi giờ. */
  createdFrom?: string;
  createdTo?: string;
}

/**
 * Phút gọi của một buổi phỏng vấn.
 *
 * `billedSeconds` là int64 còn `billedMinutes` là int32 — hai trường khác nhau
 * chứ không phải một trường hai đơn vị. `shortfallMinutes` là số phút vượt quá
 * hạn mức, tức phần doanh nghiệp dùng mà chưa có suất.
 *
 * Quyết toán thủ công dùng tới `interviewId`, KHÔNG phải `id`: đường dẫn là
 * `POST /call-billings/{interviewId}/settle`.
 */
export interface CallBilling {
  id: number;
  interviewId: number;
  companyId: number;
  status: CallBillingStatus;
  reservedMinutes: number | null;
  billedSeconds: number | null;
  billedMinutes: number | null;
  chargedMinutes: number | null;
  shortfallMinutes: number | null;
  settledAt: string | null;
  settleAttempts: number | null;
  /** Lý do lần quyết toán tự động gần nhất thất bại. */
  lastError: string | null;
  version: number;
  createdAt: string;
  lastModifiedAt: string | null;
}

/* ---------- Doanh thu ---------- */

export interface DailyRevenue {
  day: string;
  orders: number;
  revenue: number;
}

export interface PlanRevenue {
  planCode: string;
  purchaseType: string | null;
  orders: number;
  revenue: number;
  discount: number;
  credit: number;
}

export interface StatusCount {
  status: string;
  orders: number;
}

export interface PlanCompanies {
  planCode: string;
  companies: number;
}

export interface FeatureUsage {
  feature: string;
  uses: number;
  quantity: number;
}

/** Ảnh chụp hiện tại, không phụ thuộc khoảng thời gian đang chọn. */
export interface PaymentNow {
  paidCompanies: number;
  expiringIn7Days: number;
  reservedMinutes: number;
  featuredPosts: number;
  overQuotaInterviews: number;
}

/**
 * `GET admin/payments/stats?from=&to=`.
 *
 * `from` và `to` đều KHÔNG bắt buộc; không gửi thì backend tự chọn khoảng.
 * `label` là tên khoảng do backend đặt — hiện nguyên văn thay vì tự suy, vì
 * không có gì bảo đảm nó khớp với khoảng mình gửi lên.
 */
export interface PaymentStats {
  label: string | null;
  from: string | null;
  to: string | null;
  revenueByDay: DailyRevenue[] | null;
  revenueByPlan: PlanRevenue[] | null;
  ordersByStatus: StatusCount[] | null;
  companiesByPlan: PlanCompanies[] | null;
  usageByFeature: FeatureUsage[] | null;
  current: PaymentNow | null;
  /** Tổng tiền đơn SUCCESS theo `paidAt` trong khoảng, đơn vị đồng. */
  revenueVnd?: number;
  /** Số đơn cần người xem lại, tính tại lúc gọi — không theo khoảng. */
  ordersNeedingAttentionNow?: number;
  planPerformance?: PlanPerformance[] | null;
  /**
   * Chỉ có ở chế độ ngày lịch (`dateFrom/dateTo/groupBy`); chế độ mốc giờ cũ
   * trả null. Cùng hình với `series` của dashboard nhưng `count` là ĐỒNG.
   */
  revenueSeries?: SeriesPoint[] | null;
}

/**
 * Một dòng bảng hiệu quả gói. Gói trả phí đang bán có mặt kể cả khi chưa có
 * đơn; gói ngừng bán chỉ có mặt khi còn giao dịch trong kỳ hoặc còn công ty dùng.
 */
export interface PlanPerformance {
  /**
   * null hoặc thiếu ở dòng "Giao dịch chưa gắn gói": đơn SUCCESS không gắn gói
   * nào. Phải giữ dòng này để tổng doanh thu các dòng khớp ô doanh thu.
   */
  planCode?: string | null;
  planName: string | null;
  /** Đơn thành công trong kỳ. */
  successfulOrders: number;
  /** Tiền trong kỳ, đồng. */
  revenueVnd: number;
  /** Công ty còn hạn TẠI LÚC GỌI. Gói do Admin tặng cũng tính ở đây. */
  activeCompaniesNow: number;
}

/**
 * `GET admin/payments/reconciliation` — năm danh sách lệch, cộng một cờ sạch.
 *
 * Danh sách đầu là MẢNG CHUỖI (mã đơn), bốn danh sách sau là MẢNG SỐ (id). Đọc
 * lẫn nhau là hiện ra số thay vì mã.
 *
 * `clean` là của backend: tin nó thay vì tự cộng năm độ dài, vì nếu backend
 * thêm phép kiểm thứ sáu thì phép cộng tay sẽ bỏ sót.
 */
export interface PaymentReconciliation {
  /** Mã đơn đã SUCCESS mà không sinh ra đăng ký nào. */
  successOrdersWithoutSubscription: string[] | null;
  publicationsWithoutUsage: number[] | null;
  featuredWithoutUsage: number[] | null;
  minuteUsageMismatch: number[] | null;
  activeButExpired: number[] | null;
  clean: boolean;
}

export const PAYMENT_PAGE_SIZE = 20;

/** Đổi trạng thái đơn sang mã màu của chấm. */
export function orderTone(status: string): 'wait' | 'done' | 'deny' | 'off' {
  switch (status) {
    case 'SUCCESS':
      return 'done';
    case 'PENDING':
    case 'REVIEW_REQUIRED':
      return 'wait';
    case 'FAILED':
      return 'deny';
    default:
      // EXPIRED: hết hạn trả tiền, không phải lỗi.
      return 'off';
  }
}

/** Đổi trạng thái phút gọi sang mã màu của chấm. */
export function billingTone(status: string): 'wait' | 'done' | 'deny' | 'off' {
  switch (status) {
    case 'SETTLED':
      return 'done';
    case 'PENDING_SETTLEMENT':
      return 'wait';
    case 'RESERVED':
      return 'off';
    default:
      // RELEASED: đã nhả suất đã giữ.
      return 'off';
  }
}

/**
 * Tra lại cổng thanh toán CHỈ chạy với đơn đang chờ.
 *
 * Spec: "Runs QueryDR now for a PENDING order", và endpoint khai cả mã 409 —
 * gọi trên đơn đã chốt là xung đột trạng thái.
 */
export function canRequery(order: {status: string}): boolean {
  return order.status === 'PENDING';
}

/**
 * Quyết toán tay chỉ có nghĩa khi buổi gọi còn chưa chốt.
 *
 * Spec: "Uses current call duration when VideoSDK sync keeps failing" — tức là
 * đường chữa cháy cho khi đồng bộ tự động hỏng, nên chỉ mở cho hai trạng thái
 * chưa chốt. Đã chốt hoặc đã nhả thì không còn gì để quyết toán.
 */
export function canSettle(billing: {status: string}): boolean {
  return billing.status === 'PENDING_SETTLEMENT' || billing.status === 'RESERVED';
}

/** Số tiền thành chữ. Backend trả số nguyên đồng, không có phần lẻ. */
export function money(amount: number | null | undefined): string {
  return (amount ?? 0).toLocaleString('vi-VN');
}

/** Số tiền kèm ký hiệu đồng, theo cách viết vi-VN: "1.250.000 ₫". */
export function vnd(amount: number | null | undefined): string {
  return new Intl.NumberFormat('vi-VN', {style: 'currency', currency: 'VND', maximumFractionDigits: 0})
    .format(amount ?? 0);
}
