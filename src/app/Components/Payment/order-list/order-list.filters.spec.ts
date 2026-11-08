// Đơn thanh toán: lọc theo doanh nghiệp và khoảng ngày đi đúng vào body của
// `POST admin/payments/orders/search`; ô trống bị bỏ khỏi body.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, TestRequest, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {OrderListComponent} from './order-list.component';

const isOrders = (url: string) => url.endsWith('/admin/payments/orders/search');
const empty = {success: true, statusCode: 200, message: '', data: {items: [], page: 0, totalPages: 0, totalItems: 0}};

describe('OrderListComponent — bộ lọc', () => {

  let fixture: ComponentFixture<OrderListComponent>;
  let component: OrderListComponent;
  let http: HttpTestingController;

  function next(): TestRequest {
    const request = http.expectOne(r => isOrders(r.url));
    request.flush(empty);
    return request;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [OrderListComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(OrderListComponent);
    component = fixture.componentInstance;
  });

  it('lần tải đầu chỉ gửi page và size', () => {
    fixture.detectChanges();
    expect(Object.keys(next().request.body).sort()).toEqual(['page', 'size']);
  });

  it('gửi companyId là số, khoảng ngày theo giờ địa phương và "tới" phủ trọn ngày', () => {
    fixture.detectChanges();
    next();

    component.page = 2;
    component.companyIdText = ' 12 ';
    component.from = '2026-11-01';
    component.to = '2026-11-08';
    component.onSearch();
    const body = next().request.body;

    expect(body.page).toBe(0);
    expect(body.companyId).toBe(12);
    expect(body.from).toBe(new Date(2026, 10, 1).toISOString());
    expect(body.to).toBe(new Date(2026, 10, 9).toISOString());
  });

  it('số doanh nghiệp rác thì không gửi companyId', () => {
    fixture.detectChanges();
    next();

    component.companyIdText = 'abc';
    component.onSearch();

    expect('companyId' in next().request.body).toBeFalse();
  });

  it('khoảng ngày ngược thì không gọi backend', () => {
    fixture.detectChanges();
    next();

    component.from = '2026-11-09';
    component.to = '2026-11-01';
    component.onSearch();

    http.expectNone(r => isOrders(r.url));
    expect(component.rangeReversed).toBeTrue();
  });

  it('Bỏ bộ lọc xoá luôn ô doanh nghiệp', () => {
    fixture.detectChanges();
    next();
    component.companyIdText = '7';
    expect(component.hasFilter).toBeTrue();

    component.onClearFilters();

    expect('companyId' in next().request.body).toBeFalse();
    expect(component.hasFilter).toBeFalse();
  });
});
