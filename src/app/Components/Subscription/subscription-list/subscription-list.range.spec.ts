// Đăng ký gói và phút gọi: khoảng ngày tạo đi vào body của hai API search
// (To LOẠI TRỪ, ISO kèm múi giờ); ô trống thì không gửi; khoảng ngược thì chặn.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, TestRequest, provideHttpClientTesting} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {CallBillingComponent} from '../../Payment/call-billing/call-billing.component';
import {SubscriptionListComponent} from './subscription-list.component';

const empty = {success: true, statusCode: 200, message: '', data: {items: [], page: 0, totalPages: 0, totalItems: 0}};

const screens = [
  {name: 'SubscriptionListComponent', type: SubscriptionListComponent, url: '/admin/subscriptions/search'},
  {name: 'CallBillingComponent', type: CallBillingComponent, url: '/admin/payments/call-billings/search'}
];

for (const screen of screens) {
  describe(screen.name + ' — khoảng ngày tạo', () => {

    let http: HttpTestingController;
    let component: SubscriptionListComponent | CallBillingComponent;
    let host: HTMLElement;
    let detect: () => void;

    function next(): TestRequest {
      const request = http.expectOne(r => r.url.endsWith(screen.url));
      request.flush(empty);
      return request;
    }

    beforeEach(() => {
      TestBed.configureTestingModule({
        imports: [screen.type, TranslateModule.forRoot()],
        providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
      });
      http = TestBed.inject(HttpTestingController);
      const fixture = TestBed.createComponent<SubscriptionListComponent | CallBillingComponent>(screen.type);
      component = fixture.componentInstance;
      host = fixture.nativeElement;
      detect = () => fixture.detectChanges();
      detect();
      // Danh mục gói của màn đăng ký là phần phụ, không liên quan ở đây.
      http.match(r => r.url.endsWith('/admin/subscriptions/plans'));
    });

    it('ô trống thì không gửi; chọn khoảng thì gửi mốc có múi giờ, To là đầu ngày hôm sau', () => {
      expect('createdFrom' in next().request.body).toBeFalse();

      component.createdFrom = '2026-10-01';
      component.createdTo = '2026-10-31';
      component.onSearch();
      const body = next().request.body;

      expect(body.createdFrom).toMatch(/^2026-10-01T00:00:00[+-]\d{2}:\d{2}$/);
      expect(body.createdTo).toMatch(/^2026-11-01T00:00:00[+-]\d{2}:\d{2}$/);
      expect(body.page).toBe(0);
    });

    it('khoảng ngược thì không gọi backend và báo trên màn; Bỏ bộ lọc xoá khoảng', () => {
      next();
      component.createdFrom = '2026-11-09';
      component.createdTo = '2026-11-08';
      component.onSearch();
      detect();
      http.expectNone(r => r.url.endsWith(screen.url));
      expect(host.querySelector('.range-bad')).not.toBeNull();

      component.onClearFilters();
      expect('createdTo' in next().request.body).toBeFalse();
      expect(component.hasFilter).toBeFalse();
    });
  });
}
