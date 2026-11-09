// Đơn thanh toán: `needsAttention` đọc từ địa chỉ (đường vào từ trang tổng
// quan), đi vào body; bật/tắt ghi lại địa chỉ và tải lại từ trang 0.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, TestRequest, provideHttpClientTesting} from '@angular/common/http/testing';
import {NgZone} from '@angular/core';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {Router, provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {OrderListComponent} from './order-list.component';

const isOrders = (url: string) => url.endsWith('/admin/payments/orders/search');
/** Điều hướng do component gây ra phải chạy trong zone, không thì Router cảnh báo. */
const inZone = (fn: () => void) => TestBed.inject(NgZone).run(fn);
const empty = {success: true, statusCode: 200, message: '', data: {items: [], page: 0, totalPages: 0, totalItems: 0}};

describe('OrderListComponent — đơn cần xử lý', () => {

  let fixture: ComponentFixture<OrderListComponent>;
  let component: OrderListComponent;
  let http: HttpTestingController;
  let router: Router;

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
    router = TestBed.inject(Router);
  });

  function create(): void {
    fixture = TestBed.createComponent(OrderListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  it('?needsAttention=true thì body gửi cờ đó, trang 0, không ngày, nút bật sẵn', async () => {
    await TestBed.inject(NgZone).run(() => router.navigateByUrl('/?needsAttention=true'));
    create();

    const body = next().request.body;
    expect(Object.keys(body).sort()).toEqual(['needsAttention', 'page', 'size']);
    expect(body.needsAttention).toBeTrue();
    expect(body.page).toBe(0);

    fixture.detectChanges();
    const chip = fixture.nativeElement.querySelector('.chip-attention') as HTMLButtonElement;
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(component.hasFilter).toBeTrue();
  });

  it('tắt nút thì gỡ tham số khỏi địa chỉ và tải lại đúng một lần', async () => {
    await TestBed.inject(NgZone).run(() => router.navigateByUrl('/?needsAttention=true'));
    create();
    next();

    inZone(() => (fixture.nativeElement.querySelector('.chip-attention') as HTMLButtonElement).click());
    await fixture.whenStable();

    expect('needsAttention' in next().request.body).toBeFalse();
    expect(router.url).toBe('/');
    http.expectNone(r => isOrders(r.url));
  });

  it('bật nút từ danh sách thường thì ghi địa chỉ và gửi cờ', async () => {
    create();
    next();

    inZone(() => component.setNeedsAttention(true));
    await fixture.whenStable();

    expect(next().request.body.needsAttention).toBeTrue();
    expect(router.url).toBe('/?needsAttention=true');
  });
});
