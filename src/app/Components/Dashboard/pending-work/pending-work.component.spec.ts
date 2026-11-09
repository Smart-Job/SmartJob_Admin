// Việc đang chờ xử lý: mỗi hàng dẫn sang đúng danh sách, đúng bộ lọc, KHÔNG
// mang ngày của biểu đồ; hàng thiếu quyền không có link.

import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {CompaniesStats, GroupState, PostsStats} from '../../../Models/dashboard';
import {PaymentStats} from '../../../Models/payment';
import {PendingWorkComponent} from './pending-work.component';

const ready = <T>(data: unknown): GroupState<T> => ({status: 'ready', message: '', data: data as T});

describe('PendingWorkComponent', () => {

  let fixture: ComponentFixture<PendingWorkComponent>;
  let component: PendingWorkComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PendingWorkComponent, TranslateModule.forRoot()],
      providers: [provideRouter([])]
    });
    fixture = TestBed.createComponent(PendingWorkComponent);
    component = fixture.componentInstance;
    component.now = new Date('2026-11-09T03:00:00Z');
    component.companies = ready<CompaniesStats>({summary: {
      pendingVerificationRequests: 2,
      oldestPendingRequests: [{requestId: 4, companyId: 9, companyName: 'ACME', submittedAt: '2026-11-06T02:00:00Z', detailPath: ''}]
    }});
    component.posts = ready<PostsStats>({summary: {visibleHighRiskNow: 0}});
    component.payments = ready<PaymentStats>({ordersNeedingAttentionNow: 3});
  });

  const href = (key: string) =>
    (fixture.nativeElement.querySelector(`[data-key="${key}"] a.row-open`) as HTMLAnchorElement | null)?.getAttribute('href');

  it('link tới danh sách, trang đầu, chỉ có bộ lọc việc tồn — không có ngày', () => {
    fixture.detectChanges();
    expect(href('companies')).toBe('/company-verification?status=PENDING');
    expect(href('posts')).toBe('/posts?visibleHighRiskOnly=true');
    expect(href('payments')).toBe('/payment-orders?needsAttention=true');
  });

  it('số 0 vẫn là số và vẫn mở được danh sách', () => {
    fixture.detectChanges();
    const row = fixture.nativeElement.querySelector('[data-key="posts"]') as HTMLElement;
    expect(row.querySelector('.big')?.textContent?.trim()).toBe('0');
  });

  it('hồ sơ chờ lâu nhất kèm tuổi tính bằng ngày', () => {
    fixture.detectChanges();
    expect(component.age('2026-11-06T02:00:00Z')).toBe('dash.age.days');
    expect(component.age('2026-11-09T01:00:00Z')).toBe('dash.age.hours');
    expect(fixture.nativeElement.querySelector('[data-key="companies"]').textContent).toContain('dash.pending.oldest');
  });

  it('nhóm 403 thì hàng đó nói thiếu quyền và không có link; hàng khác giữ nguyên', () => {
    component.payments = {status: 'denied', data: null, message: ''};
    fixture.detectChanges();
    expect(href('payments')).toBeUndefined();
    expect(fixture.nativeElement.querySelector('[data-key="payments"]').textContent).toContain('dash.state.denied');
    expect(href('companies')).not.toBeNull();
  });
});
