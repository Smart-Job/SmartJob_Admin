// Trang tổng quan: năm request song song, query đúng theo từng chế độ, lỗi
// từng nhóm không lan sang nhóm khác, ô nào thì biểu đồ vẽ chuỗi của ô đó.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, TestRequest, provideHttpClientTesting} from '@angular/common/http/testing';
import {NgZone} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {By} from '@angular/platform-browser';
import {Router, provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {shiftDay, todayVn} from '../../../Models/dashboard';
import {TrendChartComponent} from '../../Share/trend-chart/trend-chart.component';
import {DashboardComponent} from './dashboard.component';

const GROUPS = ['accounts', 'companies', 'posts', 'applications'] as const;
const isDash = (name: string) => (url: string) => url.endsWith('/admin/dashboard/' + name);
const isStats = (url: string) => url.endsWith('/admin/payments/stats');
/** Điều hướng do component gây ra phải chạy trong zone, không thì Router cảnh báo. */
const inZone = (fn: () => void) => TestBed.inject(NgZone).run(fn);

const ok = (data: unknown) => ({success: true, statusCode: 200, message: '', data});
const period = {from: '2026-10-11', to: '2026-11-09', zoneId: 'Asia/Ho_Chi_Minh', groupBy: 'DAY'};
const point = (count: number) => [{bucketStart: '2026-11-01', bucketEndExclusive: '2026-11-02', count}];

const DATA: Record<string, unknown> = {
  accounts: {
    generatedAt: '2026-11-09T03:00:00Z', period, series: point(4),
    summary: {total: 0, byRole: {ADMIN: 0}, locked: 0, emailUnverified: 0, newInPeriod: 0,
      newByRole: {ADMIN: 0, EMPLOYER: 0, JOB_SEEKER: 0}}
  },
  companies: {
    generatedAt: '2026-11-09T03:00:00Z', period, series: point(1),
    summary: {total: 5, byVerificationStatus: {}, newInPeriod: 1, pendingVerificationRequests: 2,
      oldestPendingRequests: []}
  },
  posts: {
    generatedAt: '2026-11-09T03:00:00Z', period, series: point(7),
    summary: {total: 9, byStatus: {}, newInPeriod: 7, visibleNow: 3, byModerationStatus: {}, pendingReview: 0,
      oldestPendingByCreatedAt: [], publicationHeld: 0, legacyRejectionHeld: 0, visibleHighRiskNow: 1}
  },
  applications: {
    generatedAt: '2026-11-09T03:00:00Z', period, series: point(11),
    summary: {total: 20, currentByStatus: {}, newInPeriod: 11, cohortByStatus: {}}
  },
  payments: {
    label: 'Doanh thu sandbox mô phỏng', revenueVnd: 1500000, ordersNeedingAttentionNow: 0,
    planPerformance: [], revenueSeries: point(1500000)
  }
};

describe('DashboardComponent', () => {

  let fixture: ComponentFixture<DashboardComponent>;
  let component: DashboardComponent;
  let http: HttpTestingController;

  /** Năm request đang mở, theo tên nhóm. */
  function pending(): Record<string, TestRequest> {
    const out: Record<string, TestRequest> = {};
    for (const g of GROUPS) {
      out[g] = http.expectOne(r => isDash(g)(r.url));
    }
    out['payments'] = http.expectOne(r => isStats(r.url));
    return out;
  }

  function flushAll(requests = pending(), except: string[] = []): void {
    for (const [name, request] of Object.entries(requests)) {
      if (!except.includes(name)) {
        request.flush(ok(DATA[name]));
      }
    }
    fixture.detectChanges();
  }

  const keys = (request: TestRequest) => request.request.params.keys().sort();

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DashboardComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
  });

  function create(): void {
    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  it('lần tải mặc định: cả năm request chỉ gửi groupBy=DAY', () => {
    create();
    const requests = pending();
    for (const request of Object.values(requests)) {
      expect(keys(request)).toEqual(['groupBy']);
      expect(request.request.params.get('groupBy')).toBe('DAY');
    }
    flushAll(requests);
  });

  it('mốc 7 ngày: dashboard gửi from/to, thanh toán gửi dateFrom/dateTo — không bao giờ trộn', () => {
    create();
    flushAll();

    inZone(() => component.onFilter({preset: '7', from: '', to: '', groupBy: 'DAY'}));
    const requests = pending();
    const today = todayVn();
    for (const g of GROUPS) {
      expect(keys(requests[g])).toEqual(['from', 'groupBy', 'to']);
      expect(requests[g].request.params.get('from')).toBe(shiftDay(today, -6));
      expect(requests[g].request.params.get('to')).toBe(today);
    }
    expect(keys(requests['payments'])).toEqual(['dateFrom', 'dateTo', 'groupBy']);
    expect(requests['payments'].request.params.get('dateFrom')).toBe(shiftDay(today, -6));
    flushAll(requests);
  });

  it('khoảng tự chọn: năm request cùng một khoảng; xoá bộ lọc thì bỏ hẳn ngày, giữ groupBy=DAY', () => {
    create();
    flushAll();

    inZone(() => component.onFilter({preset: null, from: '2026-11-01', to: '2026-11-07', groupBy: 'DAY'}));
    let requests = pending();
    for (const g of GROUPS) {
      expect(requests[g].request.params.get('from')).toBe('2026-11-01');
      expect(requests[g].request.params.get('to')).toBe('2026-11-07');
    }
    expect(requests['payments'].request.params.get('dateFrom')).toBe('2026-11-01');
    expect(requests['payments'].request.params.get('dateTo')).toBe('2026-11-07');
    expect(requests['payments'].request.params.has('from')).toBeFalse();
    expect(requests['payments'].request.params.has('to')).toBeFalse();
    flushAll(requests);

    inZone(() => component.onFilter({preset: '30', from: '', to: '', groupBy: 'DAY'}));
    requests = pending();
    for (const request of Object.values(requests)) {
      expect(keys(request)).toEqual(['groupBy']);
      expect(request.request.params.get('groupBy')).toBe('DAY');
    }
    flushAll(requests);
  });

  it('khoảng tự chọn đọc từ địa chỉ, gộp theo tháng', async () => {
    const to = todayVn();
    const from = shiftDay(to, -40);
    await TestBed.inject(NgZone).run(() => TestBed.inject(Router).navigateByUrl(`/?from=${from}&to=${to}&groupBy=MONTH`));
    create();

    const requests = pending();
    expect(requests['accounts'].request.params.get('from')).toBe(from);
    expect(requests['accounts'].request.params.get('to')).toBe(to);
    expect(requests['accounts'].request.params.get('groupBy')).toBe('MONTH');
    expect(requests['payments'].request.params.get('dateFrom')).toBe(from);
    expect(requests['payments'].request.params.get('dateTo')).toBe(to);
    expect(requests['payments'].request.params.has('from')).toBeFalse();
    flushAll(requests);
  });

  it('địa chỉ hỏng (quá hôm nay) thì lùi về mặc định, chỉ gửi groupBy', async () => {
    const future = shiftDay(todayVn(), 3);
    await TestBed.inject(NgZone).run(() => TestBed.inject(Router).navigateByUrl(`/?from=2026-01-01&to=${future}`));
    create();
    const requests = pending();
    expect(keys(requests['posts'])).toEqual(['groupBy']);
    flushAll(requests);
  });

  it('đổi bộ lọc thì ghi lên địa chỉ; về mặc định thì địa chỉ trống', async () => {
    create();
    flushAll();
    const router = TestBed.inject(Router);

    inZone(() => component.onFilter({preset: 'month', from: '', to: '', groupBy: 'MONTH'}));
    await fixture.whenStable();
    expect(router.url).toBe('/?range=month&groupBy=MONTH');
    flushAll();

    inZone(() => component.onFilter({preset: '30', from: '', to: '', groupBy: 'DAY'}));
    await fixture.whenStable();
    expect(router.url).toBe('/');
    flushAll();
  });

  it('đổi bộ lọc nhanh: request cũ bị huỷ, kết quả cũ không đè lên', () => {
    create();
    const first = pending();

    inZone(() => component.onFilter({preset: '7', from: '', to: '', groupBy: 'DAY'}));
    expect(Object.values(first).every(r => r.cancelled)).toBeTrue();

    flushAll();
    expect(component.groups.accounts.status).toBe('ready');
  });

  it('403 của thanh toán chỉ làm trống ô doanh thu, hàng đơn và bảng gói', () => {
    create();
    const requests = pending();
    requests['payments'].flush({message: 'Forbidden'}, {status: 403, statusText: 'Forbidden'});
    flushAll(requests, ['payments']);

    expect(component.groups.payments.status).toBe('denied');
    expect(component.groups.accounts.status).toBe('ready');

    const el: HTMLElement = fixture.nativeElement;
    const tile = (m: string) => el.querySelector(`.kpi[data-metric="${m}"]`) as HTMLElement;
    expect(tile('revenue').textContent).toContain('dash.state.denied');
    expect(tile('accounts').textContent).not.toContain('dash.state.denied');
    expect(tile('posts').querySelector('.kpi-val')?.textContent?.trim()).toBe('7');

    const ordersRow = el.querySelector('app-pending-work [data-key="payments"]') as HTMLElement;
    expect(ordersRow.textContent).toContain('dash.state.denied');
    expect(ordersRow.querySelector('a.row-open')).toBeNull();
    const postsRow = el.querySelector('app-pending-work [data-key="posts"]') as HTMLElement;
    expect(postsRow.querySelector('a.row-open')).not.toBeNull();

    expect(el.querySelector('app-plan-table')?.textContent).toContain('dash.state.denied');
    expect(el.querySelector('[role="alert"]')).toBeNull();
  });

  it('lỗi 500 của một nhóm hiện ở đúng ô đó, Thử lại chỉ gọi lại nhóm đó', () => {
    create();
    const requests = pending();
    requests['applications'].flush({message: 'Lỗi máy chủ'}, {status: 500, statusText: 'Server Error'});
    flushAll(requests, ['applications']);

    expect(component.groups.applications).toEqual(jasmine.objectContaining({status: 'failed', message: 'Lỗi máy chủ'}));
    component.retry('applications');
    http.expectOne(r => isDash('applications')(r.url)).flush(ok(DATA['applications']));
    http.expectNone(r => isDash('accounts')(r.url));
    expect(component.groups.applications.status).toBe('ready');
  });

  it('số 0 là số thật: ô tài khoản hiện 0, không phải gạch ngang', () => {
    create();
    flushAll();
    const tile = fixture.nativeElement.querySelector('.kpi[data-metric="accounts"]') as HTMLElement;
    expect(tile.querySelector('.kpi-val')?.textContent?.trim()).toBe('0');
    expect(tile.getAttribute('aria-pressed')).toBe('true');
  });

  it('bấm ô thì biểu đồ đổi chuỗi; doanh thu dùng revenueSeries và định dạng tiền', () => {
    create();
    flushAll();
    const chart = () => fixture.debugElement.query(By.directive(TrendChartComponent)).componentInstance as TrendChartComponent;
    const click = (m: string) => {
      (fixture.nativeElement.querySelector(`.kpi[data-metric="${m}"]`) as HTMLButtonElement).click();
      fixture.detectChanges();
    };

    expect(chart().points[0].count).toBe(4);
    expect(chart().money).toBeFalse();

    click('revenue');
    expect(chart().points[0].count).toBe(1500000);
    expect(chart().money).toBeTrue();
    expect(chart().fmt(1500000).replace(/\s/g, ' ')).toBe('1.500.000 ₫');
    const revenueTile = fixture.nativeElement.querySelector('.kpi[data-metric="revenue"]') as HTMLElement;
    expect(revenueTile.getAttribute('aria-pressed')).toBe('true');
    expect(revenueTile.textContent).toContain('Doanh thu sandbox mô phỏng');
    expect(revenueTile.querySelector('.kpi-val')?.textContent?.replace(/\s/g, ' ').trim()).toBe('1.500.000 ₫');

    click('posts');
    expect(chart().points[0].count).toBe(7);
    expect(chart().money).toBeFalse();

    click('applications');
    expect(chart().points[0].count).toBe(11);

    click('companies');
    expect(chart().points[0].count).toBe(1);
  });

  it('ô tài khoản gắn nhãn "Hiện tại", các ô phát sinh gắn "Trong khoảng đã chọn"', () => {
    create();
    flushAll();
    const scope = (m: string) =>
      (fixture.nativeElement.querySelector('.kpi[data-metric="' + m + '"] .kpi-scope') as HTMLElement).textContent?.trim();
    expect(scope('accounts')).toBe('dash.scope.now');
    for (const m of ['companies', 'posts', 'applications', 'revenue']) {
      expect(scope(m)).toBe('dash.scope.period');
    }
  });
});
