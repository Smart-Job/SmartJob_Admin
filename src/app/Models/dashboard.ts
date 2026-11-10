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
  /** Tin đang bị giữ không cho công khai (HIDDEN + REJECTED). */
  publicationHeld: number;
  legacyRejectionHeld: number;
  /**
   * Tin ĐANG CÔNG KHAI có kết quả AI COMPLETED và riskLevel HIGH, đếm tại lúc
   * gọi — không theo kỳ. Danh sách tương ứng: `POST admin/posts/search` với
   * `visibleHighRiskOnly: true`.
   */
  visibleHighRiskNow: number;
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

export type GroupBy = 'DAY' | 'MONTH';

/**
 * Query dùng chung cho cả năm request của trang tổng quan.
 *
 * `from`/`to` là NGÀY LỊCH `yyyy-MM-dd`, tính đủ cả hai đầu. Bỏ trống cả hai
 * thì backend tự lấy 30 ngày gần nhất theo giờ Việt Nam — đó là lần tải mặc
 * định, chỉ gửi `groupBy`. Bốn API dashboard đặt tên `from/to`; API thanh toán
 * đặt tên `dateFrom/dateTo` (đổi tên ở PaymentService, không ở đây).
 */
export interface DashboardQuery {
  /** Sai định dạng hoặc chuỗi rỗng thì backend trả 400 `Invalid format`. */
  from?: string;
  to?: string;
  groupBy: GroupBy;
}

/**
 * Các mốc nhanh bày ra cho người dùng chọn, tính theo NGÀY VIỆT NAM:
 * hôm nay; 7 ngày = hôm nay - 6 tới hôm nay; 30 ngày = hôm nay - 29 tới hôm
 * nay; tháng này = ngày 1 của tháng tới hôm nay. 30 ngày là mốc backend tự chọn.
 */
export const RANGE_PRESETS = ['today', '7', '30', 'month'] as const;
export type RangePreset = typeof RANGE_PRESETS[number];
export const DEFAULT_PRESET: RangePreset = '30';
/** Trần của backend: `DAYS.between(from, to) >= 366` là 400, tức tối đa 366 ngày tính cả hai đầu. */
export const MAX_RANGE_DAYS = 366;

/** Múi giờ backend dùng để cắt ngày. */
export const DASH_ZONE = 'Asia/Ho_Chi_Minh';

/**
 * Hôm nay theo giờ Việt Nam, `yyyy-MM-dd`.
 *
 * Không lấy theo giờ máy: backend chặn "tới" vượt hôm nay THEO GIỜ VIỆT NAM, nên
 * máy đặt múi khác mà dùng giờ máy thì có lúc chọn được ngày backend trả 400.
 * Định dạng en-CA cho đúng dạng `yyyy-MM-dd`.
 */
export function todayVn(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: DASH_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(now);
}

/**
 * Cộng/trừ ngày trên chuỗi lịch, tính bằng UTC để không vướng giờ mùa hè.
 * Ghép lại bằng tay từ các phần UTC, không cắt chuỗi `toISOString()`.
 */
export function shiftDay(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + delta));
  const pad = (n: number) => String(n).padStart(2, '0');
  return String(t.getUTCFullYear()).padStart(4, '0') + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate());
}

/** Số ngày từ `from` tới `to`, TÍNH CẢ HAI ĐẦU. */
export function inclusiveDays(from: string, to: string): number {
  const utc = (day: string) => {
    const [y, m, d] = day.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(to) - utc(from)) / 86400000) + 1;
}

/** Mốc nhanh -> khoảng ngày lịch, kết thúc ở hôm nay giờ Việt Nam. */
export function rangeOf(preset: RangePreset, today: string = todayVn()): {from: string; to: string} {
  switch (preset) {
    case 'today':
      return {from: today, to: today};
    case '7':
      return {from: shiftDay(today, -6), to: today};
    case '30':
      return {from: shiftDay(today, -29), to: today};
    case 'month':
      return {from: today.slice(0, 8) + '01', to: today};
  }
}

/** `yyyy-MM-dd` -> `dd/MM/yyyy` để hiện, cắt chuỗi lịch chứ không qua Date. */
export function viDay(day: string | null | undefined): string {
  return isCalendarDay(day) ? day.slice(8, 10) + '/' + day.slice(5, 7) + '/' + day.slice(0, 4) : '';
}

/** Chuỗi đúng dạng `yyyy-MM-dd` VÀ là một ngày có thật (loại 2026-02-30). */
export function isCalendarDay(value: string | null | undefined): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && shiftDay(value, 0) === value;
}

/**
 * Kiểm khoảng ngày tự chọn TRƯỚC khi gửi, theo đúng luật của backend
 * (DashboardPeriod.resolve) — để người dùng thấy lý do ngay thay vì một 400.
 * Trả khoá i18n của lỗi, hoặc null nếu hợp lệ.
 */
export function rangeError(from: string, to: string, today: string = todayVn()): string | null {
  if (!from || !to) {
    return 'dash.range.required';
  }
  if (!isCalendarDay(from) || !isCalendarDay(to)) {
    return 'dash.range.invalid';
  }
  if (from > to) {
    return 'dash.range.reversed';
  }
  if (to > today) {
    return 'dash.range.future';
  }
  if (inclusiveDays(from, to) > MAX_RANGE_DAYS) {
    return 'dash.range.tooLong';
  }
  return null;
}

/**
 * Bộ lọc của trang. `preset` có giá trị là đang dùng mốc nhanh; null là khoảng
 * tự chọn trong `from`/`to`.
 */
export interface DashFilter {
  preset: RangePreset | null;
  from: string;
  to: string;
  groupBy: GroupBy;
}

/** Cũng là trạng thái "đã xoá bộ lọc": không gửi ngày, chỉ `groupBy=DAY`. */
export const DEFAULT_FILTER: DashFilter = {preset: DEFAULT_PRESET, from: '', to: '', groupBy: 'DAY'};

/**
 * Bộ lọc -> query. Mốc 30 ngày là đúng mốc backend tự chọn nên KHÔNG gửi ngày:
 * để backend cắt theo giờ Việt Nam của chính nó, khỏi lệch khi đồng hồ máy sai.
 * Ngày trống thì bỏ hẳn khoá, không bao giờ mang chuỗi rỗng/"null"/"undefined".
 */
export function queryOf(filter: DashFilter, today: string = todayVn()): DashboardQuery {
  const query: DashboardQuery = {groupBy: filter.groupBy === 'MONTH' ? 'MONTH' : 'DAY'};
  if (filter.preset === DEFAULT_PRESET) {
    return query;
  }
  const range = filter.preset !== null ? rangeOf(filter.preset, today) : {from: filter.from, to: filter.to};
  const from = range.from?.trim();
  const to = range.to?.trim();
  if (from) {
    query.from = from;
  }
  if (to) {
    query.to = to;
  }
  return query;
}

/* ---------- Trạng thái riêng của từng nhóm ---------- */

/**
 * Năm request chạy song song và hỏng độc lập: Admin có thể có quyền xem tài
 * khoản mà không có quyền xem thanh toán. Mỗi nhóm giữ trạng thái riêng để một
 * nhóm 403 chỉ làm trống đúng ô/khối của nó.
 */
export type GroupStatus = 'loading' | 'ready' | 'denied' | 'failed';

export interface GroupState<T> {
  status: GroupStatus;
  data: T | null;
  /** Lời lỗi đã dịch, chỉ có khi `failed`. */
  message: string;
}

/** Giữ số cũ trong lúc tải lại để khung không nhảy; màn làm mờ chúng đi. */
export function loadingGroup<T>(previous?: GroupState<T>): GroupState<T> {
  return {status: 'loading', data: previous?.data ?? null, message: ''};
}

/** Năm ô tổng quan, cũng là năm chuỗi biểu đồ chọn được. */
export type Metric = 'accounts' | 'companies' | 'posts' | 'applications' | 'revenue';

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
