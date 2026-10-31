// Số liệu tổng quan cho trang đầu của quản trị.
//
// Bốn endpoint `GET admin/dashboard/{accounts|companies|posts|applications}`
// dùng CHUNG một khung: `{generatedAt, period, summary, series}`. Chỉ `summary`
// khác nhau. Mọi shape ở đây đã đối chiếu với phản hồi thật.

/** Khoảng thời gian backend đã dùng để tính, kèm múi giờ nó quy chiếu. */
export interface DashboardPeriod {
  from: string;
  to: string;
  /** Backend tính theo `Asia/Ho_Chi_Minh`, không phải UTC. */
  zoneId: string;
  groupBy: 'DAY' | 'MONTH';
  fromInclusive: string;
  toExclusive: string;
}

/** Một cột của chuỗi thời gian. Mốc cuối là KHÔNG bao gồm. */
export interface SeriesPoint {
  bucketStart: string;
  bucketEndExclusive: string;
  count: number;
}

interface DashboardBase<S> {
  generatedAt: string;
  period: DashboardPeriod;
  summary: S;
  series: SeriesPoint[];
}

/** Map mã -> số lượng. Backend khai là object nên phải đọc động. */
export type Tally = Record<string, number>;

export interface AccountsSummary {
  total: number;
  /** ADMIN | EMPLOYER | JOB_SEEKER */
  byRole: Tally;
  locked: number;
  emailUnverified: number;
  newInPeriod: number;
  newByRole: Tally;
}

/** Một hồ sơ xác minh đang chờ lâu nhất. */
export interface PendingRequestRow {
  requestId: number;
  companyId: number;
  companyName: string | null;
  submittedAt: string;
  /** Đường API, KHÔNG phải route của app. Chỉ dùng id để tự dựng routerLink. */
  detailPath: string;
}

export interface CompaniesSummary {
  total: number;
  /** NOT_SUBMITTED | PENDING | VERIFIED | REJECTED */
  byVerificationStatus: Tally;
  newInPeriod: number;
  pendingVerificationRequests: number;
  oldestPendingRequests: PendingRequestRow[];
}

/** Một tin chờ kiểm duyệt lâu nhất. */
export interface PendingPostRow {
  postId: number;
  title: string;
  companyId: number;
  companyName: string | null;
  createdAt: string;
  detailPath: string;
}

export interface PostsSummary {
  total: number;
  /** DRAFT | ACTIVE | CLOSED | EXPIRED */
  byStatus: Tally;
  newInPeriod: number;
  visibleNow: number;
  /** NOT_SUBMITTED | PENDING | APPROVED | REJECTED | HIDDEN */
  byModerationStatus: Tally;
  pendingReview: number;
  oldestPendingByCreatedAt: PendingPostRow[];
}

export interface ApplicationsSummary {
  total: number;
  /**
   * Trạng thái HIỆN TẠI của mọi đơn.
   *
   * Khác `cohortByStatus` — xem ghi chú ở dưới. Hai trường này rất dễ nhầm.
   */
  currentByStatus: Tally;
  newInPeriod: number;
  /**
   * Trạng thái hiện tại của riêng NHÓM đơn được tạo trong kỳ đang xem.
   *
   * Khi kỳ xem phủ hết lịch sử thì hai map trùng nhau, nên đừng lấy việc chúng
   * bằng nhau làm bằng chứng là đọc đúng trường.
   */
  cohortByStatus: Tally;
}

export type AccountsStats = DashboardBase<AccountsSummary>;
export type CompaniesStats = DashboardBase<CompaniesSummary>;
export type PostsStats = DashboardBase<PostsSummary>;
export type ApplicationsStats = DashboardBase<ApplicationsSummary>;

/** Query dùng chung cho cả bốn endpoint. */
export interface DashboardQuery {
  /** `yyyy-MM-dd`. Sai định dạng thì backend trả 400 `Invalid format`. */
  from: string;
  to: string;
  groupBy: 'DAY' | 'MONTH';
}

/** Các mốc thời gian bày ra cho người dùng chọn. */
export const RANGE_PRESETS = [7, 30, 90] as const;
export type RangeDays = typeof RANGE_PRESETS[number];

/** Ngày hôm nay và N ngày trước, định dạng `yyyy-MM-dd` theo giờ địa phương. */
export function rangeOf(days: number): {from: string; to: string} {
  const fmt = (d: Date) => [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0')
  ].join('-');

  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - (days - 1));
  return {from: fmt(from), to: fmt(to)};
}

/**
 * Đổi map mã -> số thành danh sách có thứ tự ổn định.
 *
 * `order` đặt trước những mã đã biết để cột không nhảy chỗ giữa hai lần tải;
 * mã lạ backend thêm sau này vẫn hiện, xếp ở cuối.
 */
export function tallyRows(tally: Tally | null | undefined,
                          order: string[]): {key: string; count: number}[] {
  const map = tally && typeof tally === 'object' ? tally : {};
  const known = order.filter(k => k in map).map(k => ({key: k, count: map[k] ?? 0}));
  const extra = Object.keys(map).filter(k => !order.includes(k))
    .map(k => ({key: k, count: map[k] ?? 0}));
  return [...known, ...extra];
}
