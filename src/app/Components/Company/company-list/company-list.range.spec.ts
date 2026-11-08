// Danh sách doanh nghiệp: khoảng ngày tạo đi vào query của `GET admin/companies`
// theo quy ước mới — From bao gồm, To LOẠI TRỪ (00:00 ngày hôm sau), ISO kèm
// múi giờ — và dấu '+' của múi giờ phải tới server dưới dạng %2B.

import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, TestRequest, provideHttpClientTesting} from '@angular/common/http/testing';
import {ComponentFixture, TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';

import {CompanyListComponent} from './company-list.component';

const isCompanies = (url: string) => url.endsWith('/admin/companies');
const empty = {success: true, statusCode: 200, message: '', data: {items: [], page: 0, totalPages: 0, totalItems: 0}};

/** Đúng 00:00 giờ địa phương của ngày đó, viết kèm múi giờ chứ không phải 'Z'. */
function expectLocalMidnight(value: string | null, year: number, month: number, day: number): void {
  expect(value).toMatch(/T00:00:00[+-]\d{2}:\d{2}$/);
  expect(new Date(value!).getTime()).toBe(new Date(year, month - 1, day).getTime());
}

describe('CompanyListComponent — khoảng ngày tạo', () => {

  let fixture: ComponentFixture<CompanyListComponent>;
  let component: CompanyListComponent;
  let http: HttpTestingController;

  function next(): TestRequest {
    const request = http.expectOne(r => isCompanies(r.url));
    request.flush(empty);
    return request;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CompanyListComponent, TranslateModule.forRoot()],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CompanyListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    http.match(r => r.url.endsWith('/addresses/provinces'));
    next();
  });

  it('gửi createdFrom = đầu ngày "từ", createdTo = đầu ngày SAU ngày "tới", về trang 0', () => {
    component.page = 2;
    component.createdFrom = '2026-11-01';
    component.createdTo = '2026-11-08';
    component.onSearch();
    const request = next().request;

    expect(request.params.get('page')).toBe('0');
    expectLocalMidnight(request.params.get('createdFrom'), 2026, 11, 1);
    expectLocalMidnight(request.params.get('createdTo'), 2026, 11, 9);
    // '+' để trần trong query thì server đọc thành dấu cách và trả 400. Đây là
    // chuỗi THẬT lên dây: Angular để nguyên ':' nhưng giữ '+' ở dạng %2B.
    const onWire = request.params.get('createdTo')!.replace('+', '%2B');
    expect(request.urlWithParams).toContain('createdTo=' + onWire);
    expect(request.urlWithParams).not.toContain('+');
    expect(component.hasFilter).toBeTrue();
  });

  it('múi giờ dương (+07:00) lên dây thành %2B07:00, không thành dấu cách', () => {
    // Ép múi giờ +07 để phép thử không phụ thuộc máy chạy test.
    spyOn(Date.prototype, 'getTimezoneOffset').and.returnValue(-420);
    component.createdFrom = '2026-11-01';
    component.onSearch();
    const request = next().request;

    expect(request.params.get('createdFrom')).toBe('2026-11-01T00:00:00+07:00');
    expect(request.urlWithParams).toContain('createdFrom=2026-11-01T00:00:00%2B07:00');
  });

  it('chỉ một đầu thì chỉ gửi đầu đó; Bỏ bộ lọc xoá cả khoảng ngày', () => {
    component.createdTo = '2026-11-08';
    component.onSearch();
    const params = next().request.params;
    expect(params.has('createdTo')).toBeTrue();
    expect(params.has('createdFrom')).toBeFalse();

    component.onClearFilters();
    expect(next().request.params.has('createdTo')).toBeFalse();
  });

  it('khoảng ngược thì không gọi backend (sẽ là 400) và báo trên màn', () => {
    component.createdFrom = '2026-11-09';
    component.createdTo = '2026-11-08';
    component.onSearch();
    fixture.detectChanges();

    http.expectNone(r => isCompanies(r.url));
    expect(fixture.nativeElement.querySelector('.range-bad')).not.toBeNull();
  });
});
