// Tab của trang tổng quan: mặc định "Tổng quan", ?tab= mở đúng tab và được giữ
// khi đổi bộ lọc, tab "Việc chờ" ẩn bộ lọc ngày và mang tổng số việc trên nhãn.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {NgZone} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {Router, provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {DashboardComponent} from './dashboard.component';

const ok = (data: unknown) => ({success: true, statusCode: 200, message: '', data});

describe('DashboardComponent — tab', () => {

  let fixture: ComponentFixture<DashboardComponent>;
  let http: HttpTestingController;
  let el: HTMLElement;
  const panel = (key: string) => el.querySelector('#dash-panel-' + key) as HTMLElement;

  async function open(url: string): Promise<void> {
    TestBed.configureTestingModule({
      imports: [DashboardComponent, TranslateModule.forRoot()],
      providers: [provideRouter([{path: '**', children: []}]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    await TestBed.inject(NgZone).run(() => TestBed.inject(Router).navigateByUrl(url));
    fixture = TestBed.createComponent(DashboardComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  }

  /** Trả lời đủ năm request, chỉ những số tab "Việc chờ" cần cộng. */
  function answer(): void {
    http.expectOne(r => r.url.endsWith('/admin/dashboard/companies'))
      .flush(ok({summary: {pendingVerificationRequests: 2, oldestPendingRequests: []}, series: []}));
    http.expectOne(r => r.url.endsWith('/admin/dashboard/posts'))
      .flush(ok({summary: {visibleHighRiskNow: 3}, series: []}));
    http.expectOne(r => r.url.endsWith('/admin/payments/stats'))
      .flush(ok({ordersNeedingAttentionNow: 1, planPerformance: [], revenueSeries: []}));
    http.expectOne(r => r.url.endsWith('/admin/dashboard/accounts')).flush(ok({summary: {}, series: []}));
    http.expectOne(r => r.url.endsWith('/admin/dashboard/applications')).flush(ok({summary: {}, series: []}));
    fixture.detectChanges();
  }

  it('mặc định mở tab Tổng quan, có bộ lọc ngày, các tab khác ẩn', async () => {
    await open('/');
    answer();
    expect(el.querySelectorAll('[role="tab"]').length).toBe(4);
    expect(panel('overview').hidden).toBeFalse();
    expect(panel('pending').hidden).toBeTrue();
    expect(el.querySelector('app-dash-filter')).not.toBeNull();
  });

  it('tab Việc chờ: ẩn bộ lọc ngày, nhãn tab mang tổng số việc', async () => {
    await open('/?tab=pending');
    answer();
    expect(panel('pending').hidden).toBeFalse();
    expect(el.querySelector('app-dash-filter')).toBeNull();
    expect(fixture.componentInstance.pendingTotal).toBe(6);
    expect(el.querySelector('#dash-tab-pending')!.textContent).toContain('6');
  });

  it('đổi bộ lọc vẫn giữ tab đang mở trên địa chỉ', async () => {
    await open('/?tab=plans');
    answer();
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    TestBed.inject(NgZone).run(() =>
      fixture.componentInstance.onFilter({preset: '7', from: '', to: '', groupBy: 'DAY'}));
    expect(navigate.calls.mostRecent().args[1]?.queryParams).toEqual({range: '7', tab: 'plans'});
  });

  it('tab lạ trên địa chỉ thì về Tổng quan', async () => {
    await open('/?tab=nope');
    answer();
    expect(fixture.componentInstance.tab).toBe('overview');
  });
});
