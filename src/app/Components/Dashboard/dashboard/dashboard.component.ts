// Trang tổng quan: /dashboard
//
// Bố cục: đầu trang (kèm lúc chốt số) → tab → thanh lọc gọn → năm ô tổng quan
// → MỘT biểu đồ lớn. Việc đang chờ, bảng hiệu quả gói và chi tiết theo trạng
// thái nằm ở ba tab còn lại.
//
// Năm request chạy song song — bốn `admin/dashboard/*` và `admin/payments/stats`
// ở chế độ ngày lịch. Mỗi request đòi một quyền khác nhau, nên mỗi nhóm giữ
// trạng thái riêng (GroupState): 403 của thanh toán chỉ làm trống ô doanh thu,
// hàng đơn cần xử lý và bảng gói — các khối còn lại vẫn hiện đủ. Số 0 là kết
// quả thống kê thành công, không phải "trống".
//
// Bộ lọc nằm trên địa chỉ (?range=today|7|month | ?from=&to=, ?groupBy=MONTH) để tải lại
// trang hay gửi link vẫn mở đúng khoảng. Lần tải mặc định để địa chỉ trống và
// chỉ gửi `groupBy=DAY`: backend tự chọn 30 ngày gần nhất theo giờ Việt Nam.

import {CommonModule} from '@angular/common';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Component, OnDestroy, OnInit} from '@angular/core';
import {ActivatedRoute, Params, Router} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {Observable, Subscription} from 'rxjs';
import {
  AccountsStats,
  ApplicationsStats,
  CompaniesStats,
  DEFAULT_FILTER,
  DashFilter,
  DashboardQuery,
  GroupState,
  Metric,
  PostsStats,
  RANGE_PRESETS,
  RangePreset,
  SeriesPoint,
  isCalendarDay,
  loadingGroup,
  queryOf,
  rangeError
} from '../../../Models/dashboard';
import {PaymentStats, vnd} from '../../../Models/payment';
import {ResponseBackend} from '../../../Models/response';
import {DashboardService} from '../../../Services/dashboardService';
import {PaymentService} from '../../../Services/paymentService';
import {MenuComponent} from '../../Share/menu/menu.component';
import {ViewTab, ViewTabsComponent} from '../../Share/view-tabs/view-tabs.component';
import {TrendChartComponent} from '../../Share/trend-chart/trend-chart.component';
import {DashBreakdownComponent} from '../dash-breakdown/dash-breakdown.component';
import {DashFilterComponent} from '../dash-filter/dash-filter.component';
import {PendingWorkComponent} from '../pending-work/pending-work.component';
import {PlanTableComponent} from '../plan-table/plan-table.component';
import {DisplayDatePipe} from '../../../Pipes/display-date.pipe';

export interface DashGroups {
  accounts: GroupState<AccountsStats>;
  companies: GroupState<CompaniesStats>;
  posts: GroupState<PostsStats>;
  applications: GroupState<ApplicationsStats>;
  payments: GroupState<PaymentStats>;
}

export type GroupKey = keyof DashGroups;

const GROUP_KEYS: GroupKey[] = ['accounts', 'companies', 'posts', 'applications', 'payments'];

/** Ô nào lấy số từ request nào. */
const METRIC_GROUP: Record<Metric, GroupKey> = {
  accounts: 'accounts', companies: 'companies', posts: 'posts', applications: 'applications', revenue: 'payments'
};

/**
 * Nhãn phạm vi của con số lớn trên ô: "Hiện tại" là tổng/hàng đợi đếm lúc gọi,
 * không đổi khi lọc; "Trong khoảng đã chọn" là số phát sinh trong kỳ.
 */
const METRIC_SCOPE: Record<Metric, 'now' | 'period'> = {
  accounts: 'now', companies: 'period', posts: 'period', applications: 'period', revenue: 'period'
};

/** Thứ tự vai trò ở dòng phụ của ô tài khoản: khách hàng trước, quản trị sau cùng. */
const NEW_ROLE_ORDER = ['JOB_SEEKER', 'EMPLOYER', 'ADMIN'];

/**
 * Các tab của trang, theo thứ tự hiện. Tab đầu là mặc định, không ghi lên địa chỉ.
 * Năm request vẫn nạp một lần cho cả trang; tab chỉ chia chỗ hiển thị.
 */
export const DASH_TABS = ['overview', 'pending', 'plans', 'details'] as const;
export type DashTab = typeof DASH_TABS[number];

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, TranslateModule, MenuComponent, TrendChartComponent,
    DashFilterComponent, PendingWorkComponent, PlanTableComponent, DashBreakdownComponent,
    ViewTabsComponent, DisplayDatePipe],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit, OnDestroy {
  readonly metrics: Metric[] = ['accounts', 'companies', 'posts', 'applications', 'revenue'];

  filter: DashFilter = {...DEFAULT_FILTER};
  groups: DashGroups = {
    accounts: loadingGroup(), companies: loadingGroup(), posts: loadingGroup(),
    applications: loadingGroup(), payments: loadingGroup()
  };
  /** Ô đang chọn = chuỗi đang vẽ trên biểu đồ duy nhất của trang. */
  metric: Metric = 'accounts';
  /** Tab đang mở, đọc từ `?tab=` để gửi link hay tải lại trang vẫn đúng chỗ. */
  tab: DashTab = 'overview';

  /**
   * Mỗi nhóm một bộ đếm: đổi bộ lọc nhanh thì kết quả về muộn của lần trước
   * bị bỏ, kể cả khi nó đã về tới trước lúc kịp huỷ request.
   */
  private tokens: Record<GroupKey, number> = {accounts: 0, companies: 0, posts: 0, applications: 0, payments: 0};
  private subs: Partial<Record<GroupKey, Subscription>> = {};
  /** Query của lần tải đang hiển thị — "Thử lại" một nhóm dùng lại đúng nó. */
  private query: DashboardQuery = {groupBy: 'DAY'};

  constructor(private http: HttpClient,
              private router: Router,
              private route: ActivatedRoute,
              private translate: TranslateService) {
  }

  dashboardService: DashboardService = new DashboardService(this.http);
  paymentService: PaymentService = new PaymentService(this.http);

  ngOnInit(): void {
    this.filter = this.readFilter(this.route.snapshot.queryParams);
    const wanted = String(this.route.snapshot.queryParams['tab'] ?? '');
    // Giá trị lạ trên địa chỉ thì về tab đầu, không để trang trống.
    this.tab = (DASH_TABS as readonly string[]).includes(wanted) ? wanted as DashTab : 'overview';
    this.load();
  }

  /* ---------- Tab ---------- */

  get tabs(): ViewTab[] {
    return DASH_TABS.map(key => ({
      key,
      label: this.translate.instant('dash.tabs.' + key),
      badge: key === 'pending' ? this.pendingTotal : null
    }));
  }

  /**
   * Tổng việc đang chờ, hiện thành số trên tab để không phải mở tab mới biết
   * có việc. Chỉ cộng các nhóm đã về; nhóm lỗi hay không có quyền thì bỏ qua.
   */
  get pendingTotal(): number {
    return (this.groups.companies.data?.summary?.pendingVerificationRequests ?? 0)
      + (this.groups.posts.data?.summary?.visibleHighRiskNow ?? 0)
      + (this.groups.payments.data?.ordersNeedingAttentionNow ?? 0);
  }

  setTab(key: string): void {
    this.tab = key as DashTab;
    this.writeFilter(this.filter);
  }

  ngOnDestroy(): void {
    for (const key of GROUP_KEYS) {
      this.subs[key]?.unsubscribe();
      this.tokens[key] += 1;
    }
  }

  /* ---------- Bộ lọc <-> địa chỉ ---------- */

  /**
   * Đọc bộ lọc từ địa chỉ. Địa chỉ người dùng sửa được, nên giá trị hỏng (sai
   * định dạng, vượt hôm nay, quá 366 ngày) thì lùi về mặc định thay vì để năm
   * request cùng nhận 400.
   */
  private readFilter(params: Params): DashFilter {
    const groupBy = params['groupBy'] === 'MONTH' ? 'MONTH' : 'DAY';
    const from = params['from'];
    const to = params['to'];
    if (isCalendarDay(from) && isCalendarDay(to) && !rangeError(from, to)) {
      return {preset: null, from, to, groupBy};
    }
    const preset = String(params['range'] ?? '') as RangePreset;
    if ((RANGE_PRESETS as readonly string[]).includes(preset)) {
      return {preset, from: '', to: '', groupBy};
    }
    return {...DEFAULT_FILTER, groupBy};
  }

  /** Mặc định thì để địa chỉ trống, cho link gọn và khớp "chỉ gửi groupBy". */
  private writeFilter(filter: DashFilter): void {
    const queryParams: Params = {};
    if (filter.preset === null) {
      queryParams['from'] = filter.from;
      queryParams['to'] = filter.to;
    } else if (filter.preset !== DEFAULT_FILTER.preset) {
      queryParams['range'] = filter.preset;
    }
    if (filter.groupBy !== 'DAY') {
      queryParams['groupBy'] = filter.groupBy;
    }
    // Địa chỉ dựng lại từ đầu mỗi lần, nên phải mang theo tab đang mở.
    if (this.tab !== DASH_TABS[0]) {
      queryParams['tab'] = this.tab;
    }
    // replaceUrl: đổi bộ lọc không phải một trang mới, nút Back nên rời trang.
    this.router.navigate([], {relativeTo: this.route, queryParams, replaceUrl: true});
  }

  onFilter(filter: DashFilter): void {
    this.filter = filter;
    this.writeFilter(filter);
    this.load();
  }

  /* ---------- Tải năm nhóm ---------- */

  load(): void {
    this.query = queryOf(this.filter);
    for (const key of GROUP_KEYS) {
      this.loadGroup(key);
    }
  }

  retry(key: GroupKey): void {
    this.loadGroup(key);
  }

  private request(key: GroupKey): Observable<ResponseBackend> {
    if (key === 'payments') {
      // Chế độ ngày lịch (dateFrom/dateTo/groupBy), KHÔNG phải stats(from,to)
      // mốc giờ của màn doanh thu — backend cấm trộn hai kiểu.
      return this.paymentService.dashboardStats(this.query);
    }
    return this.dashboardService[key](this.query);
  }

  private loadGroup(key: GroupKey): void {
    this.subs[key]?.unsubscribe();
    const token = ++this.tokens[key];
    this.setGroup(key, loadingGroup(this.groups[key] as GroupState<unknown>));

    this.subs[key] = this.request(key).subscribe({
      next: (response: ResponseBackend) => {
        if (token !== this.tokens[key]) {
          return;
        }
        this.setGroup(key, response.success && response.data
          ? {status: 'ready', data: response.data, message: ''}
          : {status: 'failed', data: null, message: response.message || this.translate.instant('dash.state.failed')});
      },
      error: (error: HttpErrorResponse) => {
        if (token !== this.tokens[key]) {
          return;
        }
        // Bỏ số cũ khi lỗi: số của khoảng trước đứng cạnh nhãn khoảng mới là nói sai.
        this.setGroup(key, error.status === 403
          ? {status: 'denied', data: null, message: ''}
          : {status: 'failed', data: null, message: this.errorText(error)});
      }
    });
  }

  private setGroup(key: GroupKey, state: GroupState<unknown>): void {
    // Thay cả object để input của component con nhận thay đổi.
    this.groups = {...this.groups, [key]: state};
  }

  private errorText(error: HttpErrorResponse): string {
    if (error.status === 0) {
      return this.translate.instant('common.networkError');
    }
    return error.error?.message || this.translate.instant('dash.state.failed');
  }

  /** Cả năm nhóm đều không có số: một dòng chung ở đầu trang. */
  get allFailed(): boolean {
    return GROUP_KEYS.every(key => this.groups[key].status === 'failed' || this.groups[key].status === 'denied')
      && GROUP_KEYS.some(key => this.groups[key].status === 'failed');
  }

  /* ---------- Năm ô và biểu đồ ---------- */

  stateOf(metric: Metric): GroupState<unknown> {
    return this.groups[METRIC_GROUP[metric]];
  }

  scopeOf(metric: Metric): 'now' | 'period' {
    return METRIC_SCOPE[metric];
  }

  selectMetric(metric: Metric): void {
    this.metric = metric;
  }

  /** Con số lớn của ô. null khi nhóm chưa có dữ liệu. */
  valueOf(metric: Metric): string | null {
    const g = this.groups;
    switch (metric) {
      case 'accounts':
        // Tổng có cả tài khoản ADMIN — nhãn ô nói rõ điều đó.
        return this.num(g.accounts.data?.summary?.total);
      case 'companies':
        return this.num(g.companies.data?.summary?.newInPeriod);
      case 'posts':
        return this.num(g.posts.data?.summary?.newInPeriod);
      case 'applications':
        return this.num(g.applications.data?.summary?.newInPeriod);
      case 'revenue':
        return g.payments.data ? vnd(g.payments.data.revenueVnd) : null;
    }
  }

  /** Dòng phụ của ô tài khoản: đăng ký mới trong kỳ, chia theo vai trò. */
  get newByRole(): {key: string; count: string}[] {
    const map = this.groups.accounts.data?.summary?.newByRole ?? {};
    return NEW_ROLE_ORDER.filter(role => role in map)
      .map(role => ({key: role, count: (map[role] ?? 0).toLocaleString('vi-VN')}));
  }

  /** Chuỗi của ô đang chọn. Tài khoản là ĐĂNG KÝ MỚI, doanh thu là ĐỒNG. */
  get series(): SeriesPoint[] {
    const g = this.groups;
    switch (this.metric) {
      case 'accounts':
        return g.accounts.data?.series ?? [];
      case 'companies':
        return g.companies.data?.series ?? [];
      case 'posts':
        return g.posts.data?.series ?? [];
      case 'applications':
        return g.applications.data?.series ?? [];
      case 'revenue':
        return g.payments.data?.revenueSeries ?? [];
    }
  }

  get chartState(): GroupState<unknown> {
    return this.stateOf(this.metric);
  }

  get chartGroupKey(): GroupKey {
    return METRIC_GROUP[this.metric];
  }

  num(value: number | null | undefined): string | null {
    return value === null || value === undefined ? null : value.toLocaleString('vi-VN');
  }

  /* ---------- Dấu thời gian ---------- */

  /** Khoảng backend thực sự đã dùng: lần tải mặc định FE không tự biết ngày. */
  get period(): {from: string; to: string; zoneId: string} | null {
    const g = this.groups;
    return g.accounts.data?.period ?? g.posts.data?.period ?? g.applications.data?.period
      ?? g.companies.data?.period ?? null;
  }

  /** Thời điểm backend chốt số, lấy từ bất cứ khối nào đã về. */
  get generatedAt(): string | null {
    const g = this.groups;
    return g.accounts.data?.generatedAt ?? g.companies.data?.generatedAt
      ?? g.posts.data?.generatedAt ?? g.applications.data?.generatedAt ?? null;
  }
}
